// The Store (Settings → Apps): most apps are free; a paid app (now: the Focus guard, €2,99 once) opens with a code, from
// buying it or from a voucher. mau.invalid/wp-json/mau/v1 knows the codes (website/mau-site/includes/store.php):
//  - store       the price, the Stripe link and the explainer video of every app (they change without an app update)
//  - redeem      use a code on this PC (a code works on 1–10 PCs; this PC is only its random install id)
//  - store-claim after buying, this Mau picks up its own code by itself (its install id went along to Stripe)
// What is open is kept in userData/licenses.json; once open, an app stays open, also offline.
// A paid app can be free for everyone for a while (wp-admin → Store → "Gratis voor iedereen"): then it works without a
// code; when that is switched off, whoever did not buy it sees its lock again. The last catalog is kept in
// userData/store-catalog.json, so a free app is open right away at the next start (also offline), and asked every 15 min.
// Mau itself (the "mau" app, beta 44): switched on in wp-admin → Store → "Mau betaald maken". A new Mau
// may be used for a few days (from its first start: the age of its own folder), then it is paid once. Whoever had
// Mau before the date set there is a founder: free forever, as a thank you for testing. That is known here (the
// folder is older than the date) and on mau.invalid (/founder: first seen before the date), which also gives a founder
// its own code, for a new PC later. Until it is switched on, nothing changes.
const { app, ipcMain, shell, BrowserWindow, net } = require('electron');
const fs = require('node:fs'), path = require('node:path');
const { siteGet, solveCheck, looksLikePage } = require('./site-fetch.cjs');

// beta 48: api.mau.invalid (Cloudflare, website/cloud) first; the website's old address as the way round (its hosting's
// robot check answered some PCs with its own page, 2026-10-31). Signing in only exists on the first.
const APIS = process.env.MAU_STORE_API ? [process.env.MAU_STORE_API] : ['https://api.mau.invalid/v1', 'https://mau.invalid/wp-json/mau/v1']; // (tests point it at a pretend site)
const API = APIS[0];
const PAID = ['guard'];                                   // the apps you pay for: the Focus guard (the Texture pack was taken out)
const PACK_APPS = { focus: ['focus', 'tray', 'clips', 'note'], music: ['spotify'], style: ['outfits'] }; // (old packs, free now)
let catalog = { guard: { paid: true, price: '€2,99', buy: '', video: '' } }, catalogAt = 0, claimUntil = 0, claimTimer = null;
const catalogFile = () => path.join(app.getPath('userData'), 'store-catalog.json');
try { const saved = JSON.parse(fs.readFileSync(catalogFile(), 'utf8')); if (saved && typeof saved === 'object') catalog = saved; } catch {}
let paywall = { on: false, cutoff: 0, trialDays: 0 };
let waiting = null, ticketTimer = null; // a new account whose mail link is not clicked yet (see register)
const paywallFile = () => path.join(app.getPath('userData'), 'store-paywall.json');
try { paywall = { ...paywall, ...JSON.parse(fs.readFileSync(paywallFile(), 'utf8')) }; } catch {}

