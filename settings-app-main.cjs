// Mau Instellingen: settings as their own app, with a big live Mochi who shows off every choice.
// Opened from the island's gear (settings-bridge-ui.js) or from the tray menu (tray-main.cjs).
// The settings code itself stays in the island: this window asks it for the lists and passes clicks on.
const { app, BrowserWindow, ipcMain, nativeTheme, net, shell, dialog } = require('electron');
const { t: T } = require('./lang-main.cjs'); // the tray, dialogs and pages the main process shows itself
const path = require('node:path');

let win = null, dirty = false, closing = false;
// Its own app for Windows: own name, own icon, own taskbar button (tray-main.cjs makes the Start menu shortcut).
const APP_ID = 'nl.mau.instellingen', APP_NAME = 'Mau Instellingen', ICON = path.join(__dirname, 'assets', 'settings-icon.ico');
// light or dark, chosen in the app. The window's own buttons top right lie on the page's black header in both.
const THEMES = { dark: { bg: '#000000' }, light: { bg: '#f6f6f8' } };
const island = () => BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && /mascot\.html/.test(w.webContents.getURL()));
const fromApp = e => win && !win.isDestroyed() && e.sender === win.webContents;
const fromIsland = e => /mascot\.html/.test(e.senderFrame?.url || '');
const faceWanted = on => island()?.webContents.executeJavaScript(`window.__mauFaceForSettings = ${on ? 'true' : 'false'}`).catch(() => {});

let theme = 'dark', appLang = 'en';
const lang = () => appLang;
const TABS = ['home', 'connect', 'apps', 'account', 'news', 'karakter', 'wardrobe', 'plus', 'general', 'notify', 'island', 'guard', 'ai', 'support'];
function open(tab) {
  tab = TABS.includes(tab) ? tab : '';
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
    if (tab) win.webContents.send('settings-app:goto', tab);
    return;
  }
  win = new BrowserWindow({
    width: 1120, height: 760, minWidth: 820, minHeight: 560, show: false, title: APP_NAME,
    backgroundColor: THEMES[theme].bg, icon: ICON,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#000000', symbolColor: '#ffffff', height: 44 },
    webPreferences: { preload: path.join(__dirname, 'settings-app-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.setMenuBarVisibility(false);
  if (process.platform === 'win32') {
    try {
      win.setAppDetails({ appId: APP_ID, appIconPath: ICON, appIconIndex: 0, relaunchDisplayName: APP_NAME,
        relaunchCommand: `"${process.execPath}" ` + (app.isPackaged ? '' : `"${app.getAppPath()}" `) + '--settings' });
    } catch {}
  }
  win.loadFile(path.join(__dirname, 'settings-app.html'), tab ? { query: { tab } } : {});
  win.once('ready-to-show', () => { win.show(); win.focus(); });
  win.on('show', () => faceWanted(true));
  win.on('hide', () => faceWanted(false));
  win.on('minimize', () => faceWanted(false));
  win.on('restore', () => faceWanted(true));
  // closing with changes that are not saved yet: ask first
  win.on('close', e => {
    if (!dirty || closing) return;
    e.preventDefault();
    const en = lang() === 'en';
    dialog.showMessageBox(win, { type: 'question', title: 'Mau', noLink: true, defaultId: 0, cancelId: 2,
      buttons: en ? [T('Save'), T("Don't save"), T('Cancel')] : ['Opslaan', 'Niet opslaan', 'Annuleren'],
      message: en ? T('You have changes that are not saved yet.') : 'Je hebt wijzigingen die nog niet zijn opgeslagen.',
      detail: en ? T('Save them before closing?') : 'Wil je ze opslaan voordat je sluit?' })
      .then(async ({ response }) => {
        if (response === 2 || !win) return;
        await relay({ kind: response === 0 ? 'save' : 'discard' });
        closing = true; win?.close();
      });
  });
  win.on('closed', () => {
    win = null; dirty = false; closing = false; faceWanted(false);
    try { require('./shortcuts-main.cjs').pause(false); } catch {} // closed while recording new keys: the shortcuts come back
    island()?.webContents.executeJavaScript('window.__mauSettingsClosed?.()').catch(() => {}); // an unsaved draft is gone
  });
  // links in settings (for example "how to get your calendar link") open in the browser
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) require('electron').shell.openExternal(url); return { action: 'deny' }; });
}

