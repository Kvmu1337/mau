'use strict';
// Mau fun: faces, blinking, startup show, sounds, confetti, sleeping, dancing, outfits,
// limit warnings, a focus timer, and all the "make it yours" options in Settings.
// Reads the Claude Code status from ai-monitor-ui.js (window.__mauStatus) and draws through
// the hooks in drawGhost (mascot.html): __mauGhostFx, __mauGhostDecor and __mauLook.
(function mauFun() {
  const now = () => performance.now();
  const store = {
    get: (key, fallback) => { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
    set: (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
  };

  // ---------- preferences (Settings → Algemeen) ----------
  // How many frames a second the island draws (mascot.html render()): Vloeiend 60 (30 resting), Licht 30 (15 resting).
  // Automatisch picks Licht on PCs with 4 or fewer processor threads.
  window.__mauFps = resting => {
    const p = window.__mauPrefs?.() || {};
    if (p.perf === 'max') return resting ? 60 : 1000; // Maximaal: as often as the screen refreshes (120/144 Hz screens)
    const light = p.perf === 'light' || (p.perf !== 'smooth' && (navigator.hardwareConcurrency || 8) <= 4);
    return light ? (resting ? 15 : 30) : (resting ? 30 : 60);
  };
  const DEFAULTS = { lang: 'en', speed: 'snel', focusMin: 25, focusSec: 1500,eye: 'wit', body: 'wolk', palette: 'klassiek', faces: true, blink: true,
    dance: true, confetti: true, chimes: true, notify: true, startup: true, outfit: 'auto', sleepMin: 10, warnAt: 80,
    pack: 'klassiek', seasonal: true, hunger: true, volumeHud: true, netIcons: true, batteryWarn: true, appAnim: true,
    testMode: false, stats: true, perf: 'auto', lyrics: true, gameMode: true, size: 'normaal', seeThrough: 0, musicTint: true, material: 'black', glassBlur: 18, glassTint: 'auto', lyricsWords: false, mochiVoice: 'voice', aiSees: true, texture: 'none', restEyes: true, restLeft: 'none', restRight: 'none', clock: 'auto', islandStyle: 'attached', openOn: 'hover', guardOn: false, guardSites: ['youtube', 'tiktok', 'instagram'], guardCustom: '', guardWait: 5, guardAllow: 5, name: 'Mau', lightBusy: '#ff9a1f', lightDone: '#22e05a', lightError: '#ff3b3b' };
  const savedPrefs = store.get('mau:prefs', {});
  // everyone sees the welcome tour once: a new Mau, and (1.2.0-beta.8) everyone who already had Mau,
  // also those an earlier version had already marked as done
  if (savedPrefs.tourVersion !== 2) { savedPrefs.welcomed = false; savedPrefs.tourVersion = 2; store.set('mau:prefs', savedPrefs); }
  if (!savedPrefs.newLook) { savedPrefs.body = 'wolk'; savedPrefs.newLook = true; store.set('mau:prefs', savedPrefs); } // switch once to the new white look
  if (!savedPrefs.englishDefault) { savedPrefs.lang = 'en'; savedPrefs.englishDefault = true; store.set('mau:prefs', savedPrefs); } // 1.2.0-beta.5: English for everyone once (Dutch is one click away in Settings)
  if (!savedPrefs.v3Look) { if (savedPrefs.eye === 'mint') savedPrefs.eye = 'wit'; savedPrefs.v3Look = true; store.set('mau:prefs', savedPrefs); } // V3: white eyes instead of the old default, once
  const prefs = { ...DEFAULTS, ...savedPrefs };
  // The language you chose (lang-pack.js). All code keeps asking prefs.lang, which is only ever 'nl' or 'en': a pack translates the English.
  if (!prefs.uiLang) prefs.uiLang = prefs.lang === 'nl' ? 'nl' : 'en';
  // Launch mode (secret until launch day, beta 128; mochi-plus-main.cjs → chat-ui.js __mauLaunchSet): the assistant's default
  // name is "AI" when you never chose one (Mau/Mochi/empty); a name you chose stays. Off: exactly as before.
  const defaultName = n => !String(n || '').trim() || ['Mau', 'Mochi'].includes(String(n).trim());
  function petNow() { return window.__mauLaunchMode === true && defaultName(prefs.name) ? 'AI' : prefs.name; }
  // (remembered, so the name is right from the start and does not jump when the server answers)
  if (window.__mauLaunchMode === undefined) { try { window.__mauLaunchMode = localStorage.getItem('mau:launch') === '1'; } catch {} }
  window.__mauLaunchSet = on => { const was = window.__mauLaunchMode === true; window.__mauLaunchMode = on === true; try { localStorage.setItem('mau:launch', on === true ? '1' : ''); } catch {} if (was !== (on === true)) window.__mauPack?.pet(petNow()); };
  window.__mauPack?.set(prefs.uiLang); window.__mauPack?.pet(petNow()); window.mau?.langMain?.(prefs.uiLang);
  // beta 27 had one choice for the resting island (restFace): keep it, now without the eyes next to it
  if (savedPrefs.restLeft === undefined && ['time', 'cpu', 'ram'].includes(savedPrefs.restFace)) { prefs.restEyes = false; prefs.restLeft = savedPrefs.restFace; }
  delete prefs.restFace;
  if (prefs.welcomed === false) setTimeout(() => window.mau?.welcomeOpen?.(), 2500); // done = welcome-main.cjs sets welcomed
  // Old saves only had a palette preset: start the own colours from that preset.
  if (savedPrefs.lightBusy === undefined && savedPrefs.palette && savedPrefs.palette !== 'klassiek') {
    const old = { zacht: ['#ffc27a', '#8ef0a8', '#ff8a8a'], kleurenblind: ['#ffb000', '#3d9bff', '#ff5ac8'] }[savedPrefs.palette];
    if (old) [prefs.lightBusy, prefs.lightDone, prefs.lightError] = old;
  }
  const petName = () => window.__mauLaunchMode === true && defaultName(prefs.name) ? 'AI' : String(prefs.name || '').trim() || 'Mau';
  if (!['snel', 'normaal'].includes(prefs.speed)) prefs.speed = 'normaal'; // 'rustig' no longer exists
  let drafting = false; // Mau Instellingen is trying something out (settings-bridge-ui.js): not saved, not on the real Mochi
  const save = () => { if (drafting) return; prefs.lang = prefs.uiLang === 'nl' ? 'nl' : 'en'; window.__mauPack?.set(prefs.uiLang); window.__mauPack?.pet(petNow()); window.mau?.langMain?.(prefs.uiLang); window.mau?.mochiSeePref?.(prefs.aiSees !== false); store.set('mau:prefs', prefs); apply(); };

  const EYES = { mint: '#e3ffd4', wit: '#ffffff', blauw: '#8fd3ff', roze: '#ffb3d9', paars: '#c9a7ff', geel: '#fff3a3' };
  // 'wolk' is the bright white blob (default since the new look); the others are the classic dark ghost.
  const BODIES = { wolk: ['#ffffff', '#e2ece6'], munt: ['#f4fff6', '#c9f0d6'], lucht: ['#f3f8ff', '#cfe0ff'], roos: ['#fff4f8', '#ffd3e4'], klassiek: ['#59695d', '#344239'], nacht: ['#3a3f47', '#1c1f24'], blauw: ['#4f6f9e', '#2c3f5e'],
    paars: ['#6e5a9e', '#3b2f5e'], roze: ['#a5637f', '#5e3446'], goud: ['#9e8a4f', '#5e4f2c'] };
  const PALETTES = {
    klassiek: { busy: '#ff9a1f', question: '#ff9a1f', done: '#22e05a', error: '#ff3b3b', label: 'Klassiek' },
    zacht: { busy: '#ffc27a', question: '#ffc27a', done: '#8ef0a8', error: '#ff8a8a', label: 'Zacht' },
    kleurenblind: { busy: '#ffb000', question: '#ffb000', done: '#3d9bff', error: '#ff5ac8', label: 'Kleurenblind' }
  };
  // Only Snel and Normaal: slow animations felt sluggish.
  const SPEEDS = { snel: { t: 0.5, peek: 140, home: 300, view: 1500, mon: 600 }, normaal: { t: 0.8, peek: 260, home: 400, view: 2200, mon: 800 } };

  const BLOBS = ['wolk', 'munt', 'lucht', 'roos'];
  window.__mauLook = () => ({ eye: EYES[prefs.eye], shell1: BODIES[prefs.body]?.[0], shell2: BODIES[prefs.body]?.[1], style: BLOBS.includes(prefs.body) ? 'blob' : 'ghost' });
  // The traffic-light colours are your own choice (Settings → Karakter → Stoplicht-ogen).
  window.__mauPalette = () => ({ busy: prefs.lightBusy, question: prefs.lightBusy, done: prefs.lightDone, error: prefs.lightError });
  window.__mauName = petName;

  // Faster (or calmer) opening and closing, and how quickly the island reacts to your mouse.
  const baseSetMode = setMode;
  setMode = function (next, playSound) {
    const result = baseSetMode(next, playSound);
    if (transition && !transition.scaled) { transition.duration *= SPEEDS[prefs.speed].t; transition.scaled = true; }
    return result;
  };
  function apply() {
    const s = SPEEDS[prefs.speed];
    UI.NORMAL_PEEK_DELAY = s.peek; UI.HOME_LEAVE_DELAY = s.home; UI.VIEW_LEAVE_DELAY = s.view; UI.MONITOR_LEAVE_DELAY = s.mon;
    window.mau?.islandScale?.({ compact: 0.85, normaal: 1, groot: 1.18 }[prefs.size] || 1); // main.js zooms the window
    window.mau?.islandStyle?.(prefs.islandStyle === 'floating' ? 'floating' : 'attached'); // main.js moves it off the top edge
    window.mau?.guardConfig?.({ on: prefs.guardOn, sites: prefs.guardSites, custom: prefs.guardCustom, wait: prefs.guardWait, allow: prefs.guardAllow, lang: prefs.lang }); // focus-guard-main.cjs
  }
  apply();
  // See-through (a user's idea): how much you see through the island's black, 0–60% (mascot.html drawIsland). Only the
  // island, not the Settings window (the user wanted it that way). An earlier beta stored it as islandAlpha.
  if (prefs.seeThrough === undefined || (prefs.islandAlpha != null && prefs.islandAlpha < 100 && !prefs.seeThrough)) prefs.seeThrough = prefs.islandAlpha != null ? Math.max(0, 100 - Number(prefs.islandAlpha)) : 0;
  // (while you slide the bar in Settings, the real island already shows it: the draft, pv.prefs; closed without saving: back)
  window.__mauIslandAlpha = () => 1 - Math.max(0, Math.min(60, Number((pv.prefs || prefs).seeThrough) || 0)) / 100;
  // Floating (a user: "separated from the screen, like the new iPhones"): mascot.html rounds the top corners too
  window.__mauFloating = () => (pv.prefs || prefs).islandStyle === 'floating';
  window.__mauViewPrefs = () => pv.prefs || prefs; // what the island shows right now (your draft while you are in Settings)
  // The time the way you like it (Settings → Island → Clock; a user asked for 12 hours). Automatic follows Windows' language.
  // short: without AM/PM, like the iPhone's status bar (the resting island)
  // (what Windows' language uses is asked once: building a date formatter every frame showed up as lag)
  let systemH12 = null;
  const hour12 = () => { const c = (pv.prefs || prefs).clock; if (c === '12') return true; if (c === '24') return false;
    if (systemH12 === null) { try { systemH12 = /h1[12]/.test(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle || ''); } catch { systemH12 = false; } }
    return systemH12; };
  const TIME12 = ['en-US', { hour: 'numeric', minute: '2-digit', hour12: true }], TIME24 = ['nl-NL', { hour: '2-digit', minute: '2-digit', hour12: false }];
  // the arguments for toLocaleTimeString (every clock in the island uses them)
  window.__mauTimeArgs = () => (hour12() ? TIME12 : TIME24);
  window.__mauTime = (d = new Date(), short = false) => {
    const h12 = hour12(), t = d.toLocaleTimeString(...window.__mauTimeArgs());
    return short && h12 ? t.replace(/s?[AP]M$/i, '') : t;
  };

  const tn = (nl, en) => prefs.lang === 'en' ? en : nl;
  window.__mauPrefs = () => prefs;

  // ---------- sounds: the same melodies in different sound packs ----------
  const PACKS = { klassiek: { wave: 'sine', vol: 1, mul: 1, len: 1, label: 'Klassiek' }, '8bit': { wave: 'square', vol: 0.45, mul: 1, len: 0.8, label: '8-bit' },
    zacht: { wave: 'sine', vol: 0.55, mul: 0.75, len: 1.4, label: 'Zacht' }, belletjes: { wave: 'triangle', vol: 0.9, mul: 2, len: 1.8, label: 'Belletjes' } };
  let audio = null;
  function synth(from, to, dur, vol, delay = 0) {
    const pack = PACKS[prefs.pack] || PACKS.klassiek;
    try {
      audio ||= new AudioContext();
      const t = audio.currentTime + delay, osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = pack.wave; osc.frequency.setValueAtTime(from * pack.mul, t); osc.frequency.exponentialRampToValueAtTime(to * pack.mul, t + dur * pack.len);
      gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(vol * pack.vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur * pack.len);
      osc.connect(gain).connect(audio.destination); osc.start(t); osc.stop(t + dur * pack.len + 0.05);
    } catch {}
  }
  const MELODIES = {
    done: [[660, 880, 0.12, 0.02], [880, 1320, 0.18, 0.018, 0.12]],
    question: [[520, 600, 0.09, 0.018], [600, 820, 0.14, 0.016, 0.1]],
    error: [[300, 220, 0.18, 0.022], [220, 160, 0.22, 0.02, 0.16]],
    party: [523, 659, 784, 1047].map((f, i) => [f, f * 1.01, 0.12, 0.016, i * 0.09]),
    warn: [[440, 440, 0.1, 0.02], [440, 440, 0.1, 0.02, 0.18]],
    hello: [392, 523, 659, 784].map((f, i) => [f, f * 1.02, 0.1, 0.014, i * 0.07]),
    pop: [[700, 1100, 0.06, 0.012]],
    badge: [784, 988, 1175, 1568].map((f, i) => [f, f * 1.01, 0.1, 0.014, i * 0.06]),
    yum: [[500, 760, 0.08, 0.016], [760, 620, 0.08, 0.014, 0.09]],
    // Mochi's chat: a soft whoosh when you send, two bright notes for an answer, a little fanfare for a fix
    send: [[480, 960, 0.07, 0.011]],
    reply: [[880, 1175, 0.08, 0.012], [1175, 1568, 0.12, 0.01, 0.08]],
    fix: [523, 659, 784, 1047, 1319].map((f, i) => [f, f * 1.01, 0.13, 0.015, i * 0.075])
  };
  function chime(kind) {
    if (!soundEnabled || !prefs.chimes) return;
    for (const note of MELODIES[kind] || []) synth(...note);
  }

  // ---------- outfits: unlocked by finishing tasks ----------
  const OUTFITS = [{ at: 5, id: 'hat', name: 'feesthoedje' }, { at: 15, id: 'shades', name: 'zonnebril' }, { at: 30, id: 'crown', name: 'kroon' }];
  let doneCount = store.get('mau:done-count', 0);
  // the Style pack (mau.invalid) opens them all at once
  const unlocked = id => doneCount >= (OUTFITS.find(o => o.id === id)?.at ?? Infinity) || (!!OUTFITS.find(o => o.id === id) && !window.__mauLicense?.().locked.includes('outfits'));
  // Holidays: Mau dresses up by himself (Settings → Seizoensoutfits).
  function season() {
    if (!prefs.seasonal) return null;
    const d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    if (m === 12 && day <= 26) return 'santa';
    if ((m === 12 && day === 31) || (m === 1 && day === 1)) return 'hat';
    if (m === 10 && day >= 24) return 'witch';
    if (m === 4 && (day === 26 || day === 27)) return 'oranje';
    return null;
  }
  const outfit = () => prefs.outfit === 'geen' ? null
    : prefs.outfit !== 'auto' && unlocked(prefs.outfit) ? prefs.outfit
    : season() || [...OUTFITS].reverse().find(o => unlocked(o.id))?.id || null;
  window.__mauOutfitOn = () => { const o = outfit(); return Boolean(o && o !== 'shades'); }; // something on his head (the antenna grows above it)
  window.__mauOutfits = { count: () => doneCount, next: () => OUTFITS.find(o => doneCount < o.at) || null };
  function countDone(status) {
    doneCount++; store.set('mau:done-count', doneCount);
    window.__mauMonitor?.refresh?.(); // the Claude screen shows the new task count right away
    feed(25);
    const fresh = OUTFITS.find(o => o.at === doneCount);
    if (fresh) { window.__mauNotice?.('outfit', { title: tn('Mau heeft iets nieuws!', 'Mau has something new!'), body: tn(`${doneCount} taken klaar: je hebt een ${fresh.name} verdiend.`, `${doneCount} tasks done: you earned a ${{ hat: 'party hat', shades: 'pair of sunglasses', crown: 'crown' }[fresh.id]}.`) }); confetti(); feel('heart', 2000); }
    const hour = new Date().getHours();
    earn('first'); if (doneCount >= 10) earn('ten'); if (doneCount >= 50) earn('fifty');
    if (hour < 5) earn('owl'); if (hour >= 5 && hour < 7) earn('bird');
    if ((status?.elapsed || 0) >= 900) earn('marathon');
    if (unlocked('crown')) earn('fashion');
  }

  // ---------- achievements ----------
  const BADGES = [
    { id: 'first', icon: '🌱', name: 'Eerste taak', how: 'Claude Code maakt een taak af' },
    { id: 'ten', icon: '🔟', name: 'Tien taken', how: '10 taken klaar' },
    { id: 'fifty', icon: '🏅', name: 'Vijftig taken', how: '50 taken klaar' },
    { id: 'helper', icon: '💬', name: 'Behulpzaam', how: '10 keer antwoorden vanuit de island' },
    { id: 'owl', icon: '🦉', name: 'Nachtuil', how: 'Een taak klaar na middernacht' },
    { id: 'bird', icon: '🐦', name: 'Vroege vogel', how: 'Een taak klaar voor 7 uur' },
    { id: 'marathon', icon: '🏃', name: 'Lange adem', how: 'Een taak van meer dan 15 minuten' },
    { id: 'focus', icon: '🎯', name: 'Focusmeester', how: '5 focusblokken afgemaakt' },
    { id: 'dj', icon: '🎧', name: 'DJ', how: '10 keer Spotify bediend vanuit de island' },
    { id: 'tray', icon: '📥', name: 'Verzamelaar', how: '5 bestanden in de lade' },
    { id: 'mirror', icon: '🪞', name: 'Lekker bezig', how: 'De spiegel gebruikt' },
    { id: 'fashion', icon: '👑', name: 'Mode-icoon', how: 'Alle outfits verdiend' }
  ];
  const badges = new Set(store.get('mau:badges', []));
  const counters = store.get('mau:counters', {});
  function earn(id) {
    if (badges.has(id)) return;
    const b = BADGES.find(x => x.id === id); if (!b) return;
    badges.add(id); store.set('mau:badges', [...badges]);
    window.__mauNotice?.('badge', { title: tn(`Prestatie: ${b.name}`, `Badge: ${window.__mauTr?.(b.name) ?? b.name}`), body: tn(b.how, window.__mauTr?.(b.how) ?? b.how) }); confetti(50); jump(); feel('heart', 1500);
  }
  function bump(name, goal, id) { counters[name] = (counters[name] || 0) + 1; store.set('mau:counters', counters); if (counters[name] >= goal) earn(id); }
  window.addEventListener('mau:badge', e => {
    const what = String(e.detail || '');
    if (what === 'dj') bump('dj', 10, 'dj');
    else if (what === 'mirror') earn('mirror');
    else if (what.startsWith('tray:') && Number(what.slice(5)) >= 5) earn('tray');
  });

  // ---------- hunger: finishing tasks feeds Mau (like a Tamagotchi) ----------
  let food = store.get('mau:food', { value: 80, at: Date.now() });
  const hunger = () => {
    // Loses 1 point every 10 minutes while the app runs (time while closed does not count).
    const lost = Math.floor((Date.now() - food.at) / 600000);
    if (lost > 0) { food = { value: Math.max(0, food.value - lost), at: food.at + lost * 600000 }; store.set('mau:food', food); }
    return food.value;
  };
  function feed(points) {
    if (!prefs.hunger) return;
    hunger(); food = { value: Math.min(100, food.value + points), at: food.at }; store.set('mau:food', food); chime('yum');
  }
  const hungry = () => prefs.hunger && hunger() < 30;
  window.__mauHunger = () => (prefs.hunger ? hunger() : null);
  window.__mauHomeTitle = () => ''; // no hungry message on Home (it made Mochi look sad all day)
  if (Date.now() - food.at > 600000) { food.at = Date.now(); store.set('mau:food', food); } // time while closed doesn't count

  // ---------- focus timer (hours, minutes and seconds are chosen on the Focus page, focus-ui.js) ----------
  if (!prefs.focusSec) prefs.focusSec = (prefs.focusMin || 25) * 60;
  let focusEnd = store.get('mau:focus-end', 0), focusLength = store.get('mau:focus-length', prefs.focusSec * 1000);
  const clock = ms => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`; };
  let focusPaused = store.get('mau:focus-paused', 0); // the time that was left when you pressed Pause
  const focus = {
    active: () => focusPaused > 0 || focusEnd > Date.now(),
    paused: () => focusPaused > 0,
    left: () => focusPaused > 0 ? focusPaused : Math.max(0, focusEnd - Date.now()),
    pause() { if (focusPaused || !focus.active()) return; focusPaused = focus.left(); focusEnd = 0; store.set('mau:focus-end', 0); store.set('mau:focus-paused', focusPaused); },
    resume() { if (!focusPaused) return; focusEnd = Date.now() + focusPaused; focusPaused = 0; store.set('mau:focus-end', focusEnd); store.set('mau:focus-paused', 0); },
    length: () => focusLength,
    chosen: () => prefs.focusSec,
    minutes: () => Math.round(prefs.focusSec / 60),
    label: () => clock(focus.left()),
    choose(sec) { prefs.focusSec = Math.max(5, Math.min(24 * 3600 - 1, Math.round(sec))); save(); },
    start(sec = prefs.focusSec) {
      focusLength = sec * 1000; focusEnd = Date.now() + focusLength; focusPaused = 0; store.set('mau:focus-paused', 0);
      store.set('mau:focus-end', focusEnd); store.set('mau:focus-length', focusLength);
      chime('pop'); feel('heart', 1200); wake(); window.__mauSettleSize?.();
    },
    add(sec) { if (!focus.active()) return; if (focusPaused) { focusPaused += sec * 1000; store.set('mau:focus-paused', focusPaused); } else { focusEnd += sec * 1000; store.set('mau:focus-end', focusEnd); } focusLength += sec * 1000; store.set('mau:focus-length', focusLength); },
    stop() { focusEnd = 0; focusPaused = 0; wasFocus = false; store.set('mau:focus-end', 0); store.set('mau:focus-paused', 0); chime('error'); window.__mauSettleSize?.(); }, // (you stopped it yourself: no "Focus done!")
    toggle() { focus.active() ? focus.stop() : focus.start(); }
  };
  window.__mauFocus = focus;
  canvas.addEventListener('click', event => {
    if (inside(event.clientX, event.clientY, hit.focusApp)) { event.preventDefault(); event.stopImmediatePropagation(); setView('focus'); }
  }, true);

  // ---------- confetti (own click-through canvas over the window) ----------
  const layer = document.createElement('canvas');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:80';
  document.body.appendChild(layer);
  const lctx = layer.getContext('2d');
  let bits = [], running = false;
  function confetti(amount = 90) {
    if (!prefs.confetti || window.__mauLux?.()) return; // (Lux, launch mode only: done is a hop and blue light, then quiet)
    const cx = islandBounds.x + islandBounds.width / 2, colours = ['#22e05a', '#ff9a1f', '#ffd166', '#4cc9f0', '#f72585', EYES[prefs.eye]];
    for (let i = 0; i < amount; i++) {
      bits.push({ x: cx + (Math.random() - 0.5) * Math.max(80, islandBounds.width * 0.6), y: islandBounds.height * 0.6, vx: (Math.random() - 0.5) * 5,
        vy: -Math.random() * 3 - 1, size: 3 + Math.random() * 4, spin: Math.random() * 6, colour: colours[i % colours.length], life: 1 });
    }
    if (!running) { running = true; requestAnimationFrame(drawConfetti); }
  }
  function drawConfetti() {
    layer.width = innerWidth; layer.height = innerHeight;
    bits = bits.filter(b => b.life > 0 && b.y < innerHeight + 10);
    for (const b of bits) {
      b.vy += 0.12; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.spin += 0.2; b.life -= 0.008;
      lctx.save(); lctx.globalAlpha = Math.min(1, b.life * 2); lctx.translate(b.x, b.y); lctx.rotate(b.spin);
      lctx.fillStyle = b.colour; lctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2); lctx.restore();
    }
    if (bits.length) requestAnimationFrame(drawConfetti); else running = false;
  }

  // ---------- feelings: short-lived expressions on top of the status ----------
  let feeling = null, feelingUntil = 0, bounceAt = -1e9;
  // The settings app's own Mochi: his own feelings, hops, waves and the look you are trying out.
  const pv = { prefs: null, feeling: null, feelingUntil: 0, bounceAt: -1e9, danceUntil: 0, waveUntil: 0, nextBlink: 0 };
  function feel(mood, ms) { if (drafting) { pv.feeling = mood; pv.feelingUntil = now() + ms; return; } feeling = mood; feelingUntil = now() + ms; }
  function jump() { if (drafting) { pv.bounceAt = now(); return; } bounceAt = now(); }
  window.__mauFeel = feel;
  window.__mauCelebrate = (kind = 'done', bits = 40) => { chime(kind); jump(); confetti(bits); }; // Mochi's chat: a fix landed
  window.__mauChime = kind => chime(kind);
  window.__mauCheer = () => { jump(); feel('happy', 800); chime('pop'); };

  // ---------- sleeping ----------
  let lastWake = Date.now();
  function wake() { lastWake = Date.now(); }
  canvas.addEventListener('click', wake, true);
  const asleep = () => sleepEnabled && !window.__mauStatus?.() && !focus.active() && !spotifyState.is_playing
    && !(pointer.known && inside(pointer.x, pointer.y, islandBounds)) && Date.now() - lastWake > prefs.sleepMin * 60000;

  // ---------- hello and goodbye: calm and smooth ----------
  // Startup: the island opens, he waves and says "Hoi! Ik ben …", winks, and goes small again.
  // Goodbye: "Doei! Tot zo", he waves, closes his eyes, and the island shrinks away.
  let showAt = null;
  const showColours = () => [prefs.lightError, prefs.lightBusy, prefs.lightDone];
  const baseEyes = window.__mauEyes;
  // In the Settings locker Mau shows his own look, not Claude's traffic light.
  const inLocker = () => window.__mauLockerDraw === true;
  let lightsDemoAt = -1e9; // Settings example: the traffic-light eyes test themselves once
  let lightPreview = null; // { color, until }: a just-picked traffic-light colour, shown on the eyes
  // Like a jelly blob (inspired by the iPhone's Dynamic Island springs and cartoon squash & stretch):
  // hello: the island plops open and wobbles, he lands squashed, stretches up and says a cute "hi!".
  // bye: "bye-bye!", he waves, squashes down and zips into a dot with a "bloop", the island squeezes shut.
  const HELLO = { land: 380, hi: 700, tilt: 1300, wink: 2000, end: 2700 };
  const BYE = { squash: 650, off: 880, end: 1400 };
  // A spring: overshoots and wobbles out (amp × fading sine). Used for the jelly island and squash & stretch.
  const spring = (ms, amp, hz = 3, damp = 6) => ms < 0 ? 0 : amp * Math.exp(-damp * ms / 1000) * Math.sin(2 * Math.PI * hz * ms / 1000);

  // ---- Mochi's voice: soft, round chirps (like a Tamagotchi or Kirby), no words ----
  const soundVolume = () => { const v = window.__mauVolume?.() ?? 1; return soundEnabled && v > 0 ? v : 0; };
  const ac = () => { audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume(); return audio; };
  // One chirp: a sine that slides in pitch, a soft octave on top, and an optional little trill at the end.
  function chirp(at, from, to, dur, trill = 0, gain = 0.055) {
    const V = soundVolume(); if (!V) return;
    try {
      const c = ac(), t = c.currentTime + at, out = c.createGain();
      out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(gain * V, t + 0.015);
      out.gain.setValueAtTime(gain * V, t + dur * 0.6); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      out.connect(c.destination);
      const tones = [['sine', 1, 1], ['triangle', 2, 0.18]].map(([type, mul, level]) => {
        const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = level;
        o.frequency.setValueAtTime(from * mul, t); o.frequency.exponentialRampToValueAtTime(to * mul, t + dur * 0.7);
        o.connect(g).connect(out); return o;
      });
      if (trill) { const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = 16; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(trill, t + dur);
        lfo.connect(depth); tones.forEach(o => depth.connect(o.frequency)); lfo.start(t); lfo.stop(t + dur + 0.05); }
      tones.forEach(o => { o.start(t); o.stop(t + dur + 0.05); });
    } catch {}
  }  // Bloop / plop: a round, wet blob sound.
  function blobTone(at, from, to, dur, gain = 0.05) {
    const V = soundVolume(); if (!V) return;
    try {
      const c = ac(), t = c.currentTime + Math.max(0, at), o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain * V, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.03);
    } catch {}
  }
  const sayHi = () => { chirp(0, 760, 1180, 0.09); chirp(0.085, 1180, 1580, 0.2, 28); };                    // "hi~" (up, happy)
  const sayByeBye = () => { chirp(0, 1180, 940, 0.11); chirp(0.17, 1080, 640, 0.26, 24); };                 // "bye-bye~" (down, a bit sad)
  window.__mauVoice = { hi: sayHi, bye: sayByeBye }; // handy for testing

  // The island itself wobbles like jelly: each "kick" starts a spring.
  const kicks = [];
  const kick = (amp, hz = 2.6, damp = 5.5) => { kicks.push({ at: now(), amp, hz, damp }); if (kicks.length > 6) kicks.shift(); };
  window.__mauKick = kick; // a little jelly wobble of the island (used by swipe)
  const baseDrawIsland = drawIsland;
  // During hello and bye he stands in the middle of the island (a bit bigger): he is the show.
  const baseDrawGhost = drawGhost;
  drawGhost = function (x, y, size, ...rest) {
    if ((showAt != null || byeAt != null) && mode === 'compact' && y < 40 && !inLocker()) { x = islandBounds.x + islandBounds.width / 2; size *= 1.2; }
    return baseDrawGhost(x, y, size, ...rest);
  };
  drawIsland = function () {
    const out = window.__mauOutro?.() || 0;
    if (out > 0) { // goodbye: narrower and lower, faster at the end (it slips into the edge)
      const e = out * out, w = visual.width, h = visual.height, r = visual.radius;
      visual.width = w + (18 - w) * e; visual.height = h * (1 - e); visual.radius = Math.min(r, visual.height / 2);
      try { if (visual.height > 1) baseDrawIsland(); } finally { visual.width = w; visual.height = h; visual.radius = r; }
      return;
    }
    const t = now(); let j = 0;
    for (const k of kicks) j += spring(t - k.at, k.amp, k.hz, k.damp);
    if (Math.abs(j) < 0.002) return baseDrawIsland();
    const w = visual.width, h = visual.height;
    visual.width = w * (1 + j); visual.height = h * (1 - j * 1.4); // wider = flatter, thinner = taller
    try { return baseDrawIsland(); } finally { visual.width = w; visual.height = h; }
  };
  let byeAt = null;
  window.__mauEyes = () => {
    if (lightPreview && now() < lightPreview.until) return { color: lightPreview.color };
    const demo = now() - lightsDemoAt; if (demo >= 0 && demo < 1500) return { color: showColours()[Math.min(2, Math.floor(demo / 500))] };
    if (inLocker()) return null;
    return baseEyes?.() || null;
  };
  let waveUntil = 0, popAt = -1e9;
  const waving = () => now() < waveUntil;
  // No text during hello and bye: the animation says it all. (A space keeps the island open without showing anything.)
  window.__mauCompactMessage = () => byeAt != null ? (now() - byeAt < BYE.off ? ' ' : '') : showAt != null && now() - showAt < HELLO.end ? ' ' : '';

  let showId = 0;
  const step = (id, ms, fn) => setTimeout(() => { if (id === showId) fn(); }, ms); // a newer show cancels the old steps
  function startHello() {
    const id = ++showId;
    showAt = now(); popAt = now() + 180; setMode('compact', false);
    kick(0.12); blobTone(0, 180, 620, 0.16, 0.06);                                   // the island plops open: "bloop"
    step(id, HELLO.land, () => blobTone(0, 520, 240, 0.08, 0.05));                    // he lands: "plop"
    step(id, HELLO.hi, () => { sayHi(); feel('happy', 1100); waveUntil = now() + 1100; }); // stretches up and says "hi!"
    step(id, HELLO.tilt, () => feel('happy', 600));
    step(id, HELLO.wink, () => { feel('wink', 450); blobTone(0, 900, 1300, 0.05, 0.025); });
    // Back to small with a little wobble, unless you already opened the island yourself.
    step(id, HELLO.end, () => { showAt = null; if (mode === 'compact' && !(pointer.known && inside(pointer.x, pointer.y, islandBounds))) { setMode('rest', false); kick(0.07, 3); } });
  }
  let helloQueued = true;
  const startShow = setInterval(() => {
    if (!introFinished) return;
    clearInterval(startShow);
    helloQueued = false;
    if (updatedTo) startUpdated(); else if (prefs.startup) startHello(); // just updated: "Updated" instead of hello
  }, 100);
  // While Mochi says hi (or bye) he stands big in the middle of the island: other messages wait (extras-ui.js).
  window.__mauHelloBusy = () => (helloQueued && prefs.startup) || showAt != null || byeAt != null;
  window.__mauHello = startHello; // also used by the Settings example
  // Goodbye, calm and quick: "bye-bye", the island goes small, Mochi closes his eyes and the island shrinks back into the
  // top edge, then the app is gone (main.js quits after OUT.end). No moment where the island hangs around empty.
  const OUT = { eyes: 260, shrink: 300, end: 950 };
  let outAt = null;
  const baseIslandEyes = drawIslandEyes;
  drawIslandEyes = function (cx, cy, size = 1) {
    if (outAt == null) return baseIslandEyes(cx, cy, size);
    const k = Math.max(0, Math.min(1, (now() - outAt) / OUT.eyes)); if (k >= 1) return;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, Math.max(0.06, 1 - k * k)); ctx.translate(-cx, -cy); baseIslandEyes(cx, cy, size); ctx.restore();
  };
  window.__mauIslandEyes = drawIslandEyes;
  window.__mauOutro = () => outAt == null ? 0 : Math.max(0, Math.min(1, (now() - outAt - OUT.eyes * 0.7) / OUT.shrink));
  window.__mauBye = () => {
    ++showId; byeAt = null; showAt = null; sayByeBye();
    const wasOpen = mode !== 'rest'; if (wasOpen) setMode('rest', false);
    outAt = now() + (wasOpen ? 320 : 120);
    setTimeout(() => blobTone(0, 520, 160, 0.18, 0.05), (wasOpen ? 320 : 120) + OUT.eyes); // a soft "bloop" as it closes
  };
  window.__mauByeReset = () => { outAt = null; };
  // while the eyes close, everything else in the small island (cover, bars, time) fades with them; after that only the shape is left
  const baseSmall = drawSmall;
  drawSmall = function (...args) {
    if (outAt == null) return baseSmall.apply(this, args);
    const k = Math.max(0, Math.min(1, (now() - outAt) / OUT.eyes)); if (k >= 1) return;
    ctx.save(); ctx.globalAlpha *= 1 - k; try { return baseSmall.apply(this, args); } finally { ctx.restore(); }
  };
  // ---------- updating (auto-update.cjs): "Installing update…" with a spinning ring, then the island folds away like at
  // goodbye; after the restart the new version says "Updated" with a little party instead of the usual hello ----------
  let updating = false, updatedTo = null, updatedUntil = 0;
  window.__mauUpdateOut = () => {
    ++showId; byeAt = null; showAt = null; updating = true;
    window.__mauFlashClear?.(); // "An update is ready" may still be showing: "Installing update…" takes its place
    if (mode !== 'compact') setMode('compact', false);
    blobTone(0, 300, 640, 0.18, 0.04);
    setTimeout(() => { outAt = now(); setTimeout(() => blobTone(0, 520, 160, 0.18, 0.05), OUT.eyes); }, 1300); // main.js hides everything at 2.3 s
  };
  window.mau?.onGoodbye?.(info => (info && info.update ? window.__mauUpdateOut() : window.__mauBye()));
  const nl = () => prefs.lang === 'nl';
  const beforeUpdateMessage = window.__mauCompactMessage;
  window.__mauCompactMessage = () =>
    updating && outAt == null ? '      ' + (nl() ? 'Update installeren…' : 'Installing update…')
    : now() < updatedUntil ? '✓  ' + (nl() ? 'Bijgewerkt naar ' : 'Updated to ') + String(updatedTo || '').replace(/-beta\.(\d+)$/, ' beta $1') // 1.2.0 beta 14
    : beforeUpdateMessage?.() || '';
  const beforeUpdateSmall = drawSmall;
  drawSmall = function (...args) {
    const result = beforeUpdateSmall.apply(this, args);
    if (updating && outAt == null && mode === 'compact') { // the spinning ring in front of "Installing update…"
      const cx = islandBounds.x + 26, cy = islandBounds.y + islandBounds.height / 2, a = now() / 150;
      ctx.save(); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#30d158'; ctx.beginPath(); ctx.arc(cx, cy, 7, a, a + Math.PI * 0.75); ctx.stroke();
      ctx.restore();
    }
    return result;
  };
  // the first start of a new version: remember it, and say "Updated" instead of hello (startShow above)
  window.mau?.updateState?.().then(st => {
    const v = st && st.current; if (!v) return;
    let last = null; try { last = localStorage.getItem('mau:lastVersion'); localStorage.setItem('mau:lastVersion', v); } catch {}
    if (last && last !== v) updatedTo = v;
  }).catch(() => {});
  // videos and tests: show "Updated" for a version, and get the island back after "Installing update…"
  window.__mauUpdatedShow = v => { updatedTo = v; startUpdated(); };
  const beforeByeReset = window.__mauByeReset;
  window.__mauByeReset = () => { updating = false; beforeByeReset?.(); };
  function startUpdated() {
    ++showId; updatedUntil = now() + 3200;
    setMode('compact', false); kick(0.12); chime('done'); jump(); feel('happy', 3000);
    if (prefs.confetti) confetti(60);
    setTimeout(() => { updatedUntil = 0; window.__mauSettleSize?.(); }, 3300);
  }

  // ---------- poking: click Mau a few times and he gets angry, click a lot and he gets dizzy ----------
  let pokes = [], dizzyUntil = 0, pokeMessage = '', pokeMessageUntil = 0;
  canvas.addEventListener('click', event => {
    if (!(window.__mauOnMochi?.(event) ?? inside(event.clientX, event.clientY, hit.ghost))) return;
    const t = now(); pokes = pokes.filter(p => t - p < 1600); pokes.push(t);
    jump(); chime('pop');
    if (pokes.length >= 6) {
      dizzyUntil = t + 2600; pokes = []; feel('dizzy', 2600); chime('error');
      pokeMessage = 'Au! Te veel tikken… even bijkomen 😵'; pokeMessageUntil = t + 2600;
      if (mode === 'rest') setMode('compact', false);
    } else if (pokes.length >= 3) { angry = 1; feel('surprised', 900); }
    else feel('surprised', 400);
  });
  setInterval(() => {
    angry = Math.max(0, angry - 0.12);                             // red anger fades away
    dizzy = now() < dizzyUntil ? 1 : Math.max(0, dizzy - 0.15);   // wobbling (drawGhost rotates with it)
  }, 100);
  const startMessage = window.__mauCompactMessage;
  window.__mauCompactMessage = () => (now() < pokeMessageUntil ? pokeMessage : '') || startMessage?.() || '';

  // ---------- watch Claude Code ----------
  let lastState = null, lastDetail = '', wasFocus = focus.active();
  setInterval(() => {
    const status = window.__mauStatus?.(), state = status?.state || null;
    if (pointer.known && inside(pointer.x, pointer.y, islandBounds)) wake();
    if (state !== lastState) {
      if (state) wake();
      if (state === 'done') { jump(); countDone(status); if ((status.elapsed || 0) >= 300) confetti(); }
      lastState = state;
    }
    // You answered or allowed something from the island: a little heart.
    const detail = status?.detail || '';
    if (detail !== lastDetail && /Toegestaan|antwoord is verstuurd/.test(detail)) { feel('heart', 1400); chime('pop'); bump('helper', 10, 'helper'); }
    lastDetail = detail;
    if (wasFocus && !focus.active()) {
      window.__mauNotice?.('focusDone', { title: tn('Focus klaar!', 'Focus done!'), body: tn(`${clock(focusLength)} gefocust. Neem even pauze.`, `${clock(focusLength)} focused. Take a break.`), right: clock(focusLength) }); confetti(); jump(); feel('happy', 2000);
      bump('focus', 5, 'focus'); feed(10);
      window.__mauSettleSize?.();
    }
    wasFocus = focus.active();
    warnLimit();
  }, 300);

  function warnLimit() {
    const usage = window.__mauMonitor?.state()?.providers?.find(p => p.provider === 'claudecode')?.usage?.fiveHour;
    if (!usage || !prefs.warnAt) return;
    const level = usage.used >= 95 ? 95 : usage.used >= prefs.warnAt ? prefs.warnAt : 0;
    const key = `${usage.resetsAt || 'x'}:${level}`;
    if (!level || store.get('mau:limit-warned', '') === key) return;
    store.set('mau:limit-warned', key);
    const at = usage.resetsAt ? new Date(usage.resetsAt * 1000).toLocaleTimeString(...window.__mauTimeArgs()) : '';
    window.__mauNotice?.('limit', { title: tn(`Je hebt ${usage.used}% van je Claude-limiet gebruikt`, `You have used ${usage.used}% of your Claude limit`), body: at ? tn(`Om ${at} is hij weer vol.`, `It is full again at ${at}.`) : tn('Doe het even rustig aan.', 'Take it easy for a while.') });
    feel('surprised', 1500);
  }

  // ---------- random life: blinking and the odd wink ----------
  let nextBlink = now() + 2500;
  function idleLife(t, mood) {
    if (!prefs.blink || mood) return mood;
    if (t > nextBlink) {
      if (t > nextBlink + 140) nextBlink = t + 2500 + Math.random() * 3500;
      else return Math.random() < 0.004 ? 'wink' : 'blink';
    }
    return null;
  }

  let danceDemoUntil = 0;
  // ---------- what drawGhost asks for ----------
  const MOODS = { running: 'focus', sending: 'focus', question: 'curious', done: 'happy' }; // never a lasting sad face: an error shows in the eyes' colour
  function fx() {
    const t = now(), status = window.__mauStatus?.();
    let dy = 0, tilt = 0, scale = 1;
    let mood = prefs.faces && !inLocker() ? (status?.permission ? 'surprised' : MOODS[status?.state] || null) : null;
    if (feeling && t < feelingUntil) mood = feeling;
    const hop = (t - bounceAt) / 700;
    if (hop >= 0 && hop < 1) { dy -= Math.abs(Math.sin(hop * Math.PI)) * 11 * (1 - hop * 0.5); scale = 1 + Math.sin(hop * Math.PI) * 0.06; }
    else if ((prefs.dance && spotifyState.is_playing && window.__mauHearing || now() < danceDemoUntil) && !mood) { // dance to the music: every song gets its own move
      const id = spotifyState.track?.id || spotifyState.track?.name || '';
      const move = [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 4;
      if (move === 0) { dy -= Math.abs(Math.sin(t / 250)) * 3; tilt = Math.sin(t / 500) * 0.07; } // bob
      if (move === 1) { tilt = Math.sin(t / 380) * 0.16; dy -= Math.abs(Math.sin(t / 380)) * 1.5; } // sway
      if (move === 2) { dy -= Math.abs(Math.sin(t / 180)) * 4; scale = 1 + Math.abs(Math.sin(t / 180)) * 0.04; } // jump
      if (move === 3) { tilt = Math.sin(t / 120) * 0.08; dy -= Math.abs(Math.sin(t / 240)) * 2; } // wiggle
    }
    if (mood === 'sad') dy += 2;
    if (!mood && asleep()) { mood = 'sleep'; dy += Math.sin(t / 900) * 1.5; }
    mood = idleLife(t, mood);
    // Hello: pop in with a little overshoot. Goodbye: shrink away after waving.
    const pop = (t - popAt) / 420;
    if (pop >= 0 && pop < 1) scale *= 1 + 2.70158 * Math.pow(pop - 1, 3) + 1.70158 * Math.pow(pop - 1, 2); // ease-out-back: 0 → overshoot → 1
    let sx = 1, sy = 1; // squash & stretch
    if (showAt != null) {
      const k = t - showAt;
      if (k < 180) scale = 0;                                                       // not there yet: the island opens first
      const land = spring(k - HELLO.land, 0.3, 3.2, 7);                             // lands: squashed flat, then wobbles
      const hi = spring(k - HELLO.hi, -0.22, 3, 6);                                 // "hi!": stretches up tall
      sx += land + hi; sy -= land + hi;
      const hop = (k - HELLO.hi) / 450; if (hop > 0 && hop < 1) dy -= Math.sin(hop * Math.PI) * 7;
      const hehe = (k - HELLO.tilt) / 600; if (hehe > 0 && hehe < 1) tilt += Math.sin(hehe * Math.PI * 2) * 0.22 * (1 - hehe); // cute head tilt left-right
    }
    if (byeAt != null) {
      const k = t - byeAt, pre = (k - (BYE.squash - 250)) / 250, zip = (k - BYE.squash) / 230;
      if (pre > 0 && pre < 1) { sx *= 1 + 0.25 * pre; sy *= 1 - 0.25 * pre; dy += 3 * pre; } // ducks down (getting ready)
      if (zip > 0) { const z = Math.min(1, zip); scale *= Math.max(0, 1 - z * z); sx *= 1 - 0.35 * z; sy *= 1 + 0.5 * z; dy -= 4 * z; } // zips away
    }
    // Leaning into the walk while carrying the basket.
    const b = window.__mauBasket?.(); if (b?.show) tilt += Math.max(-0.25, Math.min(0.25, b.vx * 0.03));
    return { dy, tilt, scale, sx, sy, mood };
  }
  window.__mauGhostFx = fx;
  window.__mauGhostDecor = c => {
    // A little heart floats up when he says hi.
    const hk = showAt != null ? (now() - showAt - HELLO.hi - 120) / 900 : -1;
    if (hk > 0 && hk < 1) {
      c.save(); c.globalAlpha = hk < 0.7 ? 1 : 1 - (hk - 0.7) / 0.3; c.translate(20 + Math.sin(hk * 6) * 3, -34 - hk * 22); c.scale(1 + hk * 0.6, 1 + hk * 0.6);
      c.fillStyle = '#ff7eb6'; c.beginPath(); c.moveTo(0, 4); c.bezierCurveTo(-9, -3, -5, -11, 0, -6); c.bezierCurveTo(5, -11, 9, -3, 0, 4); c.fill(); c.restore();
    }
    const wear = outfit();
    c.save();
    if (wear === 'hat') {
      c.beginPath(); c.moveTo(-15, -27); c.lineTo(15, -27); c.lineTo(3, -62); c.closePath();
      c.fillStyle = '#f72585'; c.fill();
      c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.beginPath(); c.moveTo(-9, -38); c.lineTo(10, -40); c.moveTo(-3, -50); c.lineTo(7, -51); c.stroke();
      c.beginPath(); c.arc(3, -63, 5, 0, Math.PI * 2); c.fillStyle = '#ffd166'; c.fill();
    }
    if (wear === 'shades') { // pushed up on the forehead, so the traffic-light eyes stay visible
      c.fillStyle = '#111'; c.strokeStyle = '#555'; c.lineWidth = 2;
      for (const side of [-1, 1]) { c.beginPath(); c.roundRect(side * 15 - 9, -24, 18, 11, 4); c.fill(); c.stroke(); }
      c.beginPath(); c.moveTo(-6, -19); c.lineTo(6, -19); c.stroke();
    }
    if (wear === 'crown' || wear === 'oranje') { // oranje: King's Day
      const gold = wear === 'oranje' ? '#ff7a00' : '#ffc93c';
      c.beginPath(); c.moveTo(-20, -24); c.lineTo(-20, -44); c.lineTo(-10, -34); c.lineTo(0, -48); c.lineTo(10, -34); c.lineTo(20, -44); c.lineTo(20, -24); c.closePath();
      c.fillStyle = gold; c.shadowColor = gold; c.shadowBlur = 10; c.fill();
      c.shadowBlur = 0; c.fillStyle = wear === 'oranje' ? '#ffffff' : '#f72585'; c.beginPath(); c.arc(0, -32, 3.5, 0, Math.PI * 2); c.fill();
    }
    if (wear === 'santa') {
      c.beginPath(); c.moveTo(-24, -24); c.quadraticCurveTo(-6, -66, 26, -50); c.lineTo(20, -24); c.closePath();
      c.fillStyle = '#e63946'; c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-26, -30, 50, 9, 4.5); c.fill();
      c.beginPath(); c.arc(27, -50, 6, 0, Math.PI * 2); c.fill();
    }
    if (wear === 'witch') {
      c.fillStyle = '#2b1d3a'; c.beginPath(); c.ellipse(0, -26, 34, 6, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(-16, -27); c.lineTo(16, -27); c.lineTo(10, -54); c.lineTo(20, -66); c.lineTo(2, -56); c.closePath(); c.fill();
      c.fillStyle = '#ff9a1f'; c.fillRect(-15, -33, 30, 5);
    }
    if (fx().mood === 'sleep') {
      c.fillStyle = '#c6e994'; c.font = '700 16px Arial';
      const t = now() / 1000;
      ['z', 'Z', 'Z'].forEach((letter, i) => { const k = (t * 0.5 + i / 3) % 1; c.globalAlpha = 1 - k; c.fillText(letter, 30 + k * 18, -20 - k * 34); });
    }
    if (focus.active() && mode !== 'expanded' && !previewing) { // focus progress around the small ghost
      const part = 1 - focus.left() / focusLength;
      c.globalAlpha = 1; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, 50, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.12)'; c.stroke();
      c.beginPath(); c.arc(0, 0, 50, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); c.strokeStyle = '#ffc93c'; c.stroke();
    }
    const hand = (x, y, angle = 0) => { // a small round mitten in the body colour
      const look = window.__mauLook?.() || {};
      c.save(); c.translate(x, y); c.rotate(angle); c.globalAlpha = 1;
      c.beginPath(); c.ellipse(0, 0, 8, 10, 0, 0, Math.PI * 2); c.fillStyle = look.shell1 || '#59695d'; c.fill();
      c.beginPath(); c.ellipse(-6, 3, 3.5, 4.5, -0.6, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, 0, 8, 10, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
    };
    // Waving hello / goodbye
    if (waving()) hand(50, -14, Math.sin(now() / 85) * 0.55);
    // Holding a basket under a file you are dragging
    const b = window.__mauBasket?.();
    if (b?.show) {
      c.save(); c.translate(0, 48); c.rotate(b.wobble * 0.3); c.globalAlpha = 1;
      c.beginPath(); c.moveTo(-36, -8); c.lineTo(36, -8); c.lineTo(26, 24); c.lineTo(-26, 24); c.closePath();
      const wood = c.createLinearGradient(0, -8, 0, 24); wood.addColorStop(0, '#c98d4a'); wood.addColorStop(1, '#8a5a2b'); c.fillStyle = wood; c.fill();
      c.strokeStyle = 'rgba(70,40,15,.55)'; c.lineWidth = 2;
      for (const y of [2, 12]) { c.beginPath(); c.moveTo(-33 + (y + 8) * 0.3, y); c.lineTo(33 - (y + 8) * 0.3, y); c.stroke(); }
      for (const x of [-20, -7, 7, 20]) { c.beginPath(); c.moveTo(x, -8); c.lineTo(x * 0.75, 24); c.stroke(); }
      c.beginPath(); c.roundRect(-39, -13, 78, 8, 4); c.fillStyle = '#d9a05c'; c.fill();
      c.restore();
      hand(-38, 38, 0.4); hand(38, 38, -0.4);
    }
    c.restore();
  };

  // ---------- Settings: make Mau yours ----------
  const style = document.createElement('style');
  style.textContent = `
#mau-settings-v2 .tc-group{margin:14px 2px 6px;color:#c6e994;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
#mau-settings-v2 .tc-chips{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;max-width:62%}
#mau-settings-v2 .tc-chip{border:0;border-radius:12px;padding:6px 10px;background:#262e23;color:#dfe7da;font-size:10px}
#mau-settings-v2 .tc-chip.on{background:#c6e994;color:#11180d;font-weight:700}
#mau-settings-v2 .tc-swatch{width:22px;height:22px;border-radius:50%;border:2px solid transparent;padding:0}
#mau-settings-v2 .tc-swatch.on{border-color:#fff;box-shadow:0 0 0 2px #c6e994}
#mau-settings-v2 .tc-lights{flex-direction:column;align-items:stretch !important;gap:8px}
#mau-settings-v2 .tc-lights-head{display:flex;flex-direction:column;gap:8px}
#mau-settings-v2 .tc-lights-head .tc-chips,#mau-settings-v2 .tc-light-line .tc-chips{justify-content:flex-start;max-width:none}
#mau-settings-v2 .tc-light-line{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.03)}
#mau-settings-v2 .tc-light-line > span{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:600;color:#dfe7da;white-space:nowrap}
#mau-settings-v2 .tc-light-line > span i{width:10px;height:10px;border-radius:50%;display:block}
#mau-settings-v2 .tc-light-line .tc-swatch{width:20px;height:20px}
#mau-settings-v2 .tc-tests{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0 4px}
#mau-settings-v2 .tc-tests .tc-chip{padding:9px 8px;font-size:11px;border-radius:11px}
#mau-settings-v2 .tc-name{width:140px;font-size:12px;font-weight:600}
#mau-settings-v2 .tc-step{display:flex;align-items:center;gap:6px}
#mau-settings-v2 .tc-step b{min-width:46px;text-align:center;font-size:12px}
#mau-settings-v2 .tc-input{width:170px;border:1px solid #4b5943;border-radius:10px;padding:6px 9px;background:#1b2219;color:#f0f5ed;font-size:10px;user-select:text}
#mau-settings-v2 .tc-badges{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px}
#mau-settings-v2 .tc-badge{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 6px;border-radius:12px;background:#121611;opacity:.55;text-align:center}
#mau-settings-v2 .tc-badge.on{opacity:1;background:#1d2619;box-shadow:inset 0 0 0 1px #c6e994}
#mau-settings-v2 .tc-badge span{font-size:18px}
#mau-settings-v2 .tc-badge b{font-size:10px}
#mau-settings-v2 .tc-badge small{font-size:8px;color:#aab4a5}
#mau-settings-v2 .tc-preview{display:inline-flex;gap:3px;margin-right:6px;vertical-align:middle}
#mau-settings-v2 .tc-preview i{width:5px;height:8px;border-radius:50%;display:block}`;
  document.head.appendChild(style);

  const esc = s => String(s).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
  // A settings block. With a demo name, clicking anywhere on the block shows it on Mau in the locker.
  const row = (title, help, control, demo = '') => `<div class="tc-setting-row${demo ? ' tc-demo' : ''}"${demo ? ` data-demo="${demo}"` : ''}><div><strong>${title}</strong><small>${help}</small></div>${control}</div>`;
  const chips = (key, options) => `<div class="tc-chips">${options.map(([value, label, locked]) =>
    `<button type="button" class="tc-chip ${prefs[key] === value ? 'on' : ''}" data-pref="${key}" data-value="${esc(value)}" ${locked ? 'disabled title="Nog niet verdiend"' : ''}>${locked ? '🔒 ' : ''}${label}</button>`).join('')}</div>`;
  // a bar to slide (a user wanted one for see-through): the value goes in the field, the hidden button applies it, so it
  // works through the Settings app's draft like every other setting (settings-bridge-ui.js)
  const slider = (key, min, max, step, unit = '%') => { const v = Math.max(min, Math.min(max, Number(prefs[key]) || 0));
    return `<div class="tc-range"><input type="range" id="tc-in-${key}" min="${min}" max="${max}" step="${step}" value="${v}"><span class="tc-range-val">${v}${unit}</span><button type="button" class="tc-range-apply" data-pref="${key}" data-range="1" hidden></button></div>`; };
  const toggle = key => `<button type="button" class="tc-toggle ${prefs[key] ? 'on' : ''}" data-pref="${key}" data-toggle="1" aria-pressed="${prefs[key]}">${prefs[key] ? 'Aan' : 'Uit'}</button>`;
  const swatches = (key, colours) => `<div class="tc-chips">${Object.entries(colours).map(([name, c]) =>
    `<button type="button" class="tc-swatch ${prefs[key] === name ? 'on' : ''}" style="background:${Array.isArray(c) ? `linear-gradient(135deg,${c[0]},${c[1]})` : c}" data-pref="${key}" data-value="${name}" title="${name}" aria-label="${name}"></button>`).join('')}</div>`;
  const preview = p => `<span class="tc-preview">${[p.busy, p.done, p.error].map(c => `<i style="background:${c};box-shadow:0 0 6px ${c}"></i>`).join('')}</span>`;

  // Traffic-light eyes: pick your own colour for every state (plus three quick presets).
  const LIGHT_OPTIONS = {
    lightBusy: ['#ff9a1f', '#ffb000', '#ffd23f', '#ff6b9d', '#c9a7ff', '#8fd3ff'],
    lightDone: ['#22e05a', '#8ef0a8', '#c6e994', '#2ee6d6', '#3d9bff', '#ffffff'],
    lightError: ['#ff3b3b', '#ff8a8a', '#e11d48', '#ff6b00', '#ff5ac8', '#b04bff']
  };
  const LIGHT_PRESETS = { klassiek: ['#ff9a1f', '#22e05a', '#ff3b3b', 'Klassiek'], zacht: ['#ffc27a', '#8ef0a8', '#ff8a8a', 'Zacht'], kleurenblind: ['#ffb000', '#3d9bff', '#ff5ac8', 'Kleurenblind'] };
  const lightsBlock = () => `<div class="tc-setting-row tc-demo tc-lights" data-demo="lights"><div class="tc-lights-head"><div><strong>Stoplicht-ogen</strong><small>Kies zelf de kleur voor elke stand. Klik het blokje voor een test.</small></div>
    <div class="tc-chips">${Object.entries(LIGHT_PRESETS).map(([k, [b, d, e, label]]) => `<button type="button" class="tc-chip ${prefs.lightBusy === b && prefs.lightDone === d && prefs.lightError === e ? 'on' : ''}" data-lightpreset="${k}">${preview({ busy: b, done: d, error: e })}${label}</button>`).join('')}</div></div>
    ${[['lightBusy', 'Bezig of een vraag'], ['lightDone', 'Klaar'], ['lightError', 'Fout']].map(([key, label]) => `<div class="tc-light-line"><span><i style="background:${prefs[key]};box-shadow:0 0 8px ${prefs[key]}"></i>${label}</span><div class="tc-chips">${LIGHT_OPTIONS[key].map(c => `<button type="button" class="tc-swatch ${prefs[key] === c ? 'on' : ''}" style="background:${c}" data-pref="${key}" data-value="${c}" aria-label="${label}: ${c}"></button>`).join('')}</div></div>`).join('')}</div>`;
  const MOOD_DEMO = [['happy', '😊 Blij'], ['heart', '😍 Verliefd'], ['surprised', '😮 Verrast'], ['curious', '🤔 Nieuwsgierig'], ['focus', '🧐 Gefocust'], ['wink', '😉 Knipoog'], ['sad', '😢 Verdrietig'], ['dizzy', '😵 Duizelig'], ['sleep', '😴 Slaperig']];
  // Settings → Karakter (the locker): everything about how Mau looks and behaves.
  window.__mauSettingsCharacter = (sleepRow = '') => [
    '<div class="tc-group" data-icon="🏷️" style="--g:#5ad1c4">Naam</div>',
    row('Hoe heet hij?', 'Hij zegt het als hij hoi zegt', `<div class="tc-step"><input class="tc-input tc-name" id="tc-in-petname" maxlength="18" placeholder="Mau" value="${esc(window.__mauLaunchMode === true && defaultName(prefs.name) ? 'AI' : prefs.name || '')}"><button type="button" class="tc-chip on" data-setname="1">Opslaan</button></div>`),
    '<div class="tc-group" data-icon="🎨" style="--g:#ff86c2">Uiterlijk</div>',
    row('Kleur van de ogen', 'Als er niks aan de hand is', swatches('eye', EYES), 'look'),
    row('Kleur van het lijfje', 'Kies wat bij hem past', swatches('body', BODIES), 'look'),
    lightsBlock(),
    row('Outfit', `${doneCount} taken klaar. Verdien meer door taken af te ronden.`,
      chips('outfit', [['auto', 'Beste'], ['geen', 'Geen'], ...OUTFITS.map(o => [o.id, o.name[0].toUpperCase() + o.name.slice(1), !unlocked(o.id)])]), 'look'),
    row('Seizoensoutfits', 'Kerstmuts, heksenhoed, oranje kroon op Koningsdag', toggle('seasonal'), 'look'),
    '<div class="tc-group" data-icon="🤖" style="--g:#7fb2ff">Gedrag · klik een blokje voor een voorbeeld</div>',
    row('Gezichtjes', 'Blij, verdrietig, nieuwsgierig, gefocust', toggle('faces'), 'faces'),
    row('Emoties bekijken', 'Klik er een aan om het te zien', `<div class="tc-chips">${MOOD_DEMO.map(([m, label]) => `<button type="button" class="tc-chip" data-mood="${m}">${label}</button>`).join('')}</div>`),
    row('Knipperen', 'Hij knippert af en toe met zijn ogen', toggle('blink'), 'blink'),
    row('Dansen op muziek', 'Meebewegen als Spotify speelt', toggle('dance'), 'dance'),
    sleepRow,
    row('In slaap vallen na', 'Als er niks gebeurt (Slaapeffect moet aan staan)', chips('sleepMin', [[5, '5 min'], [10, '10 min'], [30, '30 min']]), 'sleep'),
    row('Opstartanimatie', 'Zwaaien en "hoi" zeggen bij het opstarten', toggle('startup'), 'hello'),
    row('Honger', prefs.hunger ? `${petName()} is ${window.__mauHunger?.() ?? 0}% vol. Elke taak geeft eten 🍪` : 'Hij krijgt honger als je lang geen taak afmaakt', toggle('hunger'), 'hunger'),
    `<div class="tc-group" data-icon="🏆" style="--g:#ffc93c">Prestaties · ${badges.size}/${BADGES.length}</div>`,
    `<div class="tc-badges">${BADGES.map(b => `<div class="tc-badge ${badges.has(b.id) ? 'on' : ''}" title="${esc(b.how)}"><span>${badges.has(b.id) ? b.icon : '🔒'}</span><b>${esc(b.name)}</b><small>${esc(b.how)}</small></div>`).join('')}</div>`,
  ].join('');
  // What the locker shows under Mau.
  window.__mauLocker = () => ({ name: petName(), done: doneCount, badges: badges.size, total: BADGES.length });

  // Settings → Algemeen: the island itself.
  const TESTS = [['hello', '👋 Opstarten'], ['bye', '😴 Afsluiten'], ['busy', '🟠 Claude bezig'], ['question', '❓ Claude vraagt'],
    ['done', '🟢 Claude klaar'], ['error', '🔴 Claude fout'], ['music', '🎵 Nep-muziek'], ['focus', '⏱️ Focus 1 min'], ['clear', '🧹 Alles stoppen']];
  // Settings → Algemeen: how Mau behaves.
  window.__mauSettingsExtra = () => [
    '<div class="tc-group" data-icon="🌍" style="--g:#7fb2ff">Taal</div>',
    row('Taal · Language', 'De taal van de island', chips('uiLang', [['en', 'English'], ['nl', 'Nederlands'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['fr', 'Français'], ['hi', 'हिन्दी']])),
    '<div class="tc-group" data-icon="✨" style="--g:#ffb35c">Gedrag</div>',
    row('Snelheid', 'Hoe snel de island opent, sluit en reageert', chips('speed', [['snel', 'Snel'], ['normaal', 'Normaal']])),
    row('Prestaties', 'Licht: rustigere animaties en minder werk voor je pc, fijn op lichtere laptops. Maximaal: zo vloeiend als je scherm kan (120/144 Hz)', chips('perf', [['auto', 'Automatisch'], ['light', 'Licht'], ['smooth', 'Vloeiend'], ['max', 'Maximaal']])),
    row('Game mode', 'Het eiland verdwijnt als een game of video op volledig scherm draait, en komt daarna vanzelf terug', toggle('gameMode')),
    row('App-animaties', 'Mochi doet een kunstje als je een app opent', toggle('appAnim')),
    row('Confetti', 'Bij lange taken, focus klaar en nieuwe outfits', toggle('confetti'), 'confetti'),
    '<div class="tc-group" data-icon="🔔" style="--g:#ff6b6b">Meldingen &amp; geluid</div>',
    row('Geluid van Mau', 'Hoe hard de geluidjes van Mau zijn. Het volume van je pc staat in het ⋯-menu', slider('soundLevel', 0, 100, 5)),
    row('Stoplicht-geluiden', 'Ding bij klaar, pling bij een vraag, laag bij fout', toggle('chimes'), 'chimes'),
    row('Waarschuw bij limiet', 'Melding als je zoveel van je 5-uurslimiet gebruikt hebt', chips('warnAt', [[70, '70%'], [80, '80%'], [90, '90%'], [0, 'Nooit']])),
    row('Geluidspakket', 'Hoe de stoplicht-geluiden klinken (klik om te horen)', chips('pack', Object.entries(PACKS).map(([k, p]) => [k, p.label]))),
    row('Batterij-waarschuwing', 'Laptop en Bluetooth (koptelefoon, muis) bijna leeg', toggle('batteryWarn')),
    row('Mochi praat', 'Mochi leest zijn antwoord in de chat voor, met een stem van Windows. Praat tegen hem met de microfoon of Ctrl+Alt+Spatie', chips('mochiVoice', [['voice', 'Als ik praat'], ['always', 'Altijd'], ['off', 'Nooit']])),
    row('Mochi ziet welke app je open hebt', 'Als je Mochi iets vraagt, weet hij welk programma vooraan staat (de naam en de titel). Uit: er gaat niets van je scherm mee', toggle('aiSees')), // (beta 129: replaces the eye in the chat)
    '<div class="tc-group" data-icon="⏻" style="--g:#ff8a8a">Mau</div>',
    row('Starten met Windows', 'Mau start vanzelf als je je pc aanzet', `<button type="button" class="tc-toggle ${loginOn ? 'on' : ''}" data-login="1" aria-pressed="${loginOn}">${loginOn ? 'Aan' : 'Uit'}</button>`),
    row('Anonieme statistieken', 'Telt mee hoeveel mensen Mau gebruiken en welke versie, met een willekeurige code. Geen naam, e-mail of IP-adres.', toggle('stats')),
    row('Opnieuw starten', 'Sluit Mau en start hem meteen opnieuw', '<button type="button" class="tc-chip" data-restart="1">Herstart</button>'),
    row('Afsluiten', 'Sluit Mau helemaal af. Kan ook via Mochi rechtsonder bij de klok.', '<button type="button" class="tc-chip" data-quit="1">Afsluiten</button>'),
    `<div class="tc-setting-row"><div><strong>Alles terugzetten</strong><small>Zet al deze keuzes terug naar standaard</small></div><button type="button" class="tc-toggle" data-pref="reset">Herstel</button></div>`,
    '<div class="tc-group" data-icon="🧪" style="--g:#b98cff">Testen</div>',
    row('Testmodus', 'Knoppen om alles te bekijken zonder echte Claude of muziek', toggle('testMode')),
    prefs.testMode ? `<div class="tc-tests">${TESTS.map(([k, label]) => `<button type="button" class="tc-chip" data-test="${k}">${label}</button>`).join('')}</div>` : '',
  ].join('');
  // Settings → Focusbewaker (focus-guard-main.cjs): Mochi stops you for a moment when you open something that distracts you.
  const GUARD_SITES = [['youtube', 'YouTube'], ['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['x', 'X'], ['reddit', 'Reddit'], ['facebook', 'Facebook'], ['netflix', 'Netflix'], ['twitch', 'Twitch'], ['discord', 'Discord']];
  let guardToday = null;
  const guardStats = () => window.mau?.guardStats?.().then(s => { if (s) guardToday = s; }).catch(() => {});
  guardStats();
  const multi = (key, options) => `<div class="tc-chips">${options.map(([value, label]) =>
    `<button type="button" class="tc-chip ${(prefs[key] || []).includes(value) ? 'on' : ''}" data-pref="${key}" data-multi="${esc(value)}">${label}</button>`).join('')}</div>`;
  const guardLocked = () => Boolean(window.__mauLicense?.().locked?.includes('guard')); // a paid app (license-main.cjs)
  window.__mauSettingsGuard = () => { guardStats(); return [
    '<div class="tc-group" data-icon="🧘" style="--g:#8fd3ff">Focusbewaker</div>',
    guardLocked() ? row('Focusbewaker', 'Open je iets wat je afleidt, dan houdt Mochi je even tegen: eerst rustig ademen, dan kies je zelf. Zoals "one sec" op je telefoon.',
      `<button type="button" class="tc-chip on" data-store="1">🔒 ${esc(window.__mauLicense?.().catalog?.guard?.price || '€2,99')}</button>`)
      : row('Focusbewaker', 'Open je iets wat je afleidt, dan houdt Mochi je even tegen: eerst rustig ademen, dan kies je zelf. Zoals "one sec" op je telefoon.', toggle('guardOn')),
    guardLocked() ? row('Ontgrendelen', "Eén keer betalen, voor altijd, op 3 pc's. Of gebruik een code. Instellingen → Apps.", '<button type="button" class="tc-chip" data-store="1">Naar Apps</button>') : '',
    row('Apps en sites', 'Klik aan wat jou afleidt', multi('guardSites', GUARD_SITES)),
    row('Eigen app of site', "Woorden uit de naam, met komma's ertussen (bijv. roblox, fortnite)",
      `<div class="tc-step"><input class="tc-input" id="tc-in-guardCustom" maxlength="300" placeholder="roblox, fortnite" value="${esc(prefs.guardCustom || '')}"><button type="button" class="tc-chip" data-pref="guardCustom" data-text="1">Opslaan</button></div>`),
    row('Wachttijd', 'Zo lang adem je eerst in en uit', chips('guardWait', [[3, '3 sec'], [5, '5 sec'], [10, '10 sec']])),
    row('Daarna met rust laten', 'Zo lang laat Mochi je met rust als je toch doorgaat', chips('guardAllow', [[5, '5 min'], [15, '15 min'], [30, '30 min']])),
    guardToday ? row('Vandaag', prefs.lang === 'en' ? `You went back ${guardToday.back || 0}× · opened it anyway ${guardToday.anyway || 0}×` : `${guardToday.back || 0}× teruggegaan · ${guardToday.anyway || 0}× toch geopend`, '') : '',
    row('Privacy', 'Mau kijkt alleen naar de naam van het venster vooraan, op je eigen pc. Er wordt niks opgeslagen of verstuurd.', ''),
  ].join(''); };
  // Mochi reacts to your choice (and says so in the small island)
  window.mau?.onGuardEvent?.(ev => {
    const en = prefs.lang === 'en';
    if (ev?.kind === 'back') { jump(); feel('happy', 2200); window.__mauNotice?.('guardBack', { title: en ? 'Nice. Back to it' : 'Goed zo. Weer aan de slag', body: ev.name ? (en ? `You went back instead of opening ${ev.name}.` : `Je ging terug in plaats van ${ev.name} te openen.`) : '' }); }
    else if (ev?.kind === 'anyway') { feel('sad', 1800); }
    guardStats();
  });

  // Settings → Island → Screen (display-main.cjs): only with more than one screen
  let displays = [];
  const loadDisplays = () => window.mau?.displays?.(nl()).then(v => { if (Array.isArray(v)) displays = v; }).catch(() => {});
  loadDisplays();
  // Settings → Eiland: how the island looks and what it shows (its own tab: General had become a long, mixed list).
  window.__mauSettingsIsland = () => [
    '<div class="tc-group" data-icon="🎨" style="--g:#ff86c2">Uiterlijk</div>',
    row('Grootte', 'Hoe groot het eiland is', chips('size', [['compact', 'Compact'], ['normaal', 'Normaal'], ['groot', 'Groot']])),
    row('Stijl', 'Vast aan de bovenrand, zoals de notch van een laptop, of zwevend eronder, zoals op een iPhone', chips('islandStyle', [['attached', 'Vast aan de rand'], ['floating', 'Zwevend']])),
    row('Materiaal', 'Zwart, of kleurglas: echt doorzichtig glas waardoor je live ziet wat erachter staat, met een gloed in de kleur van je muziek of Claude', chips('material', [['black', 'Zwart'], ['glass', 'Kleurglas']])),
    row('Doorzichtig', 'Hoeveel je door het eiland heen ziet', slider('seeThrough', 0, 60, 5)), // (also with Kleurglas: how clear the glass is)
    // Kleurglas's own setting (glass-ui.js; a founder asked for a tint). (beta 120: no Glaswaas any more, the glass is live and clear)
    prefs.material === 'glass' ? row('Glaskleur', 'Automatisch kleurt mee met je muziek of Claude, of kies zelf een kleur', chips('glassTint', [['auto', 'Automatisch'], ['blauw', 'Blauw'], ['paars', 'Paars'], ['roze', 'Roze'], ['groen', 'Groen'], ['oranje', 'Oranje'], ['grijs', 'Grijs']])) : '',
    row('Muziekkleur', 'Als het eiland doorzichtig is, kleurt het mee met de albumhoes van wat er speelt', toggle('musicTint')),
    row('Openen', 'Opent het eiland als je muis erover gaat, of pas als je erop klikt', chips('openOn', [['hover', 'Als je erover gaat'], ['click', 'Als je klikt']])),
    (loadDisplays(), displays.length > 2) ? row('Scherm', 'Op welk scherm het eiland staat',
      `<div class="tc-chips">${displays.map(d => `<button type="button" class="tc-chip ${d.chosen ? 'on' : ''}" data-screen="${esc(d.id)}">${esc(d.label)}</button>`).join('')}</div>`) : '',
    '<div class="tc-group" data-icon="😌" style="--g:#c6e994">Eiland in rust</div>',
    row('Links van Mochi', 'Wat er staat als er niks gebeurt', chips('restLeft', [['none', 'Niets'], ['time', 'Tijd'], ['battery', 'Batterij'], ['cpu', 'CPU'], ['ram', 'RAM'], ['wifi', 'Wi-Fi'], ['bluetooth', 'Bluetooth']])),
    row("Mochi's ogen", 'In het midden, waar de camera van je laptop zit', toggle('restEyes')),
    row('Rechts van Mochi', 'Wat er staat als er niks gebeurt', chips('restRight', [['none', 'Niets'], ['time', 'Tijd'], ['battery', 'Batterij'], ['cpu', 'CPU'], ['ram', 'RAM'], ['wifi', 'Wi-Fi'], ['bluetooth', 'Bluetooth']])),
    row('Klok', 'Hoe de tijd eruitziet, in het eiland en op Home', chips('clock', [['auto', 'Automatisch'], ['12', '12 uur · 6:30 PM'], ['24', '24 uur · 18:30']])),
    '<div class="tc-group" data-icon="🏝️" style="--g:#7fb2ff">Op het eiland</div>',
    row('Songteksten', 'De zin die gezongen wordt, in het eiland. Komt van lrclib.net of NetEase (alleen de naam van het nummer gaat daarheen)', toggle('lyrics')),
    row('Woord voor woord', 'De woorden van de zin lichten één voor één op terwijl ze gezongen worden, zoals karaoke', toggle('lyricsWords')),
    row('Volumebalk', 'Laat het volume zien in de island als je het verandert', toggle('volumeHud')),
    row('Wi-Fi en Bluetooth', 'De tekens linksboven op Home, met het paneeltje om ze aan of uit te zetten. Op een pc zonder wifi heb je ze misschien niet nodig', toggle('netIcons')),
    row('Weer', extrasCfg.city ? `Nu: ${esc(extrasCfg.city)}` : 'Typ je stad om het weer op het homescherm te zien',
      `<div class="tc-step"><input class="tc-input" id="tc-in-city" maxlength="80" placeholder="Bijv. Amsterdam" value="${esc(extrasCfg.city || '')}"><button type="button" class="tc-chip" data-pref="city" data-save="1">Opslaan</button></div>`),
    row('Agenda', extrasCfg.calendarUrl ? 'Gekoppeld: je afspraken staan in de app Agenda' : 'Google Agenda: Instellingen → je agenda → "Geheim adres in iCal-indeling". Plak die link hier.',
      `<div class="tc-step"><input class="tc-input" id="tc-in-calendarUrl" maxlength="2000" placeholder="https://… .ics" value="${esc(extrasCfg.calendarUrl || '')}"><button type="button" class="tc-chip" data-pref="calendarUrl" data-save="1">Opslaan</button></div>`),
    extrasError ? `<p class="tc-ai-error" role="alert">${esc(extrasError)}</p>` : '',
  ].join('');

  // Settings: click a block and Mau shows what it does (in the locker).
  const later = (ms, fn) => setTimeout(fn, ms);
  const DEMOS = {
    look: () => { jump(); feel('happy', 900); chime('pop'); },
    lights: () => { lightsDemoAt = now(); chime('pop'); },
    faces: () => [['happy', 0], ['curious', 750], ['surprised', 1500], ['sad', 2250], ['heart', 3000]].forEach(([m, ms]) => later(ms, () => feel(m, 760))),
    blink: () => [0, 450, 900].forEach(ms => later(ms, () => feel('blink', 160))),
    dance: () => { danceDemoUntil = now() + 3200; },
    sleep: () => { feel('sleep', 3200); chime('pop'); },
    hello: () => { sayHi(); jump(); feel('happy', 1300); waveUntil = now() + 1300; },
    hunger: () => { feel('sad', 1800); later(1900, () => { jump(); feel('happy', 900); }); },
    confetti: () => { confetti(30); jump(); feel('happy', 900); },
    chimes: () => chime('done')
  };
  window.__mauDemo = name => { if (drafting) previewDemo(name); else DEMOS[name]?.(); };
  // ---------- test mode: see every state without a real Claude Code session or music ----------
  let fakeMusicUntil = 0;
  function fakeMusic() {
    const realRefresh = window.__mauRealRefresh || refreshSpotify;
    window.__mauRealRefresh = realRefresh;
    refreshSpotify = async () => {}; // the real Spotify check would replace the fake song
    const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 200, 200); gr.addColorStop(0, '#ff5ac8'); gr.addColorStop(1, '#3d1a8e'); g.fillStyle = gr; g.fillRect(0, 0, 200, 200);
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(100, 100, 46, 0, Math.PI * 2); g.fill();
    albumImage = new Image(); albumImage.src = c.toDataURL(); window.__mauAlbumColour = '#ff5ac8';
    spotifyConnected = true; spotifyState = { is_playing: true, progress_ms: 0, duration_ms: 210000, track: { name: 'Testnummer', artist: 'Mau', id: 'test' } }; spotifySyncAt = performance.now();
    fakeMusicUntil = now() + 30000; window.__mauSettleSize?.();
    setTimeout(() => { if (now() >= fakeMusicUntil) stopFakeMusic(); }, 30100);
  }
  function stopFakeMusic() {
    fakeMusicUntil = 0;
    if (window.__mauRealRefresh) { refreshSpotify = window.__mauRealRefresh; window.__mauRealRefresh = null; }
    spotifyState = { is_playing: false, track: null }; albumImage = null; window.__mauAlbumColour = null; refreshSpotify(); window.__mauSettleSize?.();
  }
  function runTest(kind) {
    const claude = k => window.mau?.aiMonitorHooksTest?.(k).then(() => window.__mauMonitor?.refresh()).catch(() => {});
    if (kind === 'hello') startHello();
    else if (kind === 'bye') { window.__mauBye(); setTimeout(() => { window.__mauByeReset(); jump(); feel('happy', 900); }, 1600); } // a test: he comes back
    else if (kind === 'music') fakeMusic();
    else if (kind === 'focus') focus.start(60);
    else if (kind === 'clear') { claude('clear'); if (fakeMusicUntil) stopFakeMusic(); if (focus.active()) focus.stop(); }
    else if (kind === 'hungry') { food = { value: 12, at: Date.now() }; store.set('mau:food', food); } // hungry right away: the next finished task feeds him
    else claude(kind);
  }
  window.__mauTest = runTest; // the same test scenes from the console (or a video recording)
  // City and calendar link live in the main process (extras-main.cjs).
  let extrasCfg = {}, extrasError = '';
  const rerender = () => window.dispatchEvent(new Event('mau:open-ai-settings'));
  window.mau?.extrasConfig?.().then(r => { if (r.ok) extrasCfg = r.config; }).catch(() => {});
  // Start with Windows lives in the main process (tray-main.cjs).
  let loginOn = false;
  window.mau?.loginGet?.().then(r => { if (r?.ok) loginOn = r.on; }).catch(() => {});
  // sliding a bar in the island's own settings: show the number and apply it right away
  document.addEventListener('input', e => {
    const r = e.target; if (!r?.matches?.('.tc-range input[type=range]')) return;
    const box = r.closest('.tc-range'); box.querySelector('.tc-range-val').textContent = r.value + '%'; box.querySelector('.tc-range-apply')?.click();
  });
  window.__mauSettingsAction = target => {
    if (target.dataset.quit) { window.mau?.close?.(); return true; }
    if (target.dataset.restart) { window.mau?.restart?.(); return true; }
    if (target.dataset.login) { window.mau?.loginSet?.(!loginOn).then(r => { if (r?.ok) loginOn = r.on; rerender(); }).catch(() => {}); return true; }
    if (target.dataset.mood) { feel(target.dataset.mood, 2600); jump(); return true; } // emotion preview in the locker
    if (target.dataset.test) { runTest(target.dataset.test); return true; }
    if (target.dataset.setname) {
      prefs.name = (document.getElementById('tc-in-petname')?.value || '').trim().slice(0, 18) || 'Mau'; save();
      jump(); feel('heart', 1400); chime('pop'); return true;
    }
    if (target.dataset.lightpreset) {
      const [b, d, e] = LIGHT_PRESETS[target.dataset.lightpreset]; Object.assign(prefs, { lightBusy: b, lightDone: d, lightError: e }); save();
      if (!drafting) lightsDemoAt = now(); return true;
    }
    if (target.dataset.range) { // a bar (slider): take its value
      const k = target.dataset.pref, v = Number(document.getElementById('tc-in-' + k)?.value);
      if (Number.isFinite(v)) { prefs[k] = v; save(); }
      return true;
    }
    if (target.dataset.store) { window.mau?.settingsOpen?.('apps'); return true; } // the Focus guard is locked: to the Store
    if (target.dataset.screen) { window.mau?.setDisplay?.(target.dataset.screen).then(() => loadDisplays()).then(rerender).catch(() => {}); return true; } // display-main.cjs
    if (target.dataset.multi) { // a chip that is one of many (Focusbewaker → apps and sites)
      const k = target.dataset.pref, v = target.dataset.multi, list = new Set(Array.isArray(prefs[k]) ? prefs[k] : []);
      if (list.has(v)) list.delete(v); else list.add(v);
      prefs[k] = [...list]; save(); return true;
    }
    if (target.dataset.text) { const k = target.dataset.pref; prefs[k] = String(document.getElementById('tc-in-' + k)?.value || '').slice(0, 300); save(); return true; }
    const key = target.dataset.pref; if (!key) return false;
    if (target.dataset.save) {
      const value = document.getElementById('tc-in-' + key)?.value || '';
      window.mau.extrasConfig({ [key]: value }).then(r => {
        extrasError = r.ok ? '' : r.error; if (r.ok) extrasCfg = r.config;
        window.__mauRefreshInfo?.(); rerender();
      });
      return true;
    }
    if (key === 'reset') Object.assign(prefs, DEFAULTS);
    else if (target.dataset.toggle) prefs[key] = !prefs[key];
    else if (target.dataset.step) prefs[key] = Math.min(120, Math.max(5, prefs[key] + Number(target.dataset.step)));
    else { const raw = target.dataset.value; prefs[key] = typeof DEFAULTS[key] === 'number' ? Number(raw) : raw; }
    save();
    if (key === 'eye' || key === 'body' || key === 'palette' || key === 'outfit' || key === 'seasonal') { jump(); feel('happy', 700); }
    if (key === 'pack') chime('done');
    if (/^light(Busy|Done|Error)$/.test(key) && !drafting) lightPreview = { color: prefs[key], until: now() + 1400 }; // show the new colour on his eyes
    return true;
  };

  // ---------- Mau Instellingen: drafts and the app's own Mochi (settings-bridge-ui.js, buddy-ui.js) ----------
  let previewing = false;
  const later2 = (ms, fn) => setTimeout(fn, ms);
  const pFeel = (mood, ms) => { pv.feeling = mood; pv.feelingUntil = now() + ms; };
  // The examples in the settings list, played by the app's Mochi only.
  function previewDemo(name) {
    const hop = () => { pv.bounceAt = now(); };
    ({
      look: () => { hop(); pFeel('happy', 900); },
      lights: () => { hop(); pFeel('happy', 700); },
      faces: () => [['happy', 0], ['curious', 750], ['surprised', 1500], ['sad', 2250], ['heart', 3000]].forEach(([m, ms]) => later2(ms, () => pFeel(m, 760))),
      blink: () => [0, 450, 900].forEach(ms => later2(ms, () => pFeel('blink', 160))),
      dance: () => { pv.danceUntil = now() + 3200; },
      sleep: () => pFeel('sleep', 3200),
      hello: () => { hop(); pFeel('happy', 1300); pv.waveUntil = now() + 1300; },
      hunger: () => { pFeel('sad', 1800); later2(1900, () => { hop(); pFeel('happy', 900); }); },
      confetti: () => { hop(); pFeel('happy', 900); },
      chimes: () => { chime('done'); pFeel('happy', 700); }
    })[name]?.();
  }
  window.__mauPreviewPrefs = p => { pv.prefs = p ? { ...p } : null; };
  window.__mauRealPrefs = () => ({ ...prefs });
  // Run a click from the settings app on a draft: prefs become the draft for this moment, nothing is saved,
  // feelings go to the app's Mochi, and afterwards the real prefs are back.
  window.__mauWithDraft = (draft, fn) => {
    const real = { ...prefs };
    for (const k of Object.keys(prefs)) delete prefs[k];
    Object.assign(prefs, draft); drafting = true;
    try { return fn(); }
    finally {
      const out = { ...prefs };
      for (const k of Object.keys(prefs)) delete prefs[k];
      Object.assign(prefs, real); drafting = false;
      for (const k of Object.keys(draft)) delete draft[k];
      Object.assign(draft, out);
    }
  };
  // Save: the draft becomes the real thing, and the real Mochi is happy with it.
  window.__mauSetPrefs = changes => { Object.assign(prefs, changes); save(); };
  window.__mauSaveDraft = draft => { Object.assign(prefs, draft); save(); jump(); feel('happy', 1400); chime('pop'); };
  // Draw the app's Mochi: for this one drawing everything he reads comes from the preview, then the real
  // Mochi's state is put back. So a test timer, Claude or music never shows on him, and nothing leaks out.
  window.__mauDrawPreview = draw => {
    const keep = { prefs: { ...prefs }, feeling, feelingUntil, bounceAt, danceDemoUntil, waveUntil, showAt, byeAt, popAt, nextBlink, lastWake,
      spotify: spotifyState, angry: typeof angry === 'number' ? angry : 0, dizzy: typeof dizzy === 'number' ? dizzy : 0, basket: window.__mauBasket, locker: window.__mauLockerDraw };
    if (pv.prefs) Object.assign(prefs, pv.prefs);
    feeling = pv.feeling; feelingUntil = pv.feelingUntil; bounceAt = pv.bounceAt; danceDemoUntil = pv.danceUntil;
    waveUntil = pv.waveUntil; showAt = null; byeAt = null; popAt = -1e9; nextBlink = pv.nextBlink || now() + 2000; lastWake = Date.now();
    spotifyState = { is_playing: false, track: null }; angry = 0; dizzy = 0; window.__mauBasket = null; window.__mauLockerDraw = true;
    previewing = true;
    try { draw(); }
    finally {
      previewing = false; pv.nextBlink = nextBlink;
      for (const k of Object.keys(prefs)) delete prefs[k];
      Object.assign(prefs, keep.prefs);
      ({ feeling, feelingUntil, bounceAt, danceDemoUntil, waveUntil, showAt, byeAt, popAt, nextBlink, lastWake } = keep);
      spotifyState = keep.spotify; angry = keep.angry; dizzy = keep.dizzy; window.__mauBasket = keep.basket; window.__mauLockerDraw = keep.locker;
    }
  };
})();