const file = () => path.join(app.getPath('userData'), 'licenses.json');
// A copy outside the settings folder (beta 47): uninstalling with "Also delete my Mau settings" wiped licenses.json
// and the folder's age, so a founder who reinstalled was asked to pay (Rayan, 2026-10-31). %LOCALAPPDATA%\Mau\keep.json
// keeps the codes and the first start; uninstall leaves it. A run with its own profile (tests, npm start) keeps its own.
const ownProfile = !app.isPackaged || app.commandLine.hasSwitch('user-data-dir');
const keepFile = () => process.env.MAU_KEEP_FILE || (ownProfile || !process.env.LOCALAPPDATA ? path.join(app.getPath('userData'), 'keep.json') : path.join(process.env.LOCALAPPDATA, 'Mau', 'keep.json'));
function readKeep() { try { const v = JSON.parse(fs.readFileSync(keepFile(), 'utf8')); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
function writeKeep(v) { try { fs.mkdirSync(path.dirname(keepFile()), { recursive: true }); fs.writeFileSync(keepFile(), JSON.stringify(v, null, 1)); } catch {} }
function load() {
  try { const v = JSON.parse(fs.readFileSync(file(), 'utf8')); if (v && typeof v.apps === 'object') return v; } catch {}
  const k = readKeep(); return { apps: k.apps && typeof k.apps === 'object' ? { ...k.apps } : {} }; // the settings were wiped: what was kept
}
function keep(appId, code, extra = {}) {
  const v = load(); v.apps[appId] = { code, at: new Date().toISOString(), ...extra };
  try { fs.writeFileSync(file(), JSON.stringify(v, null, 1)); } catch {}
  const k = readKeep(); k.apps = { ...(k.apps || {}), [appId]: v.apps[appId] }; writeKeep(k);
}
// at start: what this PC already had goes into the copy, and a wiped licenses.json comes back from it
try {
  let cur = null; try { cur = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch {}
  const k = readKeep();
  if (cur && cur.apps && typeof cur.apps === 'object' && Object.keys(cur.apps).some(id => !k.apps || !k.apps[id])) { k.apps = { ...(k.apps || {}), ...cur.apps }; writeKeep(k); }
  else if (!cur && k.apps && Object.keys(k.apps).length) fs.writeFileSync(file(), JSON.stringify({ apps: k.apps }, null, 1));
} catch {}
// the same random code the update check uses (auto-update.cjs asks here). (beta 132) Also kept in keep.json, so a reinstall
// that wiped the settings is still the same PC for mau.invalid (its founder status, its codes, its free day).
let ownId = '';
function installId() {
  if (ownId) return ownId;
  const f = path.join(app.getPath('userData'), 'install-id'), ok = v => /^[0-9a-f]{32}$/.test(String(v || ''));
  let id = ''; try { id = fs.readFileSync(f, 'utf8').trim(); } catch {}
  const k = readKeep();
  if (!ok(id)) { id = ok(k.installId) ? k.installId : require('node:crypto').randomBytes(16).toString('hex'); try { fs.writeFileSync(f, id); } catch {} }
  if (k.installId !== id) { k.installId = id; writeKeep(k); }
  return (ownId = id);
}
const paidApps = () => Object.entries(catalog).filter(([id, a]) => a.paid && id !== 'styles').map(([id]) => id).concat(PAID).filter((v, i, a) => a.indexOf(v) === i);
const freeNow = id => catalog[id]?.free === true;               // free for everyone right now (the site says so)
// (local build) no account, no codes, no server verdict: every app is open
const NO_ACCOUNT = true;
const has = id => NO_ACCOUNT || Boolean(load().apps[id]) || freeNow(id);

// when this Mau started for the first time: the oldest of its own folder, its install id (they survive updates) and
// the kept copy (it survives a reinstall that wiped the settings)
function firstRun() {
  const times = [], k = readKeep();
  for (const f of [app.getPath('userData'), path.join(app.getPath('userData'), 'install-id')]) { try { const s = fs.statSync(f); times.push(s.birthtimeMs || s.mtimeMs); } catch {} }
  if (Number(k.firstRun) > 0) times.push(Number(k.firstRun));
  const t = times.length ? Math.min(...times) : Date.now();
  if (!(Number(k.firstRun) > 0 && Number(k.firstRun) <= t)) { k.firstRun = t; writeKeep(k); }
  return t;
}
// (beta 64) The free day starts when you choose it ("Try 1 day free" in the welcome tour, the island or Settings), not at
// the first start: a new Mau asks "buy, or try 1 day free?" first. The moment is kept in keep.json, so a reinstall does
// not give a new free day. A Mau that started before this version: while its free days (counted from its first start,
// as before) still run, they are kept as they are; once they are over (or it had none: 0 free days until 2026-11-02), it
// may try once too (beta 68: people who installed in the weekend were told "you can try it for 1 day").
const CHOICE_SINCE = Date.parse('2026-11-02T14:00:00Z');
function trialAt(start, free) {
  const k = readKeep(), t = Number(k.trialAt);
  if (t > 0) return t;
  if (start < CHOICE_SINCE && free > 0 && Date.now() < start + free * 86400e3) { k.trialAt = start; writeKeep(k); return start; }
  return 0;
}
/** Mau itself: { on, founder, bought, trialAt, trialEnds (ms; 0: not started), canTry, allowed, code, price }.
 *  allowed: everything works. canTry: the free days can still be started. */
function localPro() {
  const mine = load().apps.mau, cutoff = (Number(paywall.cutoff) || 0) * 1000, start = firstRun();
  const founder = Boolean(mine?.founder) || Boolean(cutoff && start < cutoff);
  const bought = Boolean(mine && !mine.founder);
  const free = Math.max(0, Number(paywall.trialDays) || 0); // 0: new Maus pay right away
  const tAt = founder || bought ? 0 : trialAt(start, free), trialEnds = tAt ? tAt + free * 86400e3 : 0;
  return { on: Boolean(paywall.on), cutoff: Number(paywall.cutoff) || 0, founder, bought, trialAt: tAt, trialEnds, trialDays: free,
    canTry: Boolean(paywall.on) && free > 0 && !tAt && !founder && !bought,
    // (beta 69) while the free day runs: buy it cheaper (wp-admin → Store → "Korting tijdens de proefdag")
    offer: paywall.on && paywall.offer?.buy && !founder && !bought && tAt > 0 && Date.now() < trialEnds ? { price: paywall.offer.price } : null,
    // (beta 78) the free day is over and nothing bought: 48 hours with 15% off (COMEBACK_CODE, filled in at the checkout)
    comeback: paywall.on && !founder && !bought && tAt > 0 && Date.now() >= trialEnds && Date.now() < trialEnds + COMEBACK_MS ? { until: trialEnds + COMEBACK_MS, pct: 15 } : null,
    allowed: !paywall.on || founder || bought || (tAt > 0 && Date.now() < trialEnds),
    code: mine?.code || '', price: catalog.mau?.price || '€9,99' };
}
// ---------- (beta 132) the verdict: mau.invalid decides, not files on this PC ----------
// Until now this PC decided by itself from its folder's age and keep.json, and both can be edited (two people showed it,
// Nov 2026). Now it asks api.mau.invalid (POST /v1/verdict) with its install id, its code, its account and what it believes
// itself, and keeps the answer (verdict.json + keep.json), so offline it still knows. As long as the server says
// enforce: false the answer is only kept (the server writes down where they disagree); with enforce: true it decides.
// No answer yet (a brand-new PC that never reached mau.invalid): what this PC believes, as before.
const verdictFile = () => path.join(app.getPath('userData'), 'verdict.json');
let verdictCache;
function readVerdict() {
  if (verdictCache !== undefined) return verdictCache;
  let v = null; try { v = JSON.parse(fs.readFileSync(verdictFile(), 'utf8')); } catch {}
  if (!v || v.v !== 1) { const k = readKeep(); v = k.verdict && k.verdict.v === 1 ? k.verdict : null; }
  return (verdictCache = v);
}
function saveVerdict(v) {
  verdictCache = v;
  try { if (v) fs.writeFileSync(verdictFile(), JSON.stringify(v)); else fs.rmSync(verdictFile(), { force: true }); } catch {}
  const k = readKeep(); if (v) k.verdict = v; else delete k.verdict; writeKeep(k);
}
function pro() {
  // (local build) no account: no paywall, no trial, no server verdict — everything is allowed
  if (NO_ACCOUNT) return { on: false, cutoff: 0, founder: true, bought: true, trialAt: 0, trialEnds: 0, trialDays: 0, canTry: false,
    offer: null, comeback: null, allowed: true, code: '', price: catalog.mau?.price || '€9,99', checked: true };
  const mine = localPro(), v = readVerdict();
  if (!v || v.enforce !== true || v.install !== installId()) return mine;
  const off = Number(v.now) * 1000 - Number(v.localAt) || 0, nowMs = Date.now() + off; // the server's clock when it answered
  const founder = v.founder === true, bought = v.bought === true, on = v.on === true, free = Math.max(0, Number(v.trialDays) || 0);
  let tAt = founder || bought ? 0 : (Number(v.trialAt) || 0) * 1000;
  const localT = Number(readKeep().trialAt) || 0; // started here after the last answer: the next answer locks it on mau.invalid
  if (!tAt && !founder && !bought && localT > 0 && localT >= Number(v.localAt) - 60000 && localT <= Date.now() + 60000) tAt = localT;
  const trialEnds = tAt ? tAt + free * 86400e3 : 0;
  return { ...mine, on, founder, bought, trialAt: tAt, trialEnds, trialDays: free, checked: true,
    canTry: on && free > 0 && !tAt && !founder && !bought,
    offer: on && paywall.offer?.buy && !founder && !bought && tAt > 0 && nowMs < trialEnds ? { price: paywall.offer.price } : null,
    comeback: on && !founder && !bought && tAt > 0 && nowMs >= trialEnds && nowMs < trialEnds + COMEBACK_MS ? { until: trialEnds + COMEBACK_MS, pct: 15 } : null,
    allowed: !on || founder || bought || (tAt > 0 && nowMs < trialEnds) };
}
let verdictBusy = null;
/** Asks mau.invalid for the verdict and keeps it. Never throws; offline: what was known stays. */
function refreshVerdict() {
  if (verdictBusy) return verdictBusy;
  verdictBusy = (async () => {
    const local = localPro(), own = load().apps.mau, a = account();
    try {
      const r = await api('/verdict', { method: 'POST', headers: a ? { Authorization: 'Bearer ' + a.token } : {}, body: JSON.stringify({ install: installId(), code: own?.code || '', version: app.getVersion(),
        claim: { founder: local.founder, bought: local.bought, trialAt: local.trialAt ? Math.floor(local.trialAt / 1000) : 0, allowed: local.allowed } }) }, APIS.slice(0, 1));
      if (r?.ok === true && r.v === 1) {
        const before = JSON.stringify(view());
        // a founder known to mau.invalid by this PC's age gets its own code (for a new PC later), like /founder gives one
        if (r.founder === true && !own?.code && /^[A-Z0-9-]{6,40}$/.test(String(r.code || ''))) keep('mau', String(r.code), { founder: true });
        saveVerdict({ v: 1, enforce: r.enforce === true, on: r.on === true, founder: r.founder === true, bought: r.bought === true, trialAt: Number(r.trialAt) || 0,
          trialDays: Number(r.trialDays) || 0, now: Number(r.now) || Math.floor(Date.now() / 1000), allowed: r.allowed === true, install: installId(), localAt: Date.now() });
        if (JSON.stringify(view()) !== before) broadcast();
      } else if (r?.ok === false && r.error === 'off' && readVerdict()) { saveVerdict(null); broadcast(); } // switched off on mau.invalid: back to this PC's own idea
    } catch {}
  })().finally(() => { verdictBusy = null; });
  return verdictBusy;
}
/** "Try 1 day free": starts the free days, once per PC. Since beta 70 it asks your e-mail first (the user: "so I can keep in
 *  touch with the customer"); it goes to mau.invalid (POST /trial), again later when Mau was offline. mau.invalid hears
 *  the start itself with the next update check (made now). */
const mailOk = s => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(String(s || ''));
function tryFree(email) {
  if (!pro().canTry) return { ok: false, error: 'used', ...view() };
  const mail = String(email || readKeep().trialEmail || '').trim().toLowerCase().slice(0, 254);
  if (!mailOk(mail)) return { ok: false, error: 'email', ...view() };
  if (readKeep().trialEmailOk !== mail) return { ok: false, error: 'verify', ...view() }; // (beta 73) the code from the mail first
  const k = readKeep(); k.trialAt = Date.now(); k.trialEmail = mail; k.trialEmailSent = false; writeKeep(k); broadcast();
  sendTrialEmail(); refreshVerdict();
  setTimeout(() => { try { require('./auto-update.cjs').check(); } catch {} }, 1500);
  return { ok: true, ...view() };
}
/** (beta 73) your e-mail before the free day, checked: mau.invalid mails a 6-digit code (5 made-up addresses bounced on
 *  2026-11-03), verifyTrialCode() checks it and mau.invalid keeps the address (wp-admin → Proeftijd). When mau.invalid can't be
 *  reached at all, the day may start without a code (the address goes along later, unchecked). */
const trialLang = () => (app.getLocale?.() || '').startsWith('nl') ? 'nl' : 'en';
async function sendTrialCode(email) {
  const mail = String(email || '').trim().toLowerCase().slice(0, 254);
  if (!mailOk(mail)) return { ok: false, error: 'email' };
  const k = readKeep(); k.trialEmail = mail; k.trialEmailSent = false; if (k.trialEmailOk !== mail) delete k.trialEmailOk; writeKeep(k);
  try {
    const r = await api('/trial', { method: 'POST', body: JSON.stringify({ install: installId(), email: mail, lang: trialLang(), send: true }) }, APIS.slice(0, 1));
    if (r?.ok) return { ok: true };
    if (r?.error && r.error !== 'mail') return { ok: false, error: String(r.error) }; // (beta 74) 'mail': mau.invalid could not send it (a daily limit): the day may start
  } catch {}
  const k2 = readKeep(); k2.trialEmailOk = mail; writeKeep(k2);
  return { ok: true, offline: true };
}
async function verifyTrialCode(code) {
  const mail = readKeep().trialEmail; if (!mail) return { ok: false, error: 'email' };
  try {
    const r = await api('/trial/verify', { method: 'POST', body: JSON.stringify({ install: installId(), email: mail, code: String(code || '').replace(/\D/g, '').slice(0, 6) }) }, APIS.slice(0, 1));
    if (r?.ok) { const k = readKeep(); k.trialEmailOk = mail; k.trialEmailSent = true; writeKeep(k); return { ok: true }; }
    return { ok: false, error: String(r?.error || 'code') };
  } catch { return { ok: false, error: 'offline' }; }
}
async function sendTrialEmail() {
  const k = readKeep(); if (!k.trialEmail || k.trialEmailSent) return;
  try {
    const r = await api('/trial', { method: 'POST', body: JSON.stringify({ install: installId(), email: k.trialEmail, lang: app.getLocale?.().startsWith('nl') ? 'nl' : 'en' }) }, APIS.slice(0, 1));
    if (r?.ok) { const k2 = readKeep(); k2.trialEmailSent = true; writeKeep(k2); }
  } catch {}
}
const paywallKnown = () => fs.existsSync(paywallFile()); // (a brand-new Mau has not heard from mau.invalid yet)
function view() {
  const owned = Object.keys(load().apps), free = paidApps().filter(freeNow);
  return { free: false, packs: [], apps: NO_ACCOUNT ? [...new Set([...owned, ...free, ...paidApps(), ...Object.keys(catalog)])] : [...new Set([...owned, ...free])], owned, freeNow: free, locked: NO_ACCOUNT ? [] : paidApps().filter(id => !owned.includes(id) && !freeNow(id)), code: '', packApps: PACK_APPS, catalog, pro: pro(), account: account() ? { email: account().email, pcs: account().pcs ?? null, maxPcs: account().maxPcs ?? 3 } : null, paidHere: paidHere(), buying: Date.now() < claimUntil && !load().apps.mau, waiting: waiting ? { email: waiting.email } : null };
}
// a founder gets its own code from mau.invalid (for a new PC later); once, when the date is known
let askedFounder = false;
async function founderCode() {
  if (askedFounder || !paywall.cutoff || load().apps.mau?.code) return;
  askedFounder = true;
  try {
    const r = await api('/founder?install=' + installId());
    if (r?.founder && /^[A-Z0-9-]{6,40}$/.test(String(r.code || ''))) { keep('mau', String(r.code), { founder: true }); broadcast(); }
  } catch { askedFounder = false; }
}
function broadcast() {
  const v = view();
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed() && /(mascot|settings-app)\.html/.test(w.webContents.getURL())) w.webContents.send('license:changed', v);
  app.emit('mau-license', v);
}

// through Chromium's network first, like the update check (auto-update.cjs: proxies, VPNs, virus scanners), then Node's
// asking: like a browser and past a hosting firewall's check page (site-fetch.cjs); sending a code: the same network, and
// after a check page once more, once the hidden window passed it
async function api(route, options = {}, bases = APIS) {
  let last = null;
  for (const base of bases) { try { return await apiAt(base, route, options); } catch (e) { last = e; } } // then the next address
  throw last || new Error('offline');
}
async function apiAt(base, route, options) {
  if (!options.method || options.method === 'GET') return siteGet(base + route, { as: 'json', ms: 10000, headers: options.headers || {} });
  const init = () => ({ ...options, headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(options.headers || {}) }, credentials: 'include', signal: AbortSignal.timeout(10000) }); // (with the check page's cookie, site-fetch.cjs)
  const once = async () => {
    let res; try { res = await net.fetch(base + route, init()); } catch { res = await fetch(base + route, init()); }
    const text = await res.text();
    if (looksLikePage(text)) { const e = new Error('check page'); e.page = true; throw e; }
    return JSON.parse(text);
  };
  try { return await once(); }
  catch (e) { if (!e.page || !(await solveCheck(base + '/store'))) throw e; return once(); }
}

// ---------- your account (beta 50): an e-mail address and a password; what that account bought or got comes along ----------
// (beta 48-49 signed in with a 6-digit code from a mail; the server still answers those versions)
const account = () => { const a = load().account; return a && a.email && /^[0-9a-f]{64}$/.test(a.token || '') ? a : null; };
function saveAccount(a) { const v = load(); if (a) v.account = a; else delete v.account; try { fs.writeFileSync(file(), JSON.stringify(v, null, 1)); } catch {} }
/** What the server says this account has: kept like a code (it stays open, also offline). true: something changed. */
function applyAccount(r) {
  let changed = false;
  for (const [id, e] of Object.entries(r.apps || {})) {
    const founder = id === 'mau' && (Boolean(r.founder) || e.kind === 'founder' || e.kind === 'voucher'), mine = load().apps[id];
    if (mine && !mine.account) continue; // this PC has it by itself (its own founder status, bought or a code typed here): left alone
    if (!mine || (founder && !mine.founder) || mine.code !== e.code) { keep(id, String(e.code || ''), { ...(founder ? { founder: true } : {}), account: true }); changed = true; }
  }
  const own = load().apps.mau;
  if (r.founder && (!own || (own.account && !own.founder))) { keep('mau', own?.code || '', { founder: true, account: true }); changed = true; }
  const a = account(); if (a && (a.pcs !== r.pcs || a.maxPcs !== r.maxPcs) && r.pcs != null) { saveAccount({ ...a, pcs: r.pcs, maxPcs: r.maxPcs }); changed = true; }
  return changed;
}
/** Signed out (here, or this PC was signed out from another one): what came with the account goes; what this PC has by
 *  itself (its own founder status, bought on it, a code typed here) stays. */
function dropAccount() {
  saveAccount(null);
  const v = load(), k = readKeep(); let gone = false;
  for (const [id, e] of Object.entries(v.apps)) if (e && e.account) { delete v.apps[id]; if (k.apps) delete k.apps[id]; gone = true; }
  if (gone) { try { fs.writeFileSync(file(), JSON.stringify(v, null, 1)); } catch {} writeKeep(k); }
}
// A new account: the server mails a link to confirm the address. Until it is clicked (at most 30 minutes) this Mau asks
// every 3 seconds with the ticket it got, then signs in by itself. The password waits in memory only, never on disk.
async function register(email, password) {
  try {
    const r = await api('/account/register', { method: 'POST', body: JSON.stringify({ email, password }) }, APIS.slice(0, 1));
    if (!r?.ok) return { ok: false, error: r?.error || 'unknown', ...view() };
    waiting = { email, password, ticket: r.ticket, until: Date.now() + 30 * 60000 }; watchTicket(); broadcast();
    return { ok: true, ...view() };
  } catch { return { ok: false, error: 'offline', ...view() }; }
}
function watchTicket() {
  clearTimeout(ticketTimer);
  if (!waiting || Date.now() > waiting.until) { if (waiting) { waiting = null; broadcast(); } return; }
  ticketTimer = setTimeout(async () => {
    const w = waiting; if (!w) return;
    try {
      const r = await api('/account/ticket', { method: 'POST', body: JSON.stringify({ ticket: w.ticket }) }, APIS.slice(0, 1));
      if (r?.confirmed && waiting === w) { waiting = null; const s = await login(w.email, w.password); if (!s.ok) broadcast(); return; }
    } catch {}
    watchTicket();
  }, 3000);
}
const resend = () => waiting ? register(waiting.email, waiting.password) : { ok: false, error: 'unknown', ...view() };
function cancelWaiting() { waiting = null; clearTimeout(ticketTimer); broadcast(); return { ok: true, ...view() }; }
async function login(email, password, replace = false) { // replace: the account is on 3 PCs already, sign those out
  try {
    const r = await api('/account/login', { method: 'POST', body: JSON.stringify({ email, password, install: installId(), replace }) }, APIS.slice(0, 1));
    if (!r?.ok) return { ok: false, error: r?.error || 'unknown', pcs: r?.pcs, maxPcs: r?.maxPcs, ...view() };
    waiting = null; clearTimeout(ticketTimer); saveAccount({ email: r.email, token: r.token, pcs: r.pcs, maxPcs: r.maxPcs }); applyAccount(r); broadcast(); refreshVerdict();
    return { ok: true, ...view() };
  } catch { return { ok: false, error: 'offline', ...view() }; }
}
/** Paid on this PC (beta 52: "Create account · €9,99" → Stripe) and no account yet: the address it paid with. */
function paidHere() {
  const own = load().apps.mau;
  return !account() && own && !own.account && !own.founder && own.email ? { email: own.email } : null;
}
/** After paying: only a password, and the account for that address exists (signed in here). */
async function claimAccount(password) {
  try {
    const r = await api('/account/claim', { method: 'POST', body: JSON.stringify({ install: installId(), password }) }, APIS.slice(0, 1));
    if (!r?.ok) return { ok: false, error: r?.error || 'unknown', email: r?.email, ...view() };
    saveAccount({ email: r.email, token: r.token, pcs: r.pcs, maxPcs: r.maxPcs }); applyAccount(r); broadcast(); refreshVerdict();
    return { ok: true, ...view() };
  } catch { return { ok: false, error: 'offline', ...view() }; }
}
async function forgot(email) {
  try { const r = await api('/account/forgot', { method: 'POST', body: JSON.stringify({ email }) }, APIS.slice(0, 1)); return r?.ok ? { ok: true } : { ok: false, error: r?.error || 'unknown' }; }
  catch { return { ok: false, error: 'offline' }; }
}
async function logout() { // (frees this PC's place on the account; what came with the account goes, see dropAccount)
  const a = account();
  if (a) { try { await api('/logout', { method: 'POST', body: '{}', headers: { Authorization: 'Bearer ' + a.token } }, APIS.slice(0, 1)); } catch {} }
  dropAccount(); broadcast(); refreshVerdict();
  return { ok: true, ...view() };
}
/** Something bought later with the same e-mail address (on the website) opens here too. */
async function refreshAccount() {
  const a = account(); if (!a) return;
  try {
    const r = await api('/me', { headers: { Authorization: 'Bearer ' + a.token } }, APIS.slice(0, 1));
    if (r?.ok) { if (applyAccount(r)) broadcast(); }
    else if (r?.error === 'signed out') { dropAccount(); broadcast(); } // signed out from another PC ("sign the others out")
  } catch {}
}
async function refreshCatalog(force = false) {
  if (!force && Date.now() - catalogAt < 15 * 60000) return;
  catalogAt = Date.now();
  try {
    const r = await api('/store');
    const o = r?.paywall?.offer, offer = o && /^https:[/][/]buy[.]stripe[.]com[/]/.test(String(o.buy || '')) ? { buy: String(o.buy), price: String(o.price || '').slice(0, 20) } : null;
    const pw = r?.paywall && typeof r.paywall === 'object' ? { on: Boolean(r.paywall.on), cutoff: Number(r.paywall.cutoff) || 0, trialDays: Math.max(0, Number(r.paywall.trialDays) || 0), offer } : null;
    if (pw && JSON.stringify(pw) !== JSON.stringify(paywall)) { paywall = pw; try { fs.writeFileSync(paywallFile(), JSON.stringify(paywall)); } catch {} broadcast(); }
    if (paywall.cutoff) founderCode();
    if (!r?.apps || typeof r.apps !== 'object' || JSON.stringify(r.apps) === JSON.stringify(catalog)) return;
    catalog = r.apps; try { fs.writeFileSync(catalogFile(), JSON.stringify(catalog)); } catch {}
    broadcast(); // also the Focus guard: it starts or stops (focus-guard-main.cjs)
  } catch { catalogAt = 0; }
  finally { refreshAccount(); sendTrialEmail(); refreshVerdict(); }
}

async function activate(code) {
  code = String(code || '').trim().toUpperCase().slice(0, 40);
  if (!/^[A-Z0-9-]{6,40}$/.test(code)) return { ok: false, error: 'bad', ...view() };
  try {
    const r = await api('/redeem', { method: 'POST', body: JSON.stringify({ code, install: installId() }) });
    if (!r?.ok) return { ok: false, error: r?.error || 'unknown', ...view() };
    keep(r.app, r.code, r.kind === 'founder' || (r.app === 'mau' && r.kind === 'voucher') ? { founder: true } : {}); broadcast(); refreshVerdict();
    return { ok: true, app: r.app, ...view() };
  } catch { return { ok: false, error: 'offline', ...view() }; }
}
async function claim() {
  try {
    const r = await api('/store-claim?install=' + installId());
    let any = false;
    for (const c of r?.codes || []) if (!has(c.app)) { keep(c.app, c.code, c.email ? { email: String(c.email) } : {}); any = true; }
    if (any) { broadcast(); refreshVerdict(); }
    return any;
  } catch { return false; }
}
// buying: the app's Stripe page, with this Mau's install id, then ask a while whether the payment went through
const COMEBACK_MS = 48 * 3600e3, COMEBACK_CODE = 'COMEBACK15'; // (wp-admin → Kortingscodes: 15%, Mau)
function buy(appId, email) { // (email: from the welcome tour, already filled in at the checkout)
  const offer = appId === 'mau' && Boolean(pro().offer), link = offer ? paywall.offer.buy : catalog[appId]?.buy; // (during the free day: the cheaper link)
  if (!/^https:\/\/buy\.stripe\.com\//.test(link || '')) return { ok: false, error: 'closed' };
  const comeback = appId === 'mau' && !offer && Boolean(pro().comeback); // (beta 78) the 15% is filled in at the checkout
  shell.openExternal(`${link}${link.includes('?') ? '&' : '?'}client_reference_id=${encodeURIComponent((offer ? 'mauoffer' : appId) + '_' + installId())}${comeback ? '&prefilled_promo_code=' + COMEBACK_CODE : ''}${mailOk(email) ? '&prefilled_email=' + encodeURIComponent(String(email).trim()) : ''}`);
  claimUntil = Date.now() + 30 * 60000; broadcast(); // (buying: Settings → Account waits for the payment)
  clearInterval(claimTimer);
  claimTimer = setInterval(async () => { if (Date.now() > claimUntil || (await claim() && paidApps().every(has))) clearInterval(claimTimer); }, 5000);
  return { ok: true };
}

const ours = e => { const url = e.senderFrame?.url || ''; return url.startsWith('file:') && /(mascot|settings-app)\.html/.test(url); };
ipcMain.handle('license:get', e => { if (!ours(e)) return null; refreshCatalog(); return view(); });
ipcMain.handle('license:activate', (e, code) => ours(e) ? activate(code) : null);
ipcMain.handle('license:buy', (e, appId) => ours(e) ? buy(String(appId || '')) : null);
ipcMain.handle('license:try', (e, email) => ours(e) ? tryFree(email) : null);
ipcMain.handle('license:trial-code', (e, email) => ours(e) ? sendTrialCode(email) : null);
ipcMain.handle('license:trial-verify', (e, code) => ours(e) ? verifyTrialCode(code) : null);
ipcMain.handle('license:claim', async e => { if (!ours(e)) return null; await claim(); return view(); });
ipcMain.handle('license:remove', e => ours(e) ? { ok: true, ...view() } : null); // (codes stay: an app you have stays open)
const mailOf = v => String(v || '').trim().slice(0, 200), passOf = v => String(v || '').slice(0, 200);
ipcMain.handle('license:register', (e, email, password) => ours(e) ? register(mailOf(email), passOf(password)) : null);
ipcMain.handle('license:login', (e, email, password, replace) => ours(e) ? login(mailOf(email), passOf(password), replace === true) : null);
ipcMain.handle('license:forgot', (e, email) => ours(e) ? forgot(mailOf(email)) : null);
ipcMain.handle('license:claim-account', (e, password) => ours(e) ? claimAccount(passOf(password)) : null);
ipcMain.handle('license:resend', e => ours(e) ? resend() : null);
ipcMain.handle('license:cancel-wait', e => ours(e) ? cancelWaiting() : null);
ipcMain.handle('license:logout', e => ours(e) ? logout() : null);
// the Store's "See it on your island" (Texture pack): the island plays its styles for a moment (texture-ui.js)
ipcMain.on('texture:demo', (e, kind) => {
  if (!ours(e) || !/^[a-z]{3,6}(:[a-z]{3,8})?$/.test(String(kind || ''))) return;
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed() && /mascot\.html/.test(w.webContents.getURL())) w.webContents.send('texture:demo', String(kind));
});

app.whenReady().then(() => { setTimeout(() => { refreshCatalog(true); claim(); }, 8000); setInterval(() => refreshCatalog(true), 15 * 60000); }); // a code bought while Mau was off; free or paid again

// Mochi Plus (mochi-plus-main.cjs, beta 124): this PC and, when signed in, the account's token for api.mau.invalid
const mochiAuth = () => ({ install: installId(), token: account()?.token || '' });
module.exports = { mochiAuth, installId, refreshVerdict, view, has, pro, buy, tryFree, sendTrialCode, verifyTrialCode, paywallKnown, signIn: (email, password, replace) => login(mailOf(email), passOf(password), replace === true), forgotPassword: email => forgot(mailOf(email)), PACK_APPS, refresh: () => refreshCatalog(true) }; // buy, tryFree: also the welcome tour 
