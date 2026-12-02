'use strict';

const { app, shell, dialog, clipboard, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const { createRequire } = require('module');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

let child = null;
let starting = null;
let nextId = 1;
let loginPending = null;
let accountCache = null;
let cachedAt = 0;
let selectedModel = '';
let startError = null;
let quitting = false;

const pending = new Map();
const listeners = new Set();

// The language of the messages: Mau's own (Settings → Algemeen → Taal), read from the island. English when unsure:
// most people who use Mau do not speak Dutch (a customer got 'Er staat al een ChatGPT-login open.').
let dutch = false;
async function readLanguage() {
  const island = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && /mascot\.html/.test(w.webContents.getURL()));
  try {
    const lang = await Promise.race([island?.webContents.executeJavaScript('window.__mauPrefs?.().lang'), new Promise(r => setTimeout(r, 1500))]);
    if (lang === 'nl' || lang === 'en') dutch = lang === 'nl';
  } catch {}
}
const t = (nl, en) => dutch ? nl : en;

// Mochi's chat may only read Mau's own empty folder (a permission profile). Codex can only enforce that with its
// "elevated" Windows sandbox; on most PCs it has the plain one, which refuses such split read rules ("windows unelevated
// restricted-token sandbox cannot enforce split filesystem read restrictions directly; refusing to run unsandboxed",
// a customer saw that). Then the chat uses Codex's plain read-only sandbox: nothing can be written and the chat has
// no tools to read or run anything anyway (shell off). Remembered on this PC once it was needed.
const simpleFile = () => path.join(folder(), 'simple-sandbox');
let simple = null;
const useSimple = () => { if (simple === null) { try { simple = fs.existsSync(simpleFile()); } catch { simple = false; } } return simple; };
// Where Codex keeps Mau's ChatGPT login. First the Windows credential store (keyring); a customer's Codex could no longer
// read what it had put there after an update ("failed to write OAuth tokens to encrypted auth storage: failed to decrypt secrets
// file: Decryption failed"). Then Mau switches for good to Codex's own default, a login file in Mau's own Codex
// folder (userData/chatgpt-runtime/codex, not your own ~/.codex), and asks you to sign in once more.
const fileAuthFile = () => path.join(folder(), 'file-auth');
let fileAuth = null;
const useFileAuth = () => { if (fileAuth === null) { try { fileAuth = fs.existsSync(fileAuthFile()); } catch { fileAuth = false; } } return fileAuth; };
const authStore = () => `cli_auth_credentials_store="${useFileAuth() ? 'file' : 'keyring'}"`;
const authBroken = error => /decrypt secrets|decryption failed|encrypted auth storage|keyring|credential store/i.test(String(error?.message || error || ''));
// Some Codex versions don't know `app-server --listen stdio://` (a customer, 11 Nov 2026: "Codex stopped (2). error: unexpected
// argument '--listen' found"). Without it app-server talks over stdio anyway, so then start once more without it.
let noListen = false;
const listenRefused = error => /unexpected argument '--listen'/i.test(String(error?.message || error || ''));
function switchToFileAuth(why) {
  if (useFileAuth()) return false;
  try { fs.mkdirSync(folder(), { recursive: true }); fs.writeFileSync(fileAuthFile(), 'Codex could not use the credential store: ' + safeMessage(why), 'utf8'); } catch {}
  fileAuth = true;
  return true;
}
const sandboxRefused = error => /refusing to run unsandboxed|cannot enforce split|sandbox (backend|wrapper)/i.test(String(error?.message || error));

const folder = () =>
  path.join(app.getPath('userData'), 'chatgpt-runtime');

const workspace = () =>
  path.join(folder(), 'workspace');

const revisionFile = () =>
  path.join(folder(), 'login-revision.txt');

