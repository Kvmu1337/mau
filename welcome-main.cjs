// The welcome tour (welcome.html): the first time Mau starts, the island asks a few things: where you live (and so the
// language), which AIs Mau should follow (Claude Code, Codex), your Home and Mochi's name. It is a window with the
// island's shape, exactly over the island at the top of your screen: a real window, so typing in it just works.
// The answers go into the island's own preferences (mau-fun.js); connecting uses the same code as Settings.
// Opened by the island on a brand-new Mau, and any time from the tray menu ("Set up Mau…").
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const { t: T } = require('./lang-main.cjs'); // the tray, dialogs and pages the main process shows itself
const path = require('node:path');

let win = null, quitting = false, waiting = false;
app.on('before-quit', () => { quitting = true; });
// just installed (Mau-Setup.exe starts Mau with --fresh-install): Mau first fetches the newest version, which
// can mean a restart; the tour waits for that (at most a minute) so it does not pop up and vanish
const freshInstall = app.isPackaged && process.argv.includes('--fresh-install');
const island = () => BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && /mascot\.html/.test(w.webContents.getURL()));
const fromWelcome = e => win && !win.isDestroyed() && e.sender === win.webContents;
const fromIsland = e => /mascot\.html/.test(e.senderFrame?.url || '');
const settings = () => require('./settings-app-main.cjs'); // connect() and connections(), shared with Settings