// Ask the island: a list, or a click on one of its options (it answers with the fresh list).
async function relay(req) {
  const isl = island();
  if (!isl) return { ok: false, error: 'Mau is nog aan het opstarten.' };
  try { return { ok: true, ...(await isl.webContents.executeJavaScript(`window.__mauRemoteSettings(${JSON.stringify(req)})`)) }; }
  catch (error) { return { ok: false, error: String(error?.message || error).slice(0, 200) }; }
}
const clean = req => ({
  kind: ['click', 'apps', 'app', 'save', 'discard', 'notices', 'notice', 'noticeTry'].includes(req?.kind) ? req.kind : 'list',
  field: typeof req?.field === 'string' ? req.field.slice(0, 12) : undefined,
  value: ['string', 'number', 'boolean'].includes(typeof req?.value) ? (typeof req.value === 'string' ? req.value.slice(0, 12) : req.value) : undefined,
  id: typeof req?.id === 'string' ? req.id.slice(0, 20) : undefined,
  on: req?.on === true,
  which: ['karakter', 'island', 'guard'].includes(req?.which) ? req.which : 'general', // (beta 28 forgot 'island' here: its tab showed General)
  index: Number.isInteger(req?.index) ? req.index : undefined,
  row: Number.isInteger(req?.row) ? req.row : undefined,
  values: Object.fromEntries(Object.entries(req?.values || {}).filter(([k, v]) => /^tc-in-[\w-]+$/.test(k) && typeof v === 'string').map(([k, v]) => [k, v.slice(0, 2000)]))
});

ipcMain.on('settings-app:open', (e, tab) => { if (fromIsland(e)) open(tab); });
ipcMain.handle('settings-app:get', async (e, req) => {
  if (!fromApp(e)) return null;
  const r = await relay(clean(req));
  if (r?.info) { dirty = !!r.info.dirty; appLang = r.info.lang === 'nl' ? 'nl' : 'en'; }
  return r;
});
ipcMain.on('settings-app:dirty', (e, on) => { if (fromApp(e)) dirty = !!on; }); // the AI choice is a draft in the app itself
ipcMain.on('settings-app:theme', (e, name) => {
  if (!fromApp(e) || !THEMES[name]) return;
  theme = name;
  try { win.setBackgroundColor(THEMES[name].bg); } catch {}
});
ipcMain.on('settings-app:frame', (e, url) => { // the app's own Mochi, drawn by the island from your draft (buddy-ui.js)
  if (fromIsland(e) && win && !win.isDestroyed() && typeof url === 'string' && url.startsWith('data:image/')) win.webContents.send('settings-app:face', url);
});
app.on('mau-open-settings', () => open()); // tray menu, or the Start menu shortcut while Mau runs
// Quitting Mau (Settings → Quit, the ⋯ menu, the tray) always quits: an unsaved change in this window is let go
// instead of asking (that question stopped the quit and left Mau running without any window).
app.on('before-quit', () => { closing = true; });
if (process.argv.includes('--settings')) app.whenReady().then(() => setTimeout(() => open(), 1200)); // started from the Start menu shortcut

// Home and Verbindingen: your name, what your AI did, and which AIs Mau follows (ai-monitor-main.cjs).
const os = require('node:os'), fs = require('node:fs');
// Claude Code is really on this PC: its program (~/.local/bin/claude.exe or claude on the PATH), or it has been used here
// (~/.claude.json, chats in ~/.claude/projects, a login). A ~/.claude folder alone says nothing: Mau's own
// settings.json (Verbindingen → on) makes one, and then it said "Connected" on PCs without Claude Code.
const onPath = name => String(process.env.PATH || '').split(path.delimiter).some(dir => dir && ['.exe', '.cmd', ''].some(ext => { try { return fs.statSync(path.join(dir, name + ext)).isFile(); } catch { return false; } }));
// The Claude app has Claude Code inside too (its Code tab, with the same ~/.claude/settings.json and hooks): a user with
// the Claude app from the Microsoft Store saw "Not found on this PC". Its own folders: %APPDATA%\Claude, the older
// %LOCALAPPDATA%\AnthropicClaude, or a Store package (Claude_…).
const LOCAL = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), ROAMING = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
const claudeAppHere = () => [path.join(ROAMING, 'Claude'), path.join(LOCAL, 'AnthropicClaude')].some(f => fs.existsSync(f))
  || (() => { try { return fs.readdirSync(path.join(LOCAL, 'Packages')).some(n => /^(Claude|Anthropic)[._]/i.test(n)); } catch { return false; } })();