function nativeRuntime() {
  const targets = {
    'win32-x64': 'x86_64-pc-windows-msvc',
    'win32-arm64': 'aarch64-pc-windows-msvc',
    'darwin-x64': 'x86_64-apple-darwin',
    'darwin-arm64': 'aarch64-apple-darwin',
    'linux-x64': 'x86_64-unknown-linux-musl',
    'linux-arm64': 'aarch64-unknown-linux-musl'
  };

  const platform = `${process.platform}-${process.arch}`;
  const target = targets[platform];

  if (!target) {
    throw new Error(
      `Codex does not run on this system (${platform}).`
    );
  }

  // Where Codex can be. The app does not ship it (it is hundreds of MB for every system), so besides Mau's own
  // folder (a development copy) it uses the Codex you installed yourself: with npm (npm install -g @openai/codex,
  // in %APPDATA%\npm) or a codex.exe on your PATH.
  const name = process.platform === 'win32' ? 'codex.exe' : 'codex';
  const packageRoots = [];
  try { packageRoots.push(path.dirname(createRequire(path.join(__dirname, 'package.json')).resolve('@openai/codex/package.json'))); } catch {}
  const npmGlobal = process.platform === 'win32' && process.env.APPDATA ? path.join(process.env.APPDATA, 'npm', 'node_modules') : '';
  if (npmGlobal && fs.existsSync(path.join(npmGlobal, '@openai', 'codex', 'package.json'))) packageRoots.push(path.join(npmGlobal, '@openai', 'codex'));

  const roots = [];
  for (const packageRoot of packageRoots) {
    try { roots.push(path.dirname(createRequire(path.join(packageRoot, 'package.json')).resolve(`@openai/codex-${platform}/package.json`))); } catch {}
    const hoisted = path.join(path.dirname(packageRoot), `codex-${platform}`); // npm may put the system part next to it
    if (fs.existsSync(hoisted)) roots.push(hoisted);
    roots.push(packageRoot);
  }

  for (const root of roots) {
    const base = path.join(root, 'vendor', target);

    for (const [bin, helpers] of [
      ['bin', 'codex-path'],
      ['codex', 'path']
    ]) {
      const executable = path.join(base, bin, name);

      if (
        fs.existsSync(executable) &&
        fs.statSync(executable).isFile()
      ) {
        return {
          executable,
          helpers: path.join(base, helpers)
        };
      }
    }
  }

  // a codex.exe of its own on the PATH (no helper folder: that one is optional)
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    const executable = dir && path.join(dir, name);
    try { if (executable && fs.statSync(executable).isFile()) return { executable, helpers: path.join(dir, '__no-helpers__') }; } catch {}
  }

  const missing = new Error('Codex is not on this PC yet. Install it once (it needs Node.js): open PowerShell and run  npm install -g @openai/codex  then sign in with ChatGPT again.');
  missing.code = 'CODEX_MISSING';
  throw missing;
}

function safeMessage(value) {
  return String(
    value || t('De ChatGPT-verbinding is mislukt.', 'The connection to ChatGPT failed.')
  )
    .replace(/https?:\/\/\S+/gi, '[URL]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [verborgen]')
    .replace(
      /\b(?:sk-[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_.-]+)/g,
      '[verborgen]'
    )
    .replace(
      /((?:access_token|refresh_token|id_token|api_key|authorization|user_code|device_code|code|state)\s*[=:]\s*)[^\s,;]+/gi,
      '$1[verborgen]'
    )
    .replace(
      /[A-Za-z0-9_+./=-]{70,}/g,
      '[verborgen]'
    )
    .slice(0, 900);
}

function revision(change = false) {
  fs.mkdirSync(folder(), { recursive: true });

  if (change || !fs.existsSync(revisionFile())) {
    fs.writeFileSync(
      revisionFile(),
      crypto.randomUUID(),
      'utf8'
    );
  }

  return fs.readFileSync(revisionFile(), 'utf8').trim();
}

function notify(method, params) {
  if (
    method === 'account/updated' ||
    method === 'account/login/completed'
  ) {
    accountCache = null;
    cachedAt = 0;
  }

  for (const listener of [...listeners]) {
    listener(method, params);
  }
}

function stop(
  error = new Error(t('De ChatGPT-verbinding is gesloten.', 'The connection to ChatGPT was closed.'))
) {
  const running = child;

  child = null;
  startError = error;
  accountCache = null;
  selectedModel = '';

  for (const job of pending.values()) {
    clearTimeout(job.timer);
    job.reject(error);
  }

  pending.clear();

  notify('runtime/stopped', {
    error: error.message
  });

  if (running && !running.killed) {
    running.kill();
  }
}