function open() {
  if (process.env.REC_OUT || process.env.REC_INVISIBLE) return; // test recordings: never a window on the user's screen
  if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  if (freshInstall && !app.mauFreshChecked) {
    if (waiting) return; waiting = true;
    const go = () => { clearTimeout(later); app.removeListener('mau-fresh-checked', go); app.mauFreshChecked = true; if (!quitting) open(); };
    const later = setTimeout(go, 60000); app.once('mau-fresh-checked', go); return;
  }
  const screenBox = screen.getDisplayMatching(island()?.getBounds() || screen.getPrimaryDisplay().bounds).bounds, W = 700, H = 340; // (the island plus room for its shadow)
  win = new BrowserWindow({
    x: Math.round(screenBox.x + (screenBox.width - W) / 2), y: screenBox.y, width: W, height: H, frame: false, transparent: true, hasShadow: false, backgroundColor: '#00000000',
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, show: false, alwaysOnTop: true,
    title: T('Welcome to Mau'), icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'welcome-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.loadFile(path.join(__dirname, 'welcome.html'));
  // to the front: Windows lets a program that starts in the background open its window BEHIND the others, and new customers
  // never saw the tour ("it only shows the commands"). It lies on top like the island itself; the taskbar button blinks if
  // Windows did not give it the keyboard yet.
  win.once('ready-to-show', () => {
    win.setAlwaysOnTop(true, 'screen-saver'); win.show(); win.moveTop(); win.focus();
    if (!win.isFocused()) { win.flashFrame(true); win.once('focus', () => win?.flashFrame(false)); }
  });
  win.on('closed', () => { win = null; if (!quitting) seen(); }); // Mau quitting (an update) is not you closing it
}
// closed with ✕ before the end: that counts as seen too, so the tour comes once and not on every start
function seen() {
  try {
    island()?.webContents.executeJavaScript(`(() => { const p = window.__mauPrefs?.(); if (!p || p.welcomed !== false) return;
      p.welcomed = true; const c = window.__mauPack?.code(); if (c) { p.uiLang = c; p.lang = 'en'; window.mau?.langMain?.(c); } try { localStorage.setItem('mau:prefs', JSON.stringify(p)); } catch {} })()`).catch(() => {});
  } catch {}
}

// A brand-new Mau starts with Windows (beta 63). Half of the people opened Mau only once: after a restart it was
// gone and they forgot it. Done once, when the island opens the tour on a new Mau (the tray's "Set up Mau…" does
// not); the marker keeps a switch you turned off (Settings → General, the tray) off. Never for test copies.
function startWithWindowsOnce() {
  if (!app.isPackaged || process.env.REC_OUT || process.argv.some(a => a.startsWith('--user-data-dir'))) return;
  const marker = path.join(app.getPath('userData'), 'start-with-windows-default');
  try {
    if (require('node:fs').existsSync(marker)) return;
    require('node:fs').writeFileSync(marker, new Date().toISOString());
    app.setLoginItemSettings({ openAtLogin: true }); // the same as the switch (tray-main.cjs loginOptions: {} when installed)
  } catch {}
}

ipcMain.on('welcome:open', e => { if (fromIsland(e)) { startWithWindowsOnce(); open(); } });
// (beta 78) also Maus from before beta 63 start with Windows, once (the marker: a switch turned off since then stays off)
app.whenReady().then(() => setTimeout(startWithWindowsOnce, 8000));
app.on('mau-open-welcome', open);

// what the island has now (so the tour starts from your current choices)
ipcMain.handle('welcome:prefs', async e => {
  if (!fromWelcome(e)) return null;
  try {
    return await island()?.webContents.executeJavaScript('(() => { const p = window.__mauPrefs?.() || {}; return { lang: p.lang, uiLang: p.uiLang, welcomed: p.welcomed, name: p.name, country: p.country || "", home: window.__mauHomeStyle?.() }; })()');
  } catch { return null; }
});
ipcMain.handle('welcome:homes', async (e, lang) => { // the four Home pages, drawn by the island itself
  if (!fromWelcome(e)) return null;
  try { return await island()?.webContents.executeJavaScript(`window.__mauHomePreview?.(${JSON.stringify(lang === 'nl' ? 'nl' : 'en')})`); } catch { return null; }
});
ipcMain.handle('welcome:connections', async e => { if (!fromWelcome(e)) return null; try { return await settings().connections(); } catch (err) { return { ok: false, error: String(err?.message || err) }; } });
ipcMain.handle('welcome:connect', async (e, id, on) => { // connect, or disconnect again
  if (!fromWelcome(e) || !['claudecode', 'codex'].includes(id)) return null;
  try { return await settings().connect(id, on !== false); } catch (err) { return { ok: false, error: String(err?.message || err) }; }
});

// the answers: only known values reach the island
ipcMain.handle('welcome:finish', async (e, a) => {
  if (!fromWelcome(e)) return false;
  const clean = { welcomed: true };
  if (['en', 'nl', 'es', 'pt', 'de', 'fr', 'hi'].includes(a?.lang)) { clean.uiLang = a.lang; clean.lang = a.lang === 'nl' ? 'nl' : 'en'; } // (prefs.lang is only ever nl or en: lang-pack.js does the rest)
  if (typeof a?.country === 'string' && /^[A-Z]{2}$/.test(a.country)) clean.country = a.country;
  if (typeof a?.name === 'string') clean.name = a.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Mochi';
  const home = ['clock', 'dials', 'colours', 'all'].includes(a?.home) ? a.home : '';
  try {
    await island()?.webContents.executeJavaScript(`(() => { const p = window.__mauPrefs?.(); if (!p) return false;
      Object.assign(p, ${JSON.stringify(clean)}); window.__mauPack?.set(p.uiLang); window.__mauPack?.pet(p.name); window.mau?.langMain?.(p.uiLang); try { localStorage.setItem('mau:prefs', JSON.stringify(p)); } catch {} window.__mauHomeChoose?.(${JSON.stringify(home)}); return true; })()`);
  } catch { return false; }
  return true;
});
// the account step (beta 52): the first question is your account. Making one is buying Mau (Stripe, then a password in
// Settings → Account); a Founder (had Mau during the beta) makes a free one; or sign in. Nothing is asked when Mau
// is free for everyone, or this PC already has its account.
const license = () => require('./license-main.cjs');
// (beta 64) a new Mau chooses: buy it, or try it 1 day free (the free day starts then, license-main.cjs tryFree)
ipcMain.handle('welcome:account', async e => {
  if (!fromWelcome(e)) return null;
  try {
    const L = license(); if (!L.paywallKnown()) await Promise.race([L.refresh(), new Promise(r => setTimeout(r, 4000))]); // (just installed)
    const v = L.view(), p = v.pro || {};
    return { on: !!p.on, founder: !!p.founder, allowed: !!p.allowed, canTry: !!p.canTry, trialDays: p.trialDays || 0, price: p.price || '€9,99', account: v.account?.email || '' };
  } catch { return null; }
});
ipcMain.handle('welcome:account-go', async (e, what, email, password) => {
  if (!fromWelcome(e)) return null;
  if (what === 'login' || what === 'replace') { const r = await license().signIn(email, password, what === 'replace'); return { ok: !!r?.ok, error: r?.error, pcs: r?.pcs }; } // (beta 80) right in the tour
  if (what === 'forgot') return license().forgotPassword(email);
  if (what === 'try') { const r = license().tryFree(email); return { ok: !!r?.ok, error: r?.error }; } // (beta 70: with your e-mail)
  if (what === 'email') return license().sendTrialCode(email);   // (beta 72) the tour asks your e-mail first; (beta 73) a code is mailed
  if (what === 'code') return license().verifyTrialCode(email);   // (here "email" holds the code from the mail)
  const r = what === 'buy' ? license().buy('mau', email) : { ok: true };
  if (r?.ok) { // (after paying you choose your password there; or sign in there). Out of the way of your browser until you come back.
    settings().open('account');
    if (win && !win.isDestroyed()) { win.setAlwaysOnTop(false); win.once('focus', () => { if (win && !win.isDestroyed()) win.setAlwaysOnTop(true, 'screen-saver'); }); }
  }
  return r;
});
// done: the window closes and the island opens on Home
ipcMain.on('welcome:close', e => {
  if (!fromWelcome(e)) return;
  win.close();
  const w = island(); if (w) { w.showInactive(); w.webContents.send('extras:shortcut', 'home'); }
});

module.exports = { open };
