// Uninstall Mau like any Windows app: Settings → Apps → Installed apps → Mau → Uninstall.
// On every start the installed Mau puts itself in that list (HKCU\…\Uninstall\Mau: only this user, no admin).
// "Uninstall" runs Mau.exe --uninstall. If Mau is running, that copy gets the request (tray-main.cjs, a second
// instance) and does it; else this copy does it alone. After a yes it takes Mau's links out of Claude Code and Codex
// (they point to files in Mau's folder and would give errors once it is gone), turns off "Start with Windows",
// removes the shortcuts and registry keys, and a small helper deletes the folder (and, if you tick it, your settings)
// once Mau has quit. Nothing is sent anywhere.
const { app, dialog } = require('electron');
const { t: T } = require('./lang-main.cjs');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { execFile, spawn } = require('node:child_process');

const KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Mau';
const UNINSTALL = process.argv.includes('--uninstall');
const HOOK = '127.0.0.1:47823/mau-hook';
const reg = args => new Promise(r => execFile('reg.exe', args, { windowsHide: true }, () => r()));
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

/** Mau's folder, but only for the real installed copy (never a development build or a copy elsewhere). */
function installed() {
  if (!app.isPackaged || process.platform !== 'win32') return null;
  const home = require('./self-install.cjs').installHome();
  return same(path.dirname(process.execPath), home) && fs.existsSync(path.join(home, 'resources', 'app', 'package.json')) ? home : null;
}

function folderKB(dir) {
  let total = 0;
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { try { total += fs.statSync(p).size; } catch {} } } };
  try { walk(dir); } catch {}
  return Math.round(total / 1024);
}

/** Puts Mau in Windows' list of installed apps (or brings its version and size up to date). */
async function register() {
  const home = installed(); if (!home) return;
  const sz = (n, v) => reg(['add', KEY, '/v', n, '/t', 'REG_SZ', '/d', v, '/f']);
  const dw = (n, v) => reg(['add', KEY, '/v', n, '/t', 'REG_DWORD', '/d', String(v), '/f']);
  await sz('DisplayName', 'Mau');
  await sz('DisplayVersion', app.getVersion());
  await sz('Publisher', 'Mau');
  await sz('DisplayIcon', path.join(__dirname, 'assets', 'icon.ico'));
  await sz('InstallLocation', home);
  await sz('UninstallString', `"${process.execPath}" --uninstall`);
  await sz('URLInfoAbout', 'https://github.com/Kvmu1337/mau');
  await sz('HelpLink', 'https://github.com/Kvmu1337/mau#readme');
  await dw('NoModify', 1); await dw('NoRepair', 1);
  await dw('EstimatedSize', folderKB(home));
}

// ---------- taking Mau's links out of Claude Code and Codex (the same ones Settings → Verbindingen removes) ----------
const oursHook = h => (typeof h?.url === 'string' && h.url.includes(HOOK))
  || (typeof h?.command === 'string' && (h.command.includes(HOOK) || /mau-reply|mau-statusline/.test(h.command)));