function receive(line) {
  let message;

  try {
    message = JSON.parse(line);
  } catch {
    return;
  }

  if (message.id != null && !message.method) {
    const job = pending.get(message.id);

    if (!job) return;

    pending.delete(message.id);
    clearTimeout(job.timer);

    if (message.error) {
      job.reject(
        new Error(safeMessage(message.error.message))
      );
    } else {
      job.resolve(message.result);
    }

    return;
  }

  // Project Mode maakt in deze fase alleen voorstellen.
  if (message.id != null && message.method) {
    child?.stdin.write(
      JSON.stringify({
        id: message.id,
        error: {
          code: -32601,
          message:
            'Mau staat geen tooluitvoering toe in deze fase.'
        }
      }) + '\n'
    );

    return;
  }

  if (message.method) {
    notify(message.method, message.params || {});
  }
}

function request(method, params = {}, timeout = 25000) {
  return new Promise((resolve, reject) => {
    if (
      !child ||
      child.killed ||
      !child.stdin.writable
    ) {
      reject(new Error(t('ChatGPT is niet gestart.', 'ChatGPT is not running.')));
      return;
    }

    const id = nextId++;

    const timer = setTimeout(() => {
      pending.delete(id);

      reject(
        new Error(
          t('ChatGPT reageerde niet op tijd. Probeer opnieuw.', 'ChatGPT did not answer in time. Try again.')
        )
      );
    }, timeout);

    pending.set(id, { resolve, reject, timer });

    child.stdin.write(
      JSON.stringify({ id, method, params }) + '\n',
      error => {
        if (!error || !pending.has(id)) return;

        clearTimeout(timer);
        pending.delete(id);

        reject(
          new Error(
            t('Het verzoek kon niet naar ChatGPT worden gestuurd.', 'The request could not be sent to ChatGPT.')
          )
        );
      }
    );
  });
}

function waitFor(method, predicate, timeout) {
  let listener;
  let timer;
  let rejectWait;

  const cleanup = () => {
    clearTimeout(timer);
    listeners.delete(listener);
  };

  const promise = new Promise((resolve, reject) => {
    rejectWait = reject;

    listener = (name, params) => {
      if (name === 'runtime/stopped') {
        cleanup();
        reject(new Error(params.error));
      } else if (
        name === method &&
        predicate(params)
      ) {
        cleanup();
        resolve(params);
      }
    };

    listeners.add(listener);

    timer = setTimeout(() => {
      cleanup();

      reject(
        new Error(
          t('De ChatGPT-verbinding duurde te lang. Probeer opnieuw.', 'Connecting to ChatGPT took too long. Try again.')
        )
      );
    }, timeout);
  });

  // Meldingen kunnen eerder aankomen dan het RPC-antwoord.
  promise.catch(() => {});

  return {
    promise,
    cancel(error) {
      cleanup();
      rejectWait(error);
    }
  };
}

// How Mau starts Codex: its own login and settings (CODEX_HOME in Mau's folder), no keys from the environment.
function serverSpec(runtime) {
  const env = { ...process.env };

  // Eigen login en configuratie voor Mau.
  env.CODEX_HOME = path.join(folder(), 'codex');

  fs.mkdirSync(env.CODEX_HOME, { recursive: true });

  for (const name of [
    'OPENAI_API_KEY',
    'MAU_OPENAI_API_KEY',
    'CODEX_API_KEY',
    'CODEX_ACCESS_TOKEN',
    'ELECTRON_RUN_AS_NODE'
  ]) {
    delete env[name];
  }

  if (fs.existsSync(runtime.helpers)) {
    const key =
      Object.keys(env).find(
        name => name.toLowerCase() === 'path'
      ) || 'PATH';

    env[key] = [
      runtime.helpers,
      env[key] || ''
    ]
      .filter(Boolean)
      .join(path.delimiter);

    for (const name of Object.keys(env)) {
      if (
        name.toLowerCase() === 'path' &&
        name !== key
      ) {
        delete env[name];
      }
    }
  }

  const overrides = [
    'forced_login_method="chatgpt"',
    authStore(),
    'model_provider="openai"',
    'features.shell_tool=false',
    'features.unified_exec=false',
    'features.multi_agent=false',
    'features.apps=false',
    'features.hooks=false',
    'features.memories=false',
    'features.code_mode.enabled=false',
    'web_search="disabled"',
    'shell_environment_policy.inherit="none"',
    ...(useSimple() ? ['sandbox_mode="read-only"'] : [
      'default_permissions="mau-chat"',
      'permissions.mau-chat.filesystem={":minimal"="read",":workspace_roots"={"."="read"}}',
      'permissions.mau-chat.network.enabled=false'
    ])
  ];

  const args = [
    'app-server',
    ...(noListen ? [] : ['--listen', 'stdio://'])
  ];

  for (const override of overrides) {
    args.push('-c', override);
  }

  return { env, args };
}