const claudeCodeHere = () => [path.join(os.homedir(), '.local', 'bin', 'claude.exe'), path.join(os.homedir(), '.claude.json'), path.join(os.homedir(), '.claude', 'projects'),
  path.join(os.homedir(), '.claude', '.credentials.json')].some(f => fs.existsSync(f)) || onPath('claude') || claudeAppHere();
const userName = () => { const n = String(os.userInfo().username || '').replace(/[._-]+/g, ' ').trim(); return n ? n[0].toUpperCase() + n.slice(1) : ''; };
async function connections() {
  const m = app.mauMonitor; if (!m) return { ok: false };
  const view = m.view(), auto = (await m.handlers['ai-monitor:auto-get']()).auto;
  const by = id => view.providers.find(p => p.provider === id) || {};
  const item = (id, on, available, p) => ({ id, on: !!on, available, soon: !!p.soon, state: p.connected ? (p.permission ? 'question' : p.state) : 'off', detail: p.detail || '', project: p.source?.title || '', heardAt: p.heardAt || 0, error: p.error || '' });
  return { ok: true, list: [
    item('claudecode', by('claudecode').hooksInstalled, claudeCodeHere(), by('claudecode')),
    item('codex', by('codex').hooksInstalled, by('codex').available !== false, by('codex')),
    item('claude', auto.claude, true, by('claude')),
    item('chatgpt', auto.chatgpt, true, by('chatgpt'))
  ] };
}
async function connect(id, on) {
  const h = app.mauMonitor?.handlers; if (!h) throw new Error('Mau is nog aan het opstarten.');
  // (not found: it can be switched on anyway; Connections keeps saying "Not found on this PC" next to it)
  if (id === 'claudecode' || id === 'codex') await h[on ? 'ai-monitor:hooks-install' : 'ai-monitor:hooks-uninstall']({ agent: id === 'codex' ? 'codex' : 'claude' });
  else if (id === 'claude' || id === 'chatgpt') { const r = await h['ai-monitor:auto-set']({ provider: id, on }); if (on && !r.found) return { ...(await connections()), waiting: id }; }
  return connections();
}
ipcMain.handle('settings-app:home', e => fromApp(e) ? { ok: true, user: userName(), history: app.mauMonitor?.history() || [] } : null);
ipcMain.handle('settings-app:connections', e => fromApp(e) ? connections() : null);
ipcMain.handle('settings-app:connect', async (e, req) => {
  if (!fromApp(e) || !['claudecode', 'codex', 'claude', 'chatgpt'].includes(req?.id)) return null;
  try { return await connect(req.id, req.on === true); } catch (error) { return { ok: false, error: String(error?.message || error) }; }
});

// Algemeen → Sneltoetsen (shortcuts-main.cjs): the list, a new key combination, back to the defaults, and a pause
// while you press new keys (else the old shortcut would fire instead of reaching this window).
const shortcuts = () => require('./shortcuts-main.cjs');
ipcMain.handle('settings-app:shortcuts', (e, req) => {
  if (!fromApp(e)) return null;
  const s = shortcuts();
  try {
    if (req?.do === 'set') return { ok: true, list: s.set(String(req.id || ''), String(req.keys ?? '')) };
    if (req?.do === 'reset') return { ok: true, list: s.reset() };
    if (req?.do === 'pause') return { ok: true, list: s.pause(req.on === true) };
    return { ok: true, list: s.list() };
  } catch (error) { return { ok: false, error: String(error?.message || error), list: s.list() }; }
});