function stripHooks(config) {
  let changed = false;
  for (const event of Object.keys(config.hooks || {})) {
    const groups = (config.hooks[event] || [])
      .map(g => ({ ...g, hooks: (g.hooks || []).filter(h => { const o = oursHook(h); if (o) changed = true; return !o; }) }))
      .filter(g => g.hooks.length);
    if (groups.length) config.hooks[event] = groups; else delete config.hooks[event];
  }
  if (config.hooks && !Object.keys(config.hooks).length) delete config.hooks;
  return changed;
}
/** ~/.claude/settings.json: our hooks and our status line go; everything else stays exactly as it was. */
function cleanClaude(file = path.join(os.homedir(), '.claude', 'settings.json')) {
  let s; try { s = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return false; }
  let changed = stripHooks(s);
  if (typeof s.statusLine?.command === 'string' && s.statusLine.command.includes('mau-statusline')) { delete s.statusLine; changed = true; }
  if (changed) { fs.copyFileSync(file, file + '.mau-backup'); fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n'); }
  return changed;
}
/** ~/.codex/hooks.json: our hooks go. */
function cleanCodex(file = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'hooks.json')) {
  let s; try { s = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return false; }
  const changed = stripHooks(s);
  if (changed) { fs.copyFileSync(file, file + '.mau-backup'); fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n'); }
  return changed;
}

function removeShortcuts() {
  const { shell } = require('electron');
  const programs = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
  const desk = path.join(app.getPath('desktop'), 'Mau.lnk');
  for (const link of [path.join(programs, 'Mau.lnk'), path.join(programs, 'Mau Instellingen.lnk'), desk]) {
    try {
      if (!fs.existsSync(link)) continue;
      if (link === desk) { const l = shell.readShortcutLink(link); if (!same(l.target || '', process.execPath)) continue; } // only our own shortcut
      fs.unlinkSync(link);
    } catch {}
  }
}

/**
 * After Mau has quit: a hidden helper (cmd.exe, outside Mau's folder) deletes the folder, and maybe the settings.
 * It waits a few seconds and tries again for a while (files can stay locked for a moment after Mau stops).
 * cmd.exe because a detached PowerShell started from Electron does not run, and a non-detached one stops with Mau.
 */
function deleteLater(dirs) {
  // A hidden cmd waits a moment, then deletes, a few times (Mau.exe must be gone first). It used to wait with "ping":
  // started detached, every ping opened its own console window, and they flashed open and shut (2026-11-01). Now it waits
  // with cmd's own counting loop and starts no other program, so nothing shows. (A detached PowerShell quits at once.)
  const safe = dirs.filter(d => d && !/["%^&|<>]/.test(d));
  if (!safe.length) return;
  const rm = safe.map(d => `rmdir /s /q "${d}" 2>nul`).join(' & ');
  const gone = '(' + safe.map(d => `if not exist "${d}" `).join('') + 'exit)';
  // (in brackets, and no "rem": that would make the rest of the line a comment; about a million a second). One short
  // line with a loop: cmd takes at most 8191 characters, 15 written-out rounds were longer and then nothing ran at all.
  const wait = n => `(for /l %i in (1,1,${n}) do @if 1==0 cd)`;
  const steps = [wait(3000000), `for /l %r in (1,1,15) do @(${rm} & ${gone} & ${wait(2000000)})`];
  spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe'), ['/d', '/c', steps.join(' & ')],
    { detached: true, stdio: 'ignore', windowsHide: true, cwd: os.tmpdir(), windowsVerbatimArguments: true }).unref();
}



let busy = false;
async function uninstall(alone) {
  if (busy) return; busy = true;
  const done = () => { busy = false; if (alone) app.exit(0); };
  const home = installed();
  const icon = path.join(__dirname, 'assets', 'icon-256.png');
  if (!home) {
    await dialog.showMessageBox({ type: 'info', title: 'Mau', message: T('Only the installed Mau can be uninstalled.'), detail: T('This copy is not the one in Settings → Apps.'), buttons: ['OK'], icon });
    return done();
  }
  const answer = await dialog.showMessageBox({
    type: 'question', title: T('Uninstall Mau'), icon,
    message: T('Remove Mau from this PC?'),
    detail: T('Mochi leaves the top of your screen. Claude Code and Codex keep working as before, just without Mau.'),
    buttons: [T('Uninstall'), T('Cancel')], defaultId: 0, cancelId: 1, noLink: true,
    checkboxLabel: T('Also delete my Mau settings (Mochi, notes, preferences)'), checkboxChecked: false,
  });
  if (answer.response !== 0) return done();
  app.mauUninstalling = true;                      // auto-update.cjs: no update may be installed on the way out
  try { cleanClaude(); } catch {}
  try { cleanCodex(); } catch {}
  try { app.setLoginItemSettings({ openAtLogin: false }); app.setLoginItemSettings({ openAtLogin: false, path: process.execPath }); } catch {}
  removeShortcuts();
  await reg(['delete', KEY, '/f']);
  await reg(['delete', 'HKCU\\Software\\Classes\\AppUserModelId\\nl.mau.assistent', '/f']);
  await reg(['delete', 'HKCU\\Software\\Classes\\AppUserModelId\\nl.mau.instellingen', '/f']);
  const dirs = [home];
  const data = app.getPath('userData');
  if (answer.checkboxChecked && /mau/i.test(path.basename(data))) dirs.push(data);
  await dialog.showMessageBox({ type: 'info', title: 'Mau', icon, message: T('Mau has been removed.'), detail: T('Thanks for trying it! 💛'), buttons: [T('Close')] });
  deleteLater(dirs);                                   // starts a few seconds after this copy is gone
  app.exit(0);                                         // no goodbye, no update: just gone
}

// Mau.exe --uninstall while Mau is running: that copy gets it (tray-main.cjs, second-instance) and does it
app.on('mau-uninstall', () => uninstall(false));
// Mau.exe --uninstall while Mau is not running: this copy only does the uninstall (main.js stops after this)
const only = UNINSTALL && app.hasSingleInstanceLock();
if (only) app.whenReady().then(() => uninstall(true));
else if (!UNINSTALL) app.whenReady().then(() => setTimeout(() => register().catch(() => {}), 20000)); // in the list of installed apps

module.exports = { only, cleanClaude, cleanCodex, stripHooks, register, deleteLater };
