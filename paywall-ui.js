'use strict';
// Mau itself (license-main.cjs pro(), switched on in wp-admin → Store → "Mau betaald maken"):
//  - a founder (had Mau before the date set there) is thanked once: free forever;
//  - a new Mau first chooses: buy it, or try it 1 day free (beta 64: the free day starts when you choose it);
//  - during the free days: a word once at the start (until when), and once on the last day (when there are more days);
//    the open island shows a red countdown at the top, between the time and ⋯ (beta 66; a click: Settings → Account);
//  - the words are short: the small island cuts off longer ones ("…then €9,…", beta 63), and they wait till the
//    welcome tour is closed (they came during it, and were missed);
//  - after them, without buying: the small island keeps showing what goes on, but the open island is one calm card:
//    unlock Mau once (Stripe, license-main.cjs buy), or "I have a code" (Settings → Apps).
(function paywall() {
  const api = window.mau;
  const pro = () => window.__mauLicense?.()?.pro || null;
  const locked = () => { const p = pro(); return Boolean(p && p.on && !p.allowed); };
  const nl = () => window.__mauLang?.() === 'nl';
  let seen = {}; try { seen = JSON.parse(localStorage.getItem('mau:pro-seen')) || {}; } catch {}
  const mark = k => { seen[k] = Date.now(); try { localStorage.setItem('mau:pro-seen', JSON.stringify(seen)); } catch {} };
  const days = ms => { const d = Math.max(1, Math.ceil(ms / 86400e3)); return nl() ? (d === 1 ? '1 dag' : d + ' dagen') : (d === 1 ? '1 more day' : d + ' more days'); };
  // "Free until tomorrow, 14:05" (short: the small island has room for about 40 letters)
  const until = end => {
    const e = new Date(end), now = new Date(), hm = e.toLocaleTimeString(nl() ? 'nl-NL' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
    const dayDiff = Math.round((new Date(e.getFullYear(), e.getMonth(), e.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400e3);
    if (dayDiff <= 0) return nl() ? `Mau is gratis tot ${hm}` : `Mau is free until ${hm}`;
    if (dayDiff === 1) return nl() ? `Gratis tot morgen ${hm}` : `Free until tomorrow, ${hm}`;
    return nl() ? `Mau is nog ${days(end - Date.now())} gratis` : `Mau is free for ${days(end - Date.now())}`;
  };

  setInterval(() => {
    const p = pro(), say = (id, title, body = '') => window.__mauNotice(id, { title, body });
    if (!p || mode === 'expanded' || window.__mauPrefs?.()?.welcomed === false) return;
    if (p.founder && p.cutoff && !seen.founder) {
      mark('founder'); window.__mauFeel?.('heart', 2600);
      say('founder', 'Founder', nl() ? 'Voor jou altijd gratis.' : 'Free for you, forever.');
      return;
    }
    if (!p.on || p.founder || p.bought || !p.trialAt) return;
    const left = p.trialEnds - Date.now();
    if (left > 0 && p.trialDays > 0 && !seen.trial) { mark('trial'); say('trial', until(p.trialEnds), nl() ? 'Probeer alles in Mau.' : 'Try everything in Mau.'); return; }
    if (left > 0 && p.offer && pct(p) && !seen.offer && Date.now() - (seen.trial || 0) > 8000) { mark('offer'); say('offer', nl() ? `Koop vandaag: ${pct(p)}% korting` : `Buy today: ${pct(p)}% off`, nl() ? 'Houd Mau voor altijd.' : 'Keep Mau for good.'); return; }
    if (left > 0 && left < 86400e3 && p.trialDays > 1 && !seen.lastDay) { mark('lastDay'); say('lastDay', nl() ? 'Vandaag is je laatste gratis dag' : 'Today is your last free day', nl() ? 'Houd Mau voor altijd.' : 'Keep Mau for good.'); return; }
    if (p.comeback && !seen.comeback) { mark('comeback'); window.__mauFeel?.('sad', 2600); say('comeback', nl() ? 'Mochi mist je' : 'Mochi misses you', nl() ? `${p.comeback.pct}% korting als je vandaag terugkomt.` : `${p.comeback.pct}% off if you come back today.`); } // (beta 78)
  }, 4000);

  window.__mauPaywallOn = locked; // (home-ui.js makes way for the card)
  // locked: only Home opens (the pages with their own windows on top stay closed), and Home is the card
  setInterval(() => { if (locked() && currentView !== 'home' && typeof setView === 'function') setView('home'); }, 300);
  const hitBuy = {}, hitCode = {}, hitTry = {};
  const baseExpanded = drawExpanded;
  drawExpanded = function (alpha) {
    if (!locked()) return baseExpanded.apply(this, arguments);
    const a = contentRect(), cx = a.x + a.width / 2, p = pro(), top = a.y + Math.max(6, a.height / 2 - 82);
    ctx.save(); ctx.globalAlpha = alpha;
    // Mochi's eyes, a little low
    ctx.fillStyle = '#e3ffd4'; ctx.shadowColor = 'rgba(227,255,212,.5)'; ctx.shadowBlur = 10;
    for (const dx of [-11, 11]) { ctx.beginPath(); ctx.roundRect(cx + dx - 5, top + 10, 10, 11, [3, 3, 5, 5]); ctx.fill(); }
    ctx.shadowBlur = 0;
    const trialWas = (p.trialDays || 0) > 0, choose = !!p.canTry; // choose (beta 64): buy it, or try it free first
    const n = p.trialDays || 1, tryLabel = nl() ? (n === 1 ? '1 dag gratis proberen' : n + ' dagen gratis proberen') : (n === 1 ? 'Try 1 day free' : `Try ${n} days free`);
    const cb = !choose && p.comeback && p.comeback.until > Date.now() ? p.comeback : null; // (beta 78) 48 hours with 15% off
    text(cb ? (nl() ? 'Mochi mist je 🥺' : 'Mochi misses you 🥺') : choose ? (nl() ? 'Probeer hem, of maak hem van jou' : 'Try it, or make it yours') : trialWas ? (nl() ? 'Je gratis dagen zijn voorbij' : 'Your free days are over') : (nl() ? 'Je Mau-account' : 'Your Mau account'), cx, top + 58, 21, '#ffffff', 700, 'center');
    text(cb ? (nl() ? `${cb.pct}% korting, nog ${countdown(cb.until - Date.now())} geldig. Voor altijd, op 3 pc's.` : `${cb.pct}% off, ${countdown(cb.until - Date.now())} left. Forever, on 3 PCs.`)
      : nl() ? `Eén keer ${p.price}, dan is Mau van jou. Voor altijd, op 3 pc's.` : `${p.price} once, then Mau is yours. Forever, on 3 PCs.`, cx, top + 82, 12.5, cb ? '#ff6961' : 'rgba(235,235,245,.62)', 500, 'center');
    const bw = choose ? 196 : 236, bh = 42, bx = choose ? cx - bw - 5 : cx - bw / 2, by = top + 102, overBuy = inside(pointer.x, pointer.y, { x: bx, y: by, width: bw, height: bh });
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 21); ctx.fillStyle = overBuy ? '#e6e6ec' : '#ffffff'; ctx.fill();
    text(cb ? (nl() ? `Koop met ${cb.pct}% korting` : `Buy with ${cb.pct}% off`) : choose ? (nl() ? 'Koop · ' : 'Buy · ') + p.price : (nl() ? 'Account maken · ' : 'Create account · ') + p.price, bx + bw / 2, by + 26.5, 14.5, '#0b0b0e', 700, 'center');
    Object.assign(hitBuy, { x: bx, y: by, width: bw, height: bh });
    if (choose) {
      const tx = cx + 5, overTry = inside(pointer.x, pointer.y, { x: tx, y: by, width: bw, height: bh });
      ctx.beginPath(); ctx.roundRect(tx, by, bw, bh, 21); ctx.fillStyle = overTry ? 'rgba(255,255,255,.24)' : 'rgba(255,255,255,.15)'; ctx.fill();
      text(tryLabel, tx + bw / 2, by + 26.5, 14.5, '#ffffff', 700, 'center');
      Object.assign(hitTry, { x: tx, y: by, width: bw, height: bh });
    } else Object.assign(hitTry, { x: -1, y: -1, width: 0, height: 0 });
    const ty = by + bh + 24, codeRect = { x: cx - 110, y: ty - 15, width: 220, height: 22 }, overCode = inside(pointer.x, pointer.y, codeRect);
    text(nl() ? 'Heb je al een account? Log in' : 'Already have an account? Sign in', cx, ty, 12.5, overCode ? '#ffffff' : 'rgba(235,235,245,.58)', 600, 'center'); // (beta 52)
    Object.assign(hitCode, codeRect);
    ctx.restore();
  };
  canvas.addEventListener('click', e => {
    if (!locked() || mode !== 'expanded') return;
    if (inside(e.clientX, e.clientY, hitBuy)) {
      e.preventDefault(); e.stopImmediatePropagation(); window.__mauChime?.('pop');
      api?.licenseBuy?.('mau').then(r => { if (r && r.ok === false) window.__mauNotice('buyFail', { title: nl() ? 'Kopen kan nog niet' : 'Buying is not open yet', body: nl() ? 'Probeer het straks opnieuw.' : 'Try again later.' });
        else api?.settingsOpen?.('account'); }).catch(() => {}); // (after paying you choose your password there)
      return;
    }
    if (inside(e.clientX, e.clientY, hitTry)) { // (beta 70) the free day asks your e-mail first: in Settings → Account
      e.preventDefault(); e.stopImmediatePropagation(); window.__mauChime?.('pop'); api?.settingsOpen?.('account');
      return;
    }
    if (inside(e.clientX, e.clientY, hitCode)) { e.preventDefault(); e.stopImmediatePropagation(); api?.settingsOpen?.('account'); }
  }, true);
  // (beta 65) during the free day: a red countdown at the top of the open island, between the time and ⋯ ("Free 23:41:05");
  // a click opens Settings → Account (where you buy it, or sign in)
  const trialLeft = () => { const p = pro(); return p && p.on && !p.founder && !p.bought && p.trialAt && p.allowed ? Math.max(0, p.trialEnds - Date.now()) : 0; };
  const comebackLeft = () => { const p = pro(); return p && p.comeback ? Math.max(0, p.comeback.until - Date.now()) : 0; }; // (beta 78)
  const countdown = ms => {
    const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), two = n => String(n).padStart(2, '0');
    return h >= 24 ? `${Math.floor(h / 24)}d ${two(h % 24)}:${two(Math.floor(s / 60) % 60)}` : `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  };
  const hitTimer = {}, FONT = '600 11px Inter, "Segoe UI", sans-serif';
  const cents = v => Math.round(100 * parseFloat(String(v || '').replace(/[^0-9,.]/g, '').replace(',', '.')));
  const pct = p => { const k = Math.round((1 - cents(p.offer?.price) / cents(p.price)) * 100); return k > 0 && k < 100 ? k : 0; };
  const baseHeader = drawHeader;
  drawHeader = function (alpha) {
    baseHeader.apply(this, arguments);
    Object.assign(hitTimer, { x: -1, y: -1, width: 0, height: 0 });
    const back = !trialLeft() && comebackLeft(), ms = trialLeft() || comebackLeft(); if (!ms) return;
    const p = pro(), off = back ? p.comeback.pct : p.offer ? pct(p) : 0; // (beta 69) the free day's discount: "−10% · 23:41:05"; (beta 78) after it: "−15% · 47:59:12"
    const cy = 20, label = (off ? `−${off}% · ` : nl() ? 'Gratis ' : 'Free ') + countdown(ms);
    // (measured as 0:00:00, so the pill does not change size every second: the figures differ in width)
    ctx.save(); ctx.font = FONT; const w = Math.ceil(ctx.measureText(label.replace(/\d/g, '0')).width) + 22; ctx.restore();
    // between the time (icons-ui.js __mauHeadMid) and what stands left of ⋯ (Clear all, Phone, the music)
    const from = (window.__mauHeadMid?.right || 0) + 10, to = Math.min(...[hit.navClear, hit.navMusic, hit.headTime, hit.more].filter(Boolean).map(b => b.x)) - 8;
    if (to - from < w) return; // no room on this page
    const x = Math.round(from + (to - from - w) / 2), b = { x, y: cy - 10, width: w, height: 20 }, over = inside(pointer.x, pointer.y, b);
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, w, 20, 10); ctx.fillStyle = over ? 'rgba(255,69,58,.32)' : 'rgba(255,69,58,.18)'; ctx.fill();
    text(label, x + w / 2, cy + 4, 11, '#ff6961', 600, 'center');
    ctx.restore();
    Object.assign(hitTimer, b);
    const tip = document.getElementById('mau-tip');
    if (tip && over && mode === 'expanded') { tip.textContent = back ? (nl() ? `${off}% korting, nog even` : `${off}% off, for a little while`) : off ? (nl() ? `Koop vandaag voor ${p.offer.price}` : `Buy today for ${p.offer.price}`) : nl() ? 'Je Mau-account' : 'Your Mau account'; tip.style.left = `${x + w / 2}px`; tip.style.top = `${cy + 30}px`; tip.classList.add('on'); }
  };
  canvas.addEventListener('click', e => {
    if (mode !== 'expanded' || !(trialLeft() || comebackLeft()) || !inside(e.clientX, e.clientY, hitTimer)) return;
    e.preventDefault(); e.stopImmediatePropagation(); window.__mauChime?.('pop');
    api?.settingsOpen?.('account');
  }, true);
  window.__mauPro = Object.freeze({ locked, pro }); // (tests)
})();