// News: our versions and what is new in them (wp-admin → Mau → App-updates), from api.mau.invalid (Cloudflare, beta 48);
// mau.invalid itself is the fallback.
const RELEASES = ['https://api.mau.invalid/v1/app-releases', 'https://mau.invalid/wp-json/mau/v1/app-releases'];
let news = null, newsAt = 0;
async function getReleases() {
  let last = null;
  for (const url of RELEASES) {
    try {
      const all = await require('./site-fetch.cjs').siteGet(url, { as: 'json', ms: 15000 }); // like a browser (site-fetch.cjs)
      if (Array.isArray(all)) return all;
      last = new Error('no list');
    } catch (error) { last = error; }
  }
  throw last || new Error('no answer');
}
async function getNews() {
  if (news && Date.now() - newsAt < 10 * 60 * 1000) return news;
  try {
    const all = await getReleases();
    const list = (Array.isArray(all) ? all : []).filter(r => r && r.version).map(r => ({
      tag: 'v' + String(r.version), name: 'Mau ' + String(r.version), body: String(r.notes || '').slice(0, 8000),
      date: r.published || '', url: 'https://mau.invalid/download/', beta: /-/.test(String(r.version))
    }));
    news = { ok: true, version: app.getVersion(), releases: list }; newsAt = Date.now();
    return news;
  } catch (error) { return { ok: false, version: app.getVersion(), error: String(error?.message || error) }; }
}
ipcMain.handle('settings-app:news', e => fromApp(e) ? getNews() : null);
// Mochi Plus (mochi-plus-main.cjs): the page in Settings
const mochiPlus = () => require('./mochi-plus-main.cjs');
// whether this PC has Plus or Pro at all: its tab and shortcut only exist then (Plus is not public yet, beta 127); the
// answer is kept a minute when on and ten when off, so this never asks the server more than that. In launch mode (beta 128,
// secret until launch day) the tab is there for everyone, so you can see and buy Plus; launch mode off: exactly as before.
ipcMain.handle('mochi-plus:on', async e => {
  if (!fromApp(e)) return null;
  const st = await mochiPlus().status().catch(() => ({ on: false }));
  return { on: st.on === true || st.launch === true };
});
ipcMain.handle('mochi-plus:get', async e => {
  if (!fromApp(e)) return null;
  const st = await mochiPlus().status(true).catch(() => ({ on: false }));
  let keys = ''; try { const sc = require('./shortcuts-main.cjs'); keys = sc.keysOf('write'); } catch {}
  return { status: { on: st.on === true, plan: st.plan || null, canDo: st.canDo === true, energy: st.energy || null, buy: st.buy || { plus: false, pro: false }, source: st.source || '', launch: st.launch === true },
    memory: mochiPlus().memory.get(), keys };
});
ipcMain.handle('mochi-plus:about', (e, about) => fromApp(e) ? mochiPlus().memory.setAbout(about && typeof about === 'object' ? about : {}) : null);
ipcMain.handle('mochi-plus:forget', (e, id) => fromApp(e) ? mochiPlus().memory.deleteFact(String(id || '')) : null);
ipcMain.handle('mochi-plus:buy', async (e, plan) => {
  if (!fromApp(e)) return null;
  const r = await mochiPlus().checkout(String(plan || ''));
  if (r.ok && /^https:\/\/checkout\.stripe\.com\//.test(r.url)) shell.openExternal(r.url); // Stripe's own page, in the browser
  return { ok: r.ok === true, error: r.ok ? '' : r.error };
});
// only our own pages (a release, the download, the site)
ipcMain.on('settings-app:open-url', (e, url) => { if (fromApp(e) && /^https:\/\/(github\.com\/levon-z\/Mau|mau\.nl)(\/|$)/.test(String(url))) shell.openExternal(url); });

module.exports = { open, connect, connections }; // connect/connections: also used by the welcome tour (welcome-main.cjs)

// tests: SETTINGS_DEBUG=<folder> opens the app on Home and Verbindingen and saves pictures (never touches Claude Code or Codex files)
if (process.env.SETTINGS_DEBUG) app.whenReady().then(() => setTimeout(async () => {
  const fs = require('node:fs'), wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async name => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(process.env.SETTINGS_DEBUG, name + '.png'), img.toPNG()); console.log('SETTINGS shot', name); };
  const js = code => win.webContents.executeJavaScript(code);
  open(); await wait(4000); await js(`setTheme('dark'); 1`); await wait(300); await shot('h1-home');
  await js(`document.querySelector('nav button[data-tab="connect"]').click(); 1`); await wait(1500); await shot('h2-connect');
  await js(`document.querySelector('[data-cx="chatgpt"]')?.click(); 1`); await wait(3000); await shot('h3-chatgpt-on');
  console.log('SETTINGS cx', await js(`JSON.stringify(cxs.list.map(c => c.id + ':' + c.on + ':' + c.state))`));
  await js(`document.querySelector('[data-cx="chatgpt"]')?.click(); 1`); await wait(1000);
  await js(`document.querySelector('nav button[data-tab="ai"]').click(); 1`); await wait(2500); await shot('h4-ai');
  console.log('SETTINGS done'); app.exit(0);
}, 6000));

