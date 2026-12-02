'use strict';
// Wi-Fi and Bluetooth in the island, like the iPhone's control center (beta 55, a user idea): on Home the Wi-Fi bars and
// the Bluetooth sign sit top left; click them and a small panel grows out of them with two big blocks that switch Wi-Fi
// and Bluetooth on or off, the network you are on, the Bluetooth device that is connected, and Windows' own lists to pick
// another network or device. The resting island can show them too (rest-ui.js: Settings → Island → Left/Right of Mochi).
// Read and switched by the music helper (media-session.ps1, media-main.cjs, system-main.cjs): nothing extra runs.
(function net() {
  const api = window.mau;
  const en = () => window.__mauPrefs?.().lang === 'en';
  const T = (nl, e) => (en() ? e : nl);
  let st = null, asking = false, askedAt = 0, open = false;
  const refused = { wifi: false, bt: false }; // Windows said no: the block says so (and Windows' own page opened)
  const busy = { wifi: false, bt: false };

  // ---- what Windows says (asked only while you can see it) ----
  async function ask() {
    if (asking || !api?.netState) return;
    asking = true;
    try { const v = await api.netState(); if (v && !v.none && (v.wifi || v.bt || v.wired)) st = v; } catch {}
    finally { asking = false; askedAt = performance.now(); if (open) render(); }
  }
  const shown = () => window.__mauPrefs?.().netIcons !== false; // Settings → Island → Wi-Fi and Bluetooth
  const restWants = () => { const s = window.__mauRestFace?.sides?.(); return Boolean(s && [s.left, s.right].some(k => k === 'wifi' || k === 'bluetooth')); };
  setInterval(() => {
    const home = mode === 'expanded' && currentView === 'home';
    const every = open ? 1500 : home && shown() ? 2500 : mode === 'rest' && restWants() ? 5000 : 0;
    if (every && performance.now() - askedAt > every) ask();
  }, 500);

  // ---- the signs, drawn (also for the resting island) ----
  const DIM = 'rgba(255,255,255,.28)';
  const lit = w => (!w?.on || !w.ssid ? 0 : w.bars == null ? 3 : w.bars >= 4 ? 3 : w.bars >= 2 ? 2 : 1);
  /** The Wi-Fi fan, its point at the bottom middle: size = width, cy = the middle. levels 0–3 are white, the rest dim. */
  function wifiGlyph(x, cy, size, levels, colour = '#ffffff') {
    const cx = x + size / 2, by = cy + size * 0.34, lw = size * 0.13, a0 = -Math.PI * 0.75, a1 = -Math.PI * 0.25;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(cx, by); ctx.arc(cx, by, size * 0.2, a0, a1); ctx.closePath(); ctx.fillStyle = levels >= 1 ? colour : DIM; ctx.fill();
    [0.41, 0.62].forEach((r, i) => { ctx.beginPath(); ctx.arc(cx, by, size * r, a0, a1); ctx.strokeStyle = levels >= i + 2 ? colour : DIM; ctx.stroke(); });
    ctx.restore();
  }
  /** The Bluetooth sign (ᛒ), h high, in the middle of x. */
  function btGlyph(x, cy, h, colour = '#ffffff') {
    const w = h * 0.5, l = x - w / 2, r = x + w / 2, t = cy - h / 2, b = cy + h / 2;
    ctx.save(); ctx.lineWidth = Math.max(1.4, h * 0.12); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = colour;
    ctx.beginPath(); ctx.moveTo(l, t + h * 0.27); ctx.lineTo(r, t + h * 0.73); ctx.lineTo(x, b); ctx.lineTo(x, t); ctx.lineTo(r, t + h * 0.27); ctx.lineTo(l, t + h * 0.73); ctx.stroke();
    ctx.restore();
  }
  /** A cable (no Wi-Fi in use): three small blocks, joined. */
  function wiredGlyph(x, cy, size, colour = '#ffffff') {
    const u = size / 14;
    ctx.save(); ctx.strokeStyle = colour; ctx.fillStyle = colour; ctx.lineWidth = 1.4 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.roundRect(x + 4.5 * u, cy - 6 * u, 5 * u, 4 * u, 1 * u); ctx.fill();
    ctx.beginPath(); ctx.roundRect(x, cy + 2 * u, 5 * u, 4 * u, 1 * u); ctx.roundRect(x + 9 * u, cy + 2 * u, 5 * u, 4 * u, 1 * u); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 7 * u, cy - 2 * u); ctx.lineTo(x + 7 * u, cy); ctx.moveTo(x + 2.5 * u, cy + 2 * u); ctx.lineTo(x + 2.5 * u, cy); ctx.lineTo(x + 11.5 * u, cy); ctx.lineTo(x + 11.5 * u, cy + 2 * u); ctx.stroke();
    ctx.restore();
  }
  const wiredOnly = () => st && st.wired && !(st.wifi?.on && st.wifi.ssid);
  // for the resting island (rest-ui.js): how wide a sign is, and draw it with its left edge at x
  window.__mauNet = {
    state: () => st,
    width: kind => (kind === 'wifi' ? 16 : 10),
    glyph(kind, x, cy) {
      if (kind === 'wifi') { if (wiredOnly()) wiredGlyph(x + 1, cy, 14); else wifiGlyph(x, cy, 16, lit(st?.wifi)); }
      else btGlyph(x + 5, cy, 13, st?.bt?.on ? '#ffffff' : DIM);
    },
  };

  // ---- on Home: the signs top left (where the page name stands on the other pages) ----
  window.__mauNetRight = () => { // where they end (icons-ui.js puts the weather next to them)
    if (currentView !== 'home' || !st || !shown()) return 0;
    const showWifi = Boolean(st.wifi || st.wired), showBt = Boolean(st.bt);
    return showWifi || showBt ? islandBounds.x + 12 + 12 + (showWifi ? 16 : 0) + (showWifi && showBt ? 9 : 0) + (showBt ? 10 : 0) + 12 : 0;
  };
  const round = (x, y, w, h, r, fill) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); };
  const baseHeader = drawHeader;
  drawHeader = function (alpha) {
    baseHeader(alpha);
    hit.netIcons = null; hit.netPanel = null;
    if (currentView !== 'home' || !st || !shown()) return;
    const left = islandBounds.x, cy = 20, showWifi = Boolean(st.wifi || st.wired), showBt = Boolean(st.bt);
    if (!showWifi && !showBt) return;
    const w = 12 + (showWifi ? 16 : 0) + (showWifi && showBt ? 9 : 0) + (showBt ? 10 : 0) + 12, b = { x: left + 12, y: cy - 12, width: w, height: 24 };
    ctx.save(); ctx.globalAlpha = alpha;
    if (open || inside(pointer.x, pointer.y, b)) round(b.x, b.y, b.width, b.height, 12, '#2c2c2e');
    let x = b.x + 12;
    if (showWifi) { if (wiredOnly()) wiredGlyph(x + 1, cy, 14); else wifiGlyph(x, cy, 16, lit(st.wifi)); x += 16 + 9; }
    if (showBt) btGlyph(x + 5, cy, 13, st.bt.on ? '#ffffff' : DIM);
    ctx.restore();
    hit.netIcons = b;
    panel.style.left = `${b.x}px`; panel.style.top = '34px';
    hit.netPanel = open ? { x: b.x, y: 34, width: panel.offsetWidth, height: panel.offsetHeight } : null; // (the window keeps the mouse there)
  };

  // ---- the panel (HTML, above every page, like the ⋯ menu): it grows out of the signs ----
  const panel = document.createElement('div'); panel.id = 'mau-net'; document.body.appendChild(panel);
  const style = document.createElement('style'); style.textContent = `
#mau-net{position:absolute;z-index:90;width:264px;padding:8px;box-sizing:border-box;border-radius:16px;background:#1c1c1e;box-shadow:0 18px 44px rgba(0,0,0,.6);
  font:500 15px Inter,"Segoe UI",sans-serif;color:#fff;transform-origin:30px -15px;opacity:0;transform:scale(.6);pointer-events:none;
  transition:opacity .16s ease-out,transform .22s cubic-bezier(.2,.9,.3,1)}
#mau-net.open{opacity:1;transform:none;pointer-events:auto}
#mau-net .nt-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#mau-net .nt-tile{display:flex;flex-direction:column;align-items:flex-start;gap:0;height:92px;padding:11px 12px;box-sizing:border-box;border:0;border-radius:14px;
  background:#2c2c2e;color:#fff;font:inherit;text-align:left;cursor:pointer;min-width:0}
#mau-net .nt-tile:hover{background:#3a3a3c}
#mau-net .nt-tile:active{transform:scale(.97);transition:transform .1s ease-out}
#mau-net .nt-dot{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#48484a;margin-bottom:auto;transition:background .2s ease-out}
#mau-net .nt-tile.on .nt-dot{background:#0a84ff}
#mau-net .nt-tile.busy .nt-dot{opacity:.6}
#mau-net .nt-tile b{font-weight:600;font-size:14px;line-height:18px}
#mau-net .nt-tile small{display:block;max-width:100%;font-size:12px;line-height:16px;color:#8e8e93;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mau-net .nt-tile small.no{color:#ff9f0a}
#mau-net .nt-row{display:flex;align-items:center;gap:12px;width:100%;height:38px;margin-top:6px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:#fff;font:inherit;font-size:14px;text-align:left;cursor:pointer}
#mau-net .nt-row + .nt-row{margin-top:0;border-top:1px solid #2c2c2e;border-radius:0}
#mau-net .nt-row:hover{background:#2c2c2e;border-radius:8px;border-top-color:transparent}
#mau-net .nt-row:active{transform:scale(.98);transition:transform .1s ease-out}
#mau-net .nt-row i{margin-left:auto;font-style:normal;color:#8e8e93}
#mau-net svg{flex:none}`;
  document.head.appendChild(style);
  const SVG = {
    wifi: '<path d="M12 19.5 4.6 11.4a10.6 10.6 0 0 1 14.8 0z" fill="currentColor" stroke="none"/>',
    wifiLines: '<path d="M2.5 9a13.5 13.5 0 0 1 19 0"/><path d="M5.8 12.4a8.8 8.8 0 0 1 12.4 0"/><path d="M9.1 15.7a4.1 4.1 0 0 1 5.8 0"/><circle cx="12" cy="19" r="1.2" fill="currentColor" stroke="none"/>',
    bt: '<path d="m7 7.5 10 9-5 4.5v-18l5 4.5-10 9"/>',
  };
  const svg = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[name]}</svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function render() {
    if (!st) { panel.innerHTML = ''; return; }
    const w = st.wifi, b = st.bt;
    const wifiSub = w?.on ? (w.ssid || (st.wired ? 'Ethernet' : T('Niet verbonden', 'Not connected'))) : w ? T('Uit', 'Off') : st.wired ? 'Ethernet' : T('Geen Wi-Fi', 'No Wi-Fi');
    const devs = b?.devices || [], btSub = b?.on ? (devs.length ? devs[0] + (devs.length > 1 ? ` +${devs.length - 1}` : '') : T('Aan', 'On')) : T('Uit', 'Off');
    const tile = (kind, on, title, sub, icon, can) => `<button type="button" class="nt-tile ${on ? 'on' : ''} ${busy[kind] ? 'busy' : ''}" data-net="${kind}" ${can ? '' : 'disabled'}
      aria-pressed="${on}"><span class="nt-dot">${svg(icon, 20)}</span><b>${title}</b>${refused[kind] ? `<small class="no">${T('Niet gelukt', "Couldn't switch")}</small>` : `<small>${esc(sub)}</small>`}</button>`;
    panel.innerHTML = `<div class="nt-tiles">${tile('wifi', Boolean(w?.on), 'Wi-Fi', wifiSub, 'wifiLines', Boolean(w))}${tile('bt', Boolean(b?.on), 'Bluetooth', btSub, 'bt', Boolean(b))}</div>`
      + (w ? `<button type="button" class="nt-row" data-open="wifi">${svg('wifiLines')}${T('Wi-Fi-netwerken', 'Wi-Fi networks')}<i>›</i></button>` : '')
      + (b ? `<button type="button" class="nt-row" data-open="btList">${svg('bt')}${T('Bluetooth-apparaten', 'Bluetooth devices')}<i>›</i></button>` : '');
  }
  function show(on) {
    open = on; refused.wifi = refused.bt = false;
    if (on) { render(); ask(); }
    panel.classList.toggle('open', on);
  }
  setInterval(() => { if (open && (mode !== 'expanded' || currentView !== 'home')) show(false); }, 80); // it belongs to Home in the big island

  // switch one, like the iPhone: the block turns at once; if Windows says no, it turns back and Windows' own page opens
  async function flip(kind) {
    const cur = kind === 'wifi' ? st?.wifi : st?.bt;
    if (!cur || busy[kind] || !api?.netRadio) return;
    const want = !cur.on;
    busy[kind] = true; cur.on = want; refused[kind] = false;
    if (!want) { if (kind === 'wifi') delete cur.ssid; else cur.devices = []; }
    render(); window.__mauChime?.('pop');
    let r = null; try { r = await api.netRadio(kind, want); } catch {}
    busy[kind] = false;
    if (!r?.ok) {
      cur.on = !want; refused[kind] = true;
      api.netOpen?.(kind === 'wifi' ? 'wifiSettings' : 'bt');
    }
    askedAt = 0; render(); ask();
  }
  panel.addEventListener('click', e => {
    const t = e.target.closest('[data-net]'); if (t) { flip(t.dataset.net); return; }
    const o = e.target.closest('[data-open]'); if (!o) return;
    sound('click'); show(false); api?.netOpen?.(o.dataset.open);
  });
  canvas.addEventListener('pointerdown', e => {
    if (mode === 'expanded' && currentView === 'home' && inside(e.clientX, e.clientY, hit.netIcons)) { e.stopImmediatePropagation(); }
  }, true);
  canvas.addEventListener('click', e => {
    if (mode !== 'expanded' || currentView !== 'home' || !inside(e.clientX, e.clientY, hit.netIcons)) return;
    e.preventDefault(); e.stopImmediatePropagation(); sound('click'); show(!open);
  }, true);
  document.addEventListener('pointerdown', e => { if (open && !panel.contains(e.target) && !inside(e.clientX, e.clientY, hit.netIcons)) show(false); }, true);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { show(false); e.stopImmediatePropagation(); } }, true);
  window.__mauNetOpen = () => open;
})();