async function start(retry = false) {
  if (quitting) {
    throw new Error(t('Mau wordt afgesloten.', 'Mau is closing.'));
  }

  if (starting) return starting;
  if (child) return;

  // Na een fout alleen opnieuw starten op expliciet inloggen.
  if (startError && !retry) throw startError;

  startError = null;

  const runtime = nativeRuntime();

  fs.mkdirSync(workspace(), { recursive: true });

  const task = (async () => {
    const { env, args } = serverSpec(runtime);

    // Rechtstreeks het programma starten, zonder extra launcher.
    const running = spawn(runtime.executable, args, {
      cwd: workspace(),
      env,
      windowsHide: true,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    child = running;

    let diagnostics = '';

    running.stderr.on('data', data => {
      diagnostics = (
        diagnostics + data.toString()
      ).slice(-4000);
    });

    running.stdin.on('error', () => {});

    running.on('error', error => {
      if (child === running) {
        stop(
          new Error(
            `${t('Codex kon niet starten', 'Codex could not start')}: ${safeMessage(error.message)}`
          )
        );
      }
    });

    running.on('exit', (code, signal) => {
      if (child !== running) return;

      const detail = diagnostics.trim()
        ? safeMessage(diagnostics.trim())
        : t('Klik op Inloggen om opnieuw te proberen.', 'Click Sign in to try again.');

      stop(
        new Error(
          `${t('Codex is gestopt', 'Codex stopped')} (${code ?? signal ?? '?'}). ${detail}`
        )
      );
    });

    readline
      .createInterface({ input: running.stdout })
      .on('line', line => {
        if (child === running) receive(line);
      });

    await request('initialize', {
      clientInfo: {
        name: 'mau_assistent',
        title: 'Mau Assistent',
        version: '1.0.0'
      },
      capabilities: {
        experimentalApi: true
      }
    });

    running.stdin.write(
      JSON.stringify({
        method: 'initialized',
        params: {}
      }) + '\n'
    );
  })();

  starting = task;

  try {
    await task;
  } catch (error) {
    stop(error);
    if (!noListen && listenRefused(error)) {
      noListen = true;
      starting = null;
      return start(true);
    }
    throw error;
  } finally {
    if (starting === task) starting = null;
  }
}

async function status(refresh = false) {
  try {
    nativeRuntime();
  } catch (error) {
    return {
      installed: false,
      ready: false,
      error: error.message
    };
  }

  try {
    await start();

    if (
      !refresh &&
      accountCache &&
      Date.now() - cachedAt < 1500
    ) {
      return accountCache;
    }

    const result = await request('account/read', {
      refreshToken: refresh
    });

    const account = result?.account;
    const ready = account?.type === 'chatgpt';

    accountCache = {
      installed: true,
      ready,
      email: ready ? account.email || '' : '',
      plan: ready ? account.planType || '' : '',
      model: selectedModel,
      fingerprint: ready
        ? crypto
            .createHash('sha256')
            .update(
              [
                account.email || '',
                account.planType || '',
                revision()
              ].join(':')
            )
            .digest('hex')
            .slice(0, 24)
        : ''
    };

    cachedAt = Date.now();
    remember(accountCache);

    return accountCache;
  } catch (error) {
    return {
      installed: true,
      ready: false,
      error: error.message
    };
  }
}

// What we last knew about the account, without starting Codex. Starting codex.exe can freeze all of
// Mau for seconds on Windows (the virus scanner checks it first), so the settings use this.
// A login or logout changes the revision, which makes the old snapshot invalid.
const snapshotFile = () =>
  path.join(folder(), 'account.json');

function remember(account) {
  try {
    fs.writeFileSync(
      snapshotFile(),
      JSON.stringify({
        revision: revision(),
        ready: account.ready,
        email: account.email,
        plan: account.plan,
        fingerprint: account.fingerprint
      }),
      'utf8'
    );
  } catch {}
}

function peek() {
  if (accountCache) return accountCache;

  try {
    nativeRuntime();
  } catch (error) {
    return {
      installed: false,
      ready: false,
      error: error.message
    };
  }

  try {
    const saved = JSON.parse(fs.readFileSync(snapshotFile(), 'utf8'));

    if (saved?.revision === revision()) {
      return {
        installed: true,
        ready: saved.ready === true,
        email: String(saved.email || ''),
        plan: String(saved.plan || ''),
        model: selectedModel,
        fingerprint: String(saved.fingerprint || '')
      };
    }
  } catch {}

  return null;
}

// Signing in with ChatGPT (a one-time code on OpenAI's own page). Clicking Sign in again while it runs (in the chat or
// in Settings) shows the same code again and waits for the same sign-in, instead of an error.
const cancelled = () => new Error(t('ChatGPT-login is geannuleerd.', 'Signing in with ChatGPT was cancelled.'));
// (beta 132) when to ask a second Codex (after the browser opened), and when to stop waiting in silence. Tests speed it up.
const FRESH_CHECKS = [25000, 70000, 150000, 300000];
const LOGIN_SILENT_MS = 8 * 60000;
const LOGIN_SPEED = Number(process.env.MAU_LOGIN_SPEED) > 0 ? Number(process.env.MAU_LOGIN_SPEED) : 1;
const noAnswer = () => t(
  'Codex heeft de login niet ontvangen. Zei je browser dat je bent ingelogd? Dan houdt waarschijnlijk een virusscanner of firewall codex.exe tegen. Sta codex.exe toe en probeer het opnieuw.',
  'Codex did not receive the sign-in. Did your browser say you are signed in? Then an antivirus or firewall is probably blocking codex.exe from reaching OpenAI. Allow codex.exe and try again.'
);

/** A second Codex, started only to read the saved login: true when it is signed in with ChatGPT. Never throws. */
function freshAccountCheck(ms = 20000) {
  return new Promise(resolve => {
    let done = false, proc = null;
    const end = value => { if (done) return; done = true; clearTimeout(timer); try { proc?.kill(); } catch {} resolve(value); };
    const timer = setTimeout(() => end(false), ms);
    try {
      const { env, args } = serverSpec(nativeRuntime());
      proc = spawn(nativeRuntime().executable, args, { cwd: workspace(), env, windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] });
      proc.on('error', () => end(false));
      proc.on('exit', () => end(false));
      proc.stdin.on('error', () => {});
      proc.stderr.on('data', () => {});
      readline.createInterface({ input: proc.stdout }).on('line', line => {
        let m; try { m = JSON.parse(line); } catch { return; }
        if (m.id === 1 && !m.error) {
          proc.stdin.write(JSON.stringify({ method: 'initialized', params: {} }) + '\n');
          proc.stdin.write(JSON.stringify({ id: 2, method: 'account/read', params: { refreshToken: false } }) + '\n');
        } else if (m.id === 1 || m.id === 2) end(m.id === 2 && m.result?.account?.type === 'chatgpt');
      });
      proc.stdin.write(JSON.stringify({ id: 1, method: 'initialize', params: { clientInfo: { name: 'mau_assistent', title: 'Mau Assistent', version: '1.0.0' }, capabilities: { experimentalApi: true } } }) + '\n');
    } catch { end(false); }
  });
}

function login() {
  if (loginPending) {
    const attempt = loginPending;
    if (attempt.code) showCode(attempt).then(ok => { if (!ok) cancelLogin(); }, () => {});
    return attempt.done;
  }
  const attempt = loginPending = { id: null, code: '', url: '', waiter: null, cancelled: false, showing: false, opened: 0, silentTimer: null, done: null };
  attempt.done = signIn(attempt).finally(() => { if (loginPending === attempt) loginPending = null; });
  return attempt.done;
}

/** The code and the button to OpenAI's page. false: you clicked Cancel. */
async function showCode(attempt) {
  if (attempt.showing) return true;
  attempt.showing = true;
  try {
    const choice = await dialog.showMessageBox({
      type: 'info',
      title: t('Mau · ChatGPT koppelen', 'Mau · Sign in with ChatGPT'),
      message: t(`Je eenmalige inlogcode: ${attempt.code}`, `Your one-time code: ${attempt.code}`),
      detail: t(
        'Klik hieronder om de code te kopiëren en de officiële OpenAI-inlogpagina te openen. Log in en plak daar de code. Laat Mau open totdat de koppeling klaar is.',
        'Click below to copy the code and open the official OpenAI sign-in page. Sign in and paste the code there. Keep Mau open until it says you are signed in.'
      ),
      buttons: [t('Kopieer code en open browser', 'Copy code and open browser'), t('Annuleren', 'Cancel')],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    if (choice.response !== 0 || attempt.cancelled || child == null) return false;
    clipboard.writeText(attempt.code);
    // (beta 132) not awaited: on some PCs Windows never answered this call, and Mau only started listening for
    // the sign-in after it did, so it kept saying "Check your browser" while the browser said "Signed in" (Carlos)
    Promise.resolve().then(() => shell.openExternal(attempt.url)).catch(() => {});
    attempt.opened = Date.now();
    return true;
  } finally {
    attempt.showing = false;
  }
}

async function signIn(attempt) {
  await readLanguage();
  await start(true);

  const waiter = waitFor(
    'account/login/completed',
    params =>
      !attempt.id ||
      params.loginId === attempt.id,
    900000
  );

  attempt.waiter = waiter;
  let poll = null;

  try {
    const result = await request(
      'account/login/start',
      { type: 'chatgptDeviceCode' },
      60000
    );

    attempt.id = result.loginId;

    if (attempt.cancelled) throw cancelled();

    if (
      result.type !== 'chatgptDeviceCode' ||
      !attempt.id ||
      !result.userCode
    ) {
      throw new Error(t(
        'ChatGPT gaf geen inlogcode terug. Controleer of login met een apparaatcode is toegestaan voor je account of workspace.',
        'ChatGPT gave no sign-in code. Check that signing in with a device code is allowed for your account or workspace.'
      ));
    }

    const url = new URL(result.verificationUrl);

    if (
      url.protocol !== 'https:' ||
      ![
        'auth.openai.com',
        'chatgpt.com'
      ].includes(url.hostname)
    ) {
      throw new Error(t('De login-URL is niet van OpenAI.', 'The sign-in link is not from OpenAI.'));
    }

    attempt.code = result.userCode;
    attempt.url = url.href;

    if (!(await showCode(attempt))) throw cancelled();

    // Done when Codex says so, or as soon as the account shows up as signed in. A customer signed in fine in the
    // browser ("Signed in to Codex") while Mau kept waiting: not every Codex sends the "completed" message.
    // (beta 132) And when this Codex never notices, a second, short-lived Codex with the same login folder is asked
    // now and then: if that one sees the account, the sign-in was saved and this one only starts again.
    const fresh = FRESH_CHECKS.map(ms => Math.round(ms * LOGIN_SPEED));
    const signedIn = new Promise(resolve => {
      let busy = false;
      poll = setInterval(async () => {
        if (attempt.cancelled || !child || busy) return;
        busy = true;
        try {
          const read = await request('account/read', { refreshToken: false }, 10000);
          if (read?.account?.type === 'chatgpt') return resolve({ success: true });
          if (fresh.length && Date.now() - attempt.opened >= fresh[0]) {
            fresh.shift();
            if (await freshAccountCheck()) resolve({ success: true, restart: true });
          }
        } catch {} finally { busy = false; }
      }, Math.max(200, Math.round(3000 * LOGIN_SPEED)));
    });
    // (beta 132) no answer at all for a long time: say what usually causes it instead of waiting 15 minutes in silence
    const silent = new Promise(resolve => {
      const check = setInterval(() => {
        if (attempt.cancelled) return clearInterval(check);
        if (Date.now() - attempt.opened >= LOGIN_SILENT_MS * LOGIN_SPEED) { clearInterval(check); resolve({ success: false, error: noAnswer() }); }
      }, 1000);
      attempt.silentTimer = check;
    });

    const completed = await Promise.race([waiter.promise, signedIn, silent]);
    clearInterval(attempt.silentTimer);

    if (completed.restart) { // the login is saved, only the running Codex missed it: start it again so it reads it
      stop(new Error(t('Codex start opnieuw.', 'Codex is restarting.')));
      startError = null;
    }

    if (!completed.success && authBroken(completed.error) && !attempt.fileRetry && switchToFileAuth(completed.error)) {
      // the login itself worked, only storing it failed: Codex starts again with the login file and asks once more
      attempt.fileRetry = true;
      waiter.cancel(new Error('retry'));
      stop(new Error(t('Codex start opnieuw.', 'Codex is restarting.')));
      startError = null;
      attempt.id = null; attempt.code = ''; attempt.url = ''; attempt.opened = 0;
      return signIn(attempt);
    }

    if (!completed.success) {
      throw new Error(
        safeMessage(
          completed.error ||
          t('ChatGPT-login is afgebroken.', 'Signing in with ChatGPT stopped.')
        )
      );
    }

    revision(true);
    accountCache = null;

    const account = await status(true);

    if (!account.ready) {
      throw new Error(
        account.error ||
        t('Het account is nog niet verbonden.', 'The account is not connected yet.')
      );
    }

    return account;
  } catch (error) {
    waiter.cancel(error);

    if (attempt.id) {
      await request('account/login/cancel', {
        loginId: attempt.id
      }).catch(() => {});
    }

    throw error;
  } finally {
    clearInterval(poll);
    clearInterval(attempt.silentTimer);
  }
}

async function cancelLogin() {
  const attempt = loginPending;

  if (!attempt) return;

  attempt.cancelled = true;

  attempt.waiter?.cancel(cancelled());

  if (attempt.id) {
    await request('account/login/cancel', {
      loginId: attempt.id
    }).catch(() => {});
  }
}

async function logout() {
  await cancelLogin();
  await start();
  await request('account/logout');

  revision(true);

  accountCache = null;
  selectedModel = '';
}

async function answer(prompt, instructions, images = []) {
  try {
    return await answerOnce(prompt, instructions, images);
  } catch (error) {
    if (useSimple() || !sandboxRefused(error)) throw error;
    try { fs.mkdirSync(folder(), { recursive: true }); fs.writeFileSync(simpleFile(), 'Codex refused the permission profile: ' + safeMessage(error.message), 'utf8'); } catch {}
    simple = true;
    stop(new Error(t('Codex start opnieuw.', 'Codex is restarting.')));
    startError = null; // not a real failure: start again right away, now with the simple sandbox
    return answerOnce(prompt, instructions, images);
  }
}

async function answerOnce(prompt, instructions, images) {
  await readLanguage();
  const account = await status(true);

  if (!account.ready) {
    throw new Error(
      account.error ||
      t('Log eerst in met ChatGPT.', 'Sign in with ChatGPT first.')
    );
  }

  const catalog = await request('model/list', {
    includeHidden: false
  });

  const models = (catalog?.data || []).filter(
    model => !model.hidden
  );

  const chosen =
    models.find(model => model.isDefault) ||
    models[0];

  if (!chosen?.model) {
    throw new Error(
      t('Voor dit account is geen model gevonden.', 'No model was found for this account.')
    );
  }

  selectedModel = chosen.model;

  const started = await request('thread/start', {
    model: chosen.model,
    cwd: workspace(),
    approvalPolicy: 'never',
    ...(useSimple() ? { sandbox: 'read-only' } : { permissions: 'mau-chat' }),
    ephemeral: true,
    baseInstructions:
      'Beantwoord de aangeleverde tekst. Gebruik geen tools en lees of wijzig geen bestanden.',
    developerInstructions: instructions
  });

  const threadId = started?.thread?.id;

  if (!threadId) {
    throw new Error(
      t('Het ChatGPT-gesprek kon niet worden gestart.', 'The ChatGPT chat could not be started.')
    );
  }

  let text = '';
  let turnId = null;

  const collect = (method, params) => {
    if (params.threadId !== threadId) return;

    if (method === 'item/agentMessage/delta') {
      text += params.delta || '';
    }

    if (
      method === 'item/completed' &&
      params.item?.type === 'agentMessage'
    ) {
      text = params.item.text || text;
    }
  };

  listeners.add(collect);

  const completed = waitFor(
    'turn/completed',
    params => params.threadId === threadId,
    180000
  );

  try {
    const result = await request('turn/start', {
      threadId,
      input: [
        {
          type: 'text',
          text: prompt
        },
        // screenshots (Mochi the buddy sends what is under him)
        ...images.map(file => ({ type: 'localImage', path: file }))
      ],
      approvalPolicy: 'never',
      ...(useSimple() ? { sandboxPolicy: { type: 'readOnly', networkAccess: false } } : { permissions: 'mau-chat' })
    });

    turnId = result?.turn?.id;

    const event = await completed.promise;

    if (event.turn?.status !== 'completed') {
      throw new Error(
        safeMessage(
          event.turn?.error?.message ||
          t('ChatGPT heeft het verzoek niet voltooid.', 'ChatGPT did not finish the request.')
        )
      );
    }

    if (!text.trim()) {
      throw new Error(
        t('ChatGPT gaf geen leesbaar antwoord terug.', 'ChatGPT gave no readable answer.')
      );
    }

    return text.trim();
  } catch (error) {
    completed.cancel(error);

    if (turnId) {
      await request('turn/interrupt', {
        threadId,
        turnId
      }).catch(() => {});
    }

    throw error;
  } finally {
    listeners.delete(collect);

    await request('thread/unsubscribe', {
      threadId
    }).catch(() => {});
  }
}

app.on('before-quit', () => {
  quitting = true;
  stop();
});

// "Fix it" for Mochi Buddy: Codex changes files in one project folder, with Mau's ChatGPT login.
// Only that folder may change (workspace-write sandbox), no web search, no hooks.
function fixInFolder(dir, prompt, images = [], sandbox = 'workspace-write') {
  const runtime = nativeRuntime();
  const env = { ...process.env };
  env.CODEX_HOME = path.join(folder(), 'codex');
  for (const name of ['OPENAI_API_KEY', 'MAU_OPENAI_API_KEY', 'CODEX_API_KEY', 'CODEX_ACCESS_TOKEN', 'ELECTRON_RUN_AS_NODE']) delete env[name];
  if (fs.existsSync(runtime.helpers)) {
    const key = Object.keys(env).find(name => name.toLowerCase() === 'path') || 'PATH';
    env[key] = [runtime.helpers, env[key] || ''].filter(Boolean).join(path.delimiter);
  }
  const out = path.join(folder(), `fix-${Date.now()}.txt`);
  const args = ['exec', '--skip-git-repo-check', '--ephemeral', '--sandbox', sandbox === 'read-only' ? 'read-only' : 'workspace-write', '-C', dir, '-o', out,
    '-c', 'forced_login_method="chatgpt"', '-c', authStore(), '-c', 'features.hooks=false', '-c', 'web_search="disabled"',
    ...images.flatMap(file => ['-i', file]), '-'];
  return new Promise((resolve, reject) => {
    const running = spawn(runtime.executable, args, { cwd: dir, env, windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] });
    let diagnostics = '';
    const timer = setTimeout(() => { try { running.kill(); } catch {} reject(new Error('Codex deed er te lang over.')); }, 300000);
    running.stderr.on('data', data => { diagnostics = (diagnostics + data.toString()).slice(-2000); });
    running.stdout.on('data', () => {});
    running.on('error', error => { clearTimeout(timer); reject(new Error(`${t('Codex kon niet starten', 'Codex could not start')}: ${safeMessage(error.message)}`)); });
    running.on('close', code => {
      clearTimeout(timer);
      let text = '';
      try { text = fs.readFileSync(out, 'utf8').trim(); fs.unlinkSync(out); } catch {}
      if (text) resolve(text);
      else reject(new Error(code === 0 ? t('Codex gaf geen antwoord.', 'Codex gave no answer.') : `${t('Codex stopte', 'Codex stopped')}: ${safeMessage(diagnostics.split('\n').filter(Boolean).pop() || String(code))}`));
    });
    running.stdin.end(prompt);
  });
}

module.exports = {
  nativeRuntime, // where Codex is (also for tests)
  status,
  peek,
  login,
  cancelLogin,
  logout,
  answer,
  fixInFolder
};