// tests: SETTINGS_TOUR=<folder> saves a picture of every page, dark and light (only looks, never clicks options)
if (process.env.SETTINGS_TOUR) app.whenReady().then(() => setTimeout(async () => {
  const fs = require('node:fs'), wait = ms => new Promise(r => setTimeout(r, ms)), out = process.env.SETTINGS_TOUR;
  const js = code => win.webContents.executeJavaScript(code);
  open(); await wait(4000);
  for (const mode of (process.env.SETTINGS_TOUR_THEMES || 'dark,light').split(',')) {
    await js(`setTheme(${JSON.stringify(mode)}); 1`);
    for (const t of TABS) {
      await js(`document.querySelector('nav [data-tab="${t}"]')?.click(); 1`); await wait(t === 'news' ? 3500 : 1600);
      const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(out, `${mode}-${t}.png`), img.toPNG());
    }
  }
  console.log('TOUR done'); app.exit(0);
}, 6000));

// video: VIDEO_REC=<folder> opens the app and plays a short tour while saving every frame (for the Mau reel).
// Only the test profile is used for this; Claude Code and Codex are never switched (that would change their files).
if (process.env.VIDEO_REC) app.whenReady().then(() => setTimeout(async () => {
  const fs = require('node:fs'), out = process.env.VIDEO_REC, wait = ms => new Promise(r => setTimeout(r, ms));
  fs.mkdirSync(path.join(out, 'app'), { recursive: true });
  const js = code => win.webContents.executeJavaScript(code);
  open(); await wait(4500);
  await js(`setTheme('dark'); 1`); await wait(500);
  const marks = [], frames = [], t0 = Date.now(); let n = 0, rec = true;
  const mark = name => { marks.push({ name, t: (Date.now() - t0) / 1000 }); console.log('VIDEO', name); };
  (async () => { while (rec) { const img = await win.webContents.capturePage(); const file = String(n++).padStart(5, '0') + '.jpg'; fs.writeFileSync(path.join(out, 'app', file), img.toJPEG(92)); frames.push((Date.now() - t0) / 1000); } })();
  const click = sel => js(`document.querySelector(${JSON.stringify(sel)})?.click(); 1`);
  mark('home'); await wait(4200);
  mark('connect'); await click('nav button[data-tab="connect"]'); await wait(1600);
  await click('[data-cx="chatgpt"]'); await wait(1300); await click('[data-cx="claude"]'); await wait(2200);
  mark('wardrobe'); await click('nav button[data-tab="wardrobe"]'); await wait(1400);
  await click('.paint[data-value="roos"]'); await wait(1100); await click('.outfit[data-value="hat"]'); await wait(1100);
  await click('.outfit[data-value="shades"]'); await wait(1100); await click('.outfit[data-value="crown"]'); await wait(1100);
  await click('.paint[data-value="lucht"]'); await wait(1300);
  mark('theme'); await click('nav button[data-tab="home"]'); await wait(1200); await js(`setTheme('light'); 1`); await wait(2000); await js(`setTheme('dark'); 1`); await wait(1500);
  mark('end'); rec = false; await wait(400);
  fs.writeFileSync(path.join(out, 'app.json'), JSON.stringify({ marks, frames }));
  await js(`cancelAll && cancelAll(); 1`).catch(() => {}); await click('[data-cx="chatgpt"]'); await click('[data-cx="claude"]'); await wait(800);
  app.exit(0);
}, 6000));
