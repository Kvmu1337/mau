'use strict';
// Island extras (renderer): file tray, quick mirror, volume bar, battery warnings, weather + calendar
// on the home screen, and the album colour used by the Spotify screen and sound wave.
(function islandExtras() {
  const api = window.mau;
  if (!api?.trayGet) return;
  const prefs = () => window.__mauPrefs?.() || {};
  const badge = id => window.dispatchEvent(new CustomEvent('mau:badge', { detail: id }));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
  const VIEWS = ['tray', 'mirror'];
  // (page height and layout come from pages-ui.js)

  // ---------- DOM panel for the tray and mirror views (same place as the Claude Code screen) ----------
  const root = document.createElement('section'); root.id = 'mau-extras'; document.body.appendChild(root);
  const style = document.createElement('style'); style.textContent = `
#mau-extras{position:absolute;z-index:60;display:none;color:#f4f7ef;font:12px/1.4 Inter, "Segoe UI", sans-serif;pointer-events:auto}
#mau-extras *{box-sizing:border-box}
#mau-extras{font-family:Inter,"Segoe UI",sans-serif;color:#fff}
#mau-extras button{border:0;cursor:pointer;font-family:inherit;color:#fff;background:transparent;padding:0}
#mau-extras .ex-hint{color:#8e8e93;font-size:13px}
/* the tray: real previews, springs */
#mau-extras .ex-card{position:relative;flex:none;width:76px;padding-top:4px;display:flex;flex-direction:column;align-items:center;cursor:grab;text-align:center;user-select:none}
#mau-extras .ex-card.new{animation:ex-in .52s cubic-bezier(.2,1.25,.35,1) both;animation-delay:calc(var(--k) * 45ms)}
#mau-extras .ex-card.gone{animation:ex-out .19s ease-in both;pointer-events:none}
#mau-extras .ex-thumb{position:relative;width:60px;height:60px;border-radius:15px;background:linear-gradient(180deg,#2c2c2e,#1c1c1e);box-shadow:0 8px 22px rgba(0,0,0,.5),inset 0 0 0 1px rgba(255,255,255,.08);display:grid;place-items:center;transition:transform .28s cubic-bezier(.2,.9,.3,1),box-shadow .28s ease-out}
#mau-extras .ex-thumb.media > img,#mau-extras .ex-thumb.media > video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:15px;background:#1c1c1e}
#mau-extras .ex-thumb.media::after{content:'';position:absolute;inset:0;border-radius:15px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);pointer-events:none}
#mau-extras .ex-plain[hidden]{display:none}
#mau-extras .ex-icon{display:block;width:32px;height:32px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35))}
#mau-extras .ex-ext{font-size:13px;font-weight:700;color:#ebebf0;letter-spacing:.02em}
#mau-extras .ex-play{position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;background:rgba(0,0,0,.5);box-shadow:0 0 0 1px rgba(255,255,255,.25)}
#mau-extras .ex-play::after{content:'';position:absolute;left:9.5px;top:7px;border-left:7px solid #fff;border-top:5px solid transparent;border-bottom:5px solid transparent}
#mau-extras .ex-card:hover .ex-thumb{transform:translateY(-3px) scale(1.04);box-shadow:0 14px 28px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.14)}
#mau-extras .ex-card:active .ex-thumb{transform:scale(.95);transition-duration:.1s}
#mau-extras .ex-name{margin-top:7px;max-width:74px;font-size:11.5px;line-height:14px;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mau-extras .ex-name.dim{color:#8e8e93;font-weight:500}
#mau-extras .ex-meta{margin-top:1px;font-size:10.5px;line-height:13px;color:#8e8e93;white-space:nowrap}
#mau-extras .ex-x{position:absolute;top:-7px;right:-7px;width:20px;height:20px;border-radius:50%;background:#48484a !important;box-shadow:0 2px 8px rgba(0,0,0,.55);opacity:0;transform:scale(.6);transition:opacity .15s,transform .22s cubic-bezier(.2,1.3,.35,1)}
#mau-extras .ex-x::before,#mau-extras .ex-x::after{content:'';position:absolute;left:5.5px;top:9.25px;width:9px;height:1.6px;border-radius:1px;background:#fff;transform:rotate(45deg)}
#mau-extras .ex-x::after{transform:rotate(-45deg)}
#mau-extras .ex-card:hover .ex-x{opacity:1;transform:none}
#mau-extras .ex-x:hover{background:#636366 !important}
@keyframes ex-in{0%{opacity:0;transform:translateY(14px) scale(.6)}55%{opacity:1}}
@keyframes ex-out{to{opacity:0;transform:scale(.55)}}
@media (prefers-reduced-motion: reduce){#mau-extras .ex-card.new{animation:none}}
/* V3: the files as a fan of cards, what you can do with them on the right */
#mau-extras .ex-fan{position:absolute;left:0;top:0;width:330px;height:188px}
#mau-extras .ex-fan .ex-card{position:absolute;left:94px;top:14px;width:118px;height:152px;padding:0;transform-origin:50% 100%;transform:rotate(var(--r));transition:transform .28s cubic-bezier(.2,.9,.3,1)}
#mau-extras .ex-fan .ex-card:hover{transform:rotate(var(--r)) translateY(-8px)}
#mau-extras .ex-fan .ex-thumb{width:100%;height:100%;border-radius:16px;background:#1a1a1e;box-shadow:0 10px 24px rgba(0,0,0,.65),inset 0 0 0 1px rgba(255,255,255,.14)}
#mau-extras .ex-fan .ex-card:hover .ex-thumb{transform:none}
#mau-extras .ex-fan .ex-thumb.media > img,#mau-extras .ex-fan .ex-thumb.media > video,#mau-extras .ex-fan .ex-thumb.media::after{border-radius:16px}
#mau-extras .ex-fan .ex-icon{width:44px;height:44px}
#mau-extras .ex-fan .ex-ext{font:500 15px "JetBrains Mono",Consolas,monospace;color:rgba(255,255,255,.85)}
#mau-extras .ex-fan .ex-name{position:absolute;left:0;right:0;bottom:0;max-width:none;margin:0;padding:18px 9px 8px;border-radius:0 0 16px 16px;background:linear-gradient(180deg,transparent,rgba(0,0,0,.72));font-size:11.5px;opacity:0;transition:opacity .15s}
#mau-extras .ex-fan .ex-card:hover .ex-name{opacity:1}
#mau-extras .ex-fan .ex-x{top:6px;right:6px}
#mau-extras .ex-fan .ex-drop{position:absolute;left:94px;top:14px;width:118px;height:152px;border-radius:16px;border:1.5px dashed rgba(255,255,255,.28);display:flex;align-items:center;justify-content:center;font-size:12px;line-height:16px;font-weight:500;color:rgba(255,255,255,.65);text-align:center;transition:border-color .15s,background .15s}
#mau-extras.dragging .ex-drop{border-color:#fff;background:rgba(255,255,255,.08)}
#mau-extras .ex-side{position:absolute;left:344px;right:2px;top:6px}
#mau-extras .ex-count{display:block;font-size:32px;line-height:36px;font-weight:700;letter-spacing:-.03em}
#mau-extras .ex-size{display:block;margin-top:4px;font:400 12px "JetBrains Mono",Consolas,monospace;color:rgba(255,255,255,.72)}
#mau-extras .ex-sub{display:block;margin-top:6px;font-size:13px;line-height:18px;font-weight:500;color:rgba(255,255,255,.72)}
#mau-extras .ex-phone-big{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:46px;margin-top:14px;border-radius:14px;background:#fff!important;color:#000!important;font-size:14.5px;font-weight:700}
#mau-extras .ex-phone-big:hover{background:#e5e5ea!important}
#mau-extras .ex-phone-big svg{stroke:#000}
#mau-extras .ex-clear{display:block;width:100%;height:38px;margin-top:7px;border-radius:12px;background:rgba(255,255,255,.13)!important;font-size:13.5px;font-weight:600}
#mau-extras .ex-clear:hover{background:rgba(255,255,255,.2)!important}
#mau-extras video{width:100%;height:176px;object-fit:cover;border-radius:22px;transform:scaleX(-1);background:#0d0d10}`;
  document.head.appendChild(style);

  let trayFiles = [], trayError = '', fanAt = 0;
  root.addEventListener('wheel', e => { if (currentView !== 'tray' || trayFiles.length <= 4 || !e.target.closest('.ex-fan')) return; e.preventDefault(); const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (!d) return; fanAt = Math.max(0, Math.min(trayFiles.length - 4, fanAt + (d > 0 ? 1 : -1))); render(); }, { passive: false });
  async function loadTray() { const r = await api.trayGet(); if (r.ok) trayFiles = r.files; render(); }
  window.__mauTrayReload = loadTray;
  window.__mauTrayRender = () => render(); // Mau Drop (drop-ui.js) shows its phone page here
  window.__mauTrayClear = async () => { for (const f of [...trayFiles]) { const r = await api.trayRemove(f.path).catch(() => null); if (r?.ok) trayFiles = r.files; } render(); };
  window.__mauTrayCount = () => trayFiles.length;
  // the tray's cards (beta 57): what a file is, its size, a file:// address for its preview, and the drawn icons
  const seenTray = new Set();
  const extOf = name => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] || '').toUpperCase();
  const kindOf = name => /\.(jpe?g|png|gif|webp|bmp|avif|svg)$/i.test(name) ? 'image' : /\.(mp4|webm|mov|m4v)$/i.test(name) ? 'video' : 'file';
  const sizeOf = b => !b ? '' : b < 1e6 ? Math.max(1, Math.round(b / 1e3)) + ' kB' : (b / 1e6).toFixed(b < 1e7 ? 1 : 0).replace('.', window.__mauPrefs?.().lang === 'en' ? '.' : ',') + ' MB';
  const fileUrl = p => encodeURI('file:///' + String(p).replace(/\\/g, '/').replace(/^\/+/, '')).replace(/#/g, '%23').replace(/\?/g, '%3F');
  window.__mauFileUrl = fileUrl; window.__mauKindOf = kindOf;
  window.__mauThumbOf = p => trayFiles.find(f => f.path === p)?.thumb || ''; // drop-ui.js: its small pictures too
  const dropSvg = n => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="8" height="13" rx="2"/><path d="M11 18.5h2"/><path d="M8.6 5.4a5.6 5.6 0 0 1 6.8 0"/><path d="M6.4 3a9.4 9.4 0 0 1 11.2 0"/></svg>`;
  window.__mauDropSvg = dropSvg;
  function render() {
    if (currentView === 'tray') {
      if (window.__mauDropPanel?.(root)) return; // "Phone" is on: the QR code instead of the files (drop-ui.js)
      const n = trayFiles.length;
      const T = (nl, en) => window.__mauPrefs?.().lang === 'en' ? en : nl;
      // A fan of up to four cards with a real preview (photos and videos show themselves, other files their own Windows icon).
      // New ones spring in; one you take out shrinks away. More than four: scroll over the fan.
      const at = Math.max(0, Math.min(fanAt, Math.max(0, n - 4))), shown = trayFiles.map((f, i) => [f, i]).slice(at, at + 4);
      const total = trayFiles.reduce((sum, f) => sum + (f.size || 0), 0);
      const cards = shown.map(([f, i], pos) => {
        const kind = kindOf(f.name), fresh = !seenTray.has(f.path), url = fileUrl(f.path), deg = (pos - (shown.length - 1) / 2) * 16;
        // Windows' small preview when there is one (beta 133: whole photos and videos cost hundreds of MB), else the file itself
        const face = f.thumb ? `<img src="${esc(f.thumb)}" alt="" decoding="async" data-fallback>`
          : kind === 'image' ? `<img src="${esc(url)}" alt="" loading="lazy" decoding="async" data-fallback>`
          : kind === 'video' ? `<video src="${esc(url)}#t=0.4" muted preload="metadata" data-fallback></video>`
          : '';
        const icon = f.icon ? `<img class="ex-icon" src="${esc(f.icon)}" alt="">` : `<b class="ex-ext">${esc(extOf(f.name) || '?')}</b>`;
        return `<div class="ex-card${fresh ? ' new' : ''}" draggable="true" data-i="${i}" title="${esc(f.path)}" style="--k:${fresh ? pos : 0};--r:${deg}deg;z-index:${pos + 1}">
          <div class="ex-thumb${face ? ' media' : ''}">${face}<span class="ex-plain"${face ? ' hidden' : ''}>${icon}</span>
            ${kind === 'video' ? '<i class="ex-play"></i>' : ''}<button type="button" class="ex-x" data-x="${i}" title="${T('Uit de lade halen', 'Take out of the tray')}" aria-label="${T('Uit de lade halen', 'Take out of the tray')}"></button><span class="ex-name">${esc(f.name)}</span></div></div>`;
      }).join('');
      const toPhone = (nl, en) => window.__mauDrop ? `<button type="button" class="ex-phone-big" data-phone>${dropSvg(17)}${T(nl, en)}</button>` : '';
      root.innerHTML = n
        ? `<div class="ex-fan">${cards}</div><div class="ex-side"><b class="ex-count">${n === 1 ? T('1 bestand', '1 file') : T(n + ' bestanden', n + ' files')}</b><span class="ex-size">${esc(sizeOf(total))}${n > 4 ? ' · ' + T('scroll om te bladeren', 'scroll to browse') : ''}</span>${toPhone('Naar je telefoon', 'To your phone')}<button type="button" class="ex-clear" data-clear>${T('Wis alles', 'Clear all')}</button>${trayError ? `<p class="ex-hint" style="color:#ff6b6e">${esc(trayError)}</p>` : ''}</div>`
        : `<div class="ex-fan"><div class="ex-drop">${T('Sleep<br>hierheen', 'Drop<br>here')}</div></div><div class="ex-side"><b class="ex-count" style="font-size:25px;line-height:31px">${T('Sleep bestanden hierheen', 'Drop files here')}</b><span class="ex-sub">${T('Ze wachten hier tot je ze eruit sleept. Klik om te openen.', 'They wait here until you drag them out. Click to open.')}</span>${toPhone('Haal van je telefoon', 'Get from your phone')}</div>`;
      for (const f of trayFiles) seenTray.add(f.path);
      // a photo or video that cannot be shown (a format Chromium does not read, like HEIC): its Windows icon instead
      for (const m of root.querySelectorAll('[data-fallback]')) m.addEventListener('error', () => { m.remove(); m.parentElement?.querySelector('.ex-plain')?.removeAttribute('hidden'); }, { once: true });
      for (const el of root.querySelectorAll('.ex-card[data-i]')) {
        const f = trayFiles[Number(el.dataset.i)];
        el.addEventListener('dragstart', e => { e.preventDefault(); api.trayDrag(f.path); });
        el.addEventListener('click', async e => { if (e.target.closest('.ex-x')) return; const r = await api.trayOpen(f.path); trayError = r.ok ? '' : r.error; if (trayError) render(); });
      }
      root.querySelector('[data-clear]')?.addEventListener('click', () => { window.__mauChime?.('pop'); window.__mauTrayClear(); });
      for (const b of root.querySelectorAll('[data-phone]')) b.addEventListener('click', e => { e.stopPropagation(); window.__mauChime?.('pop'); window.__mauDrop?.show(true); });
      for (const x of root.querySelectorAll('[data-x]')) x.addEventListener('click', e => {
        e.stopPropagation();
        const card = x.closest('.ex-card'), f = trayFiles[Number(x.dataset.x)]; if (!f) return;
        card.classList.add('gone'); window.__mauChime?.('pop');
        setTimeout(async () => { const r = await api.trayRemove(f.path); if (r.ok) trayFiles = r.files; seenTray.delete(f.path); render(); }, 190);
      });
    } else if (currentView === 'mirror') {
      if (!root.querySelector('video')) {
        root.innerHTML = `<video autoplay muted playsinline></video><p class="ex-hint" id="ex-cam">Even checken voor je videogesprek · de camera stopt als je weggaat</p>`;
        startCamera();
      }
    } else root.innerHTML = '';
  }

  // ---------- quick mirror ----------
  let stream = null;
  async function startCamera() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 }, audio: false });
      if (currentView !== 'mirror') return stopCamera();
      const video = root.querySelector('video'); if (video) video.srcObject = stream;
      badge('mirror');
    } catch { const p = root.querySelector('#ex-cam'); if (p) p.textContent = 'Geen camera gevonden, of Windows geeft geen toegang (Instellingen → Privacy → Camera).'; }
  }
  function stopCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; }

  // ---------- views in the canvas island ----------
  // ---------- the basket: while you drag a file over the island, Mau walks under it with a basket ----------
  const basket = { on: false, seen: 0, x: null, y: null, vx: 0, caughtAt: -1e9, mouseX: null };
  window.__mauBasket = () => {
    const t = performance.now(), catching = t - basket.caughtAt < 700;
    if (basket.on && t - basket.seen > 180) basket.on = false; // the drag left the island or ended
    return { show: basket.on || catching, wobble: catching ? Math.sin((t - basket.caughtAt) / 45) * (1 - (t - basket.caughtAt) / 700) : 0, vx: basket.vx };
  };
  const baseExpanded = drawExpanded;
  // While you drag a file over the island: a big zone for each thing it can do, the one under your mouse lights up.
  // (Mail only when you signed in with Google.) They slide in, and shrink away after the catch.
  let zoneIn = -1e9, zoneOut = -1e9, wasOn = false;
  const dropT = (nl, en) => window.__mauPrefs?.().lang === 'en' ? en : nl;
  const DROP_ICONS = { mail: new Path2D('M5.5 5.5h13A2.500 2.500 0 0 1 21 8v8.500a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 16.500V8a2.500 2.500 0 0 1 2.500-2.500zM4 7.500l8 6 8-6'), tray: new Path2D('M3 13h5l1.5 3h5l1.5-3h5M5.5 5h13L21 13v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5z'), phone: new Path2D('M9.5 2.5h5a2.5 2.5 0 0 1 2.5 2.5v14a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 19V5a2.5 2.5 0 0 1 2.5-2.5zM11 18.5h2') };
  const dropZones = () => [...(window.__mauGoogle?.on?.send ? [{ id: 'mail', icon: 'mail', rgb: '234,67,53', title: dropT('Mail het', 'Mail it'), sub: dropT('Via je Gmail', 'With your Gmail') }] : []), { id: 'save', icon: 'tray', rgb: '239,123,55', title: dropT('Bewaar', 'Save'), sub: dropT('In je lade', 'In your tray') },
    ...(window.__mauDrop ? [{ id: 'phone', icon: 'phone', rgb: '122,75,224', title: dropT('Naar je telefoon', 'To your phone'), sub: dropT('Met een QR-code', 'With a QR code') }] : [])];
  const zoneAt = x => { const list = dropZones(), b = islandBounds; return list[Math.max(0, Math.min(list.length - 1, Math.floor((x - b.x) / b.width * list.length)))]?.id || 'save'; };
  function dropZone(t) {
    if (basket.on && !wasOn) zoneIn = t;
    if (!basket.on && wasOn) zoneOut = t;
    wasOn = basket.on;
    const k = basket.on ? Math.min(1, (t - zoneIn) / 260) : Math.max(0, 1 - (t - zoneOut) / 300);
    if (k <= 0) return false;
    const e = 1 - Math.pow(1 - k, 3), b = islandBounds, list = dropZones(), left = b.x + 24, width = b.width - 48, gap = 10, w = (width - gap * (list.length - 1)) / list.length, top = 44, h = Math.min(180, b.height - top - 24), over = zoneAt(basket.mouseX ?? b.x);
    ctx.save(); ctx.globalAlpha = e;
    list.forEach((z, i) => {
      const x = left + i * (w + gap), on = z.id === over, cx = x + w / 2, cy = top + h / 2;
      ctx.save(); ctx.beginPath(); ctx.roundRect(x, top, w, h, 22); ctx.fillStyle = on ? '#0a0a0b' : '#0d0d0f'; ctx.fill(); ctx.clip();
      if (on) { ctx.save(); ctx.translate(cx, top + h * 1.18); ctx.scale(w * 1.3, h * 1.1); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgb(${z.rgb})`); g.addColorStop(0.44, `rgba(${z.rgb},.34)`); g.addColorStop(0.74, `rgba(${z.rgb},0)`); ctx.fillStyle = g; ctx.fillRect(-1, -2, 2, 2); ctx.restore(); }
      ctx.restore();
      ctx.beginPath(); ctx.roundRect(x, top, w, h, 22); ctx.lineWidth = on ? 2 : 1; ctx.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,.09)'; ctx.stroke();
      ctx.save(); ctx.translate(cx - 13.5, cy - 34); ctx.scale(27 / 24, 27 / 24); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(DROP_ICONS[z.icon]); ctx.restore();
      text(z.title, cx, cy + 16, 16, '#ffffff', 700, 'center');
      text(z.sub, cx, cy + 34, 12, 'rgba(255,255,255,.75)', 500, 'center');
    });
    ctx.restore();
    return true;
  }
  drawExpanded = function (alpha) {
    if (!VIEWS.includes(currentView)) return baseExpanded(alpha);
    const area = contentRect(), t = performance.now();
    if (currentView === 'tray') {
      const phone = window.__mauDrop?.open?.();
      window.__mauTintIsland = phone ? '#0a84ff' : '#ffffff'; window.__mauTintAt = t; window.__mauTintStrength = phone ? 1 : 0.28; window.__mauTintTall = phone ? 1 : 0.8;
    }
    if (basket.on && t - basket.seen > 180) basket.on = false; // no more dragover: the drag left or ended
    if (currentView === 'tray') dropZone(t);
    drawHeader(alpha);
    if (currentView === 'tray' && incoming && t - basket.caughtAt < INCOMING_MS) drawIncoming(area, t - basket.caughtAt);
  };
  // After a drop: a card in the middle. The file drops in with a bounce, a bar fills up, then a check pops.
  const INCOMING_MS = 1500;
  let incoming = null;
  window.__mauDragging = () => basket.on;
  window.__mauTestDrop = (names, paths) => { incoming = { names, chimed: false }; if (paths?.[0] && kindOf(paths[0]) === 'image') { incoming.img = new Image(); incoming.img.src = fileUrl(paths[0]); } basket.caughtAt = performance.now(); }; // for test mode / videos
  function drawIncoming(area, k) {
    const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3), back = t => { t = Math.max(0, Math.min(1, t)); return 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2); };
    const out = Math.max(0, Math.min(1, (INCOMING_MS - k) / 220)), appear = back(k / 260), W = 300, H = 92;
    const cx = area.x + area.width / 2, cy = area.y + area.height / 2 - 18, x = cx - W / 2, y = cy - H / 2;
    ctx.save(); ctx.globalAlpha = out; ctx.translate(cx, cy); ctx.scale(0.85 + 0.15 * appear, 0.85 + 0.15 * appear); ctx.translate(-cx, -cy);
    ctx.beginPath(); ctx.roundRect(x, y, W, H, 20); ctx.fillStyle = '#1c1c1e'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24; ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.2; ctx.stroke();
    // the file: drops from above and bounces
    const drop = ease(k / 380), bounce = k > 380 && k < 640 ? Math.sin((k - 380) / 260 * Math.PI) * 6 : 0;
    const fx = x + 26, fy = y + 18 - (1 - drop) * 70 - bounce, fw = 40, fh = 52;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip();
    const pic = incoming.img?.complete && incoming.img.naturalWidth ? incoming.img : null, ico = !pic && incoming.icon?.complete && incoming.icon.naturalWidth ? incoming.icon : null;
    if (pic || ico) { // its own picture, in a rounded square that drops in like the paper did
      const s = 50, px = fx - 5, py = fy + 1; ctx.save(); ctx.beginPath(); ctx.roundRect(px, py, s, s, 12); ctx.fillStyle = '#2c2c2e'; ctx.fill(); ctx.clip();
      if (pic) { const r = Math.max(s / pic.naturalWidth, s / pic.naturalHeight), w2 = pic.naturalWidth * r, h2 = pic.naturalHeight * r; ctx.drawImage(pic, px + (s - w2) / 2, py + (s - h2) / 2, w2, h2); }
      else ctx.drawImage(ico, px + 9, py + 9, 32, 32);
      ctx.restore(); ctx.save(); ctx.beginPath(); ctx.roundRect(px + 0.5, py + 0.5, s - 1, s - 1, 11.5); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.stroke(); ctx.restore();
    } else {
    ctx.fillStyle = '#f4f7f2'; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + fw - 12, fy); ctx.lineTo(fx + fw, fy + 12); ctx.lineTo(fx + fw, fy + fh); ctx.lineTo(fx, fy + fh); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9d4cf'; ctx.beginPath(); ctx.moveTo(fx + fw - 12, fy); ctx.lineTo(fx + fw - 12, fy + 12); ctx.lineTo(fx + fw, fy + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9fb0a9'; for (let i = 0; i < 3; i++) ctx.fillRect(fx + 8, fy + 22 + i * 8, fw - 16 - (i === 2 ? 8 : 0), 3);
    }
    ctx.restore();
    // name + bar + check
    const names = incoming.names, label = names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
    text(label, x + 84, y + 34, 13, '#f4f7f2', 700, 'left', W - 104);
    const fill = ease((k - 300) / 650), bx = x + 84, by = y + 50, bw = W - 108;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 6, 3); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill();
    if (fill > 0) { ctx.beginPath(); ctx.roundRect(bx, by, Math.max(6, bw * fill), 6, 3); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    const done = k > 980;
    if (done) {
      const p = back((k - 980) / 220); ctx.save(); ctx.translate(bx + 10, by + 26); ctx.scale(p, p);
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fillStyle = '#30d158'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-1, 3); ctx.lineTo(4.5, -3.5); ctx.stroke(); ctx.restore();
      text('In je lade', bx + 26, by + 30, 11.5, '#30d158', 700);
      if (!incoming.chimed) { incoming.chimed = true; tone(880, 1320, 0.09, 0.016); }
    } else text(names.length > 1 ? `${names.length} bestanden…` : 'Bezig…', bx, by + 30, 11, '#8e8e93', 600);
    ctx.restore();
  }
  let shownView = null;
  function position() {
    try {
      const show = VIEWS.includes(currentView) && mode === 'expanded' && visual.width > 500 && visual.height > Math.min(targetHeight() - 30, 150);
      // While a file is dragged over the island, the whole island is the drop zone (canvas), so the page hides.
      const display = show && !(currentView === 'tray' && (basket.on || (incoming && performance.now() - basket.caughtAt < INCOMING_MS - 120))) ? 'block' : 'none';
      if (root.style.display !== display) root.style.display = display; // only write when it changes (runs every frame)
      if (show) window.__mauPage.place(root, contentRect());
      const now = show ? currentView : null;
      if (now !== shownView) { shownView = now; if (now !== 'mirror') stopCamera(); if (now === 'tray') loadTray(); else render(); }
    } catch (error) {
      // (beta 133) one error used to end this loop for good: the tray stayed on the screen after the island closed (Franklin)
      root.style.display = 'none'; shownView = null; console.error('tray page', error);
    } finally { requestAnimationFrame(position); }
  }
  requestAnimationFrame(position);
  canvas.addEventListener('click', event => {
    for (const [key, view] of [['trayApp', 'tray'], ['mirrorApp', 'mirror'], ['settingsApp', 'settings']]) {
      if (inside(event.clientX, event.clientY, hit[key])) { event.preventDefault(); event.stopImmediatePropagation(); setView(view); return; }
    }
  }, true);

  // ---------- drop files on the island ----------
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragover', e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; root.classList.add('dragging');
    if (!basket.on) window.__mauFeel?.('surprised', 500);
    basket.on = true; basket.seen = performance.now(); basket.mouseX = e.clientX;
    if (currentView !== 'tray' || mode !== 'expanded') setView('tray');
  });
  window.addEventListener('dragleave', () => root.classList.remove('dragging'));
  window.addEventListener('drop', async e => {
    root.classList.remove('dragging');
    if (!hasFiles(e)) return;
    e.preventDefault();
    const wanted = zoneAt(e.clientX);
    basket.on = false; basket.caughtAt = performance.now(); // catch!
    const paths = [...e.dataTransfer.files].map(f => api.pathForFile(f)).filter(Boolean);
    if (!paths.length) return;
    if (wanted === 'mail') { basket.caughtAt = -1e9; window.__mauMailFiles?.(paths); return; } // who it goes to: the Mail page asks, nothing leaves before you press Send
    incoming = { names: paths.map(p => p.split(/[\\/]/).pop()), chimed: false };
    if (kindOf(paths[0]) === 'image') { incoming.img = new Image(); incoming.img.src = fileUrl(paths[0]); }
    const r = await api.trayAdd(paths); if (r.ok) { trayFiles = r.files; trayError = ''; } else trayError = r.error;
    const first = r.ok && r.files.find(f => f.path === paths[0]); if (first?.icon && incoming) { incoming.icon = new Image(); incoming.icon.src = first.icon; }
    render(); window.__mauCheer?.(); badge('tray:' + trayFiles.length);
    if (wanted === 'phone' && r.ok) window.__mauDrop?.show(true); // (what is in the tray goes to your phone: the code to scan)
  });

  // ---------- messages in the medium island (volume, battery) ----------
  let hud = null;
  window.__mauFlash = (text, ms) => flash(text, ms); // short message in the small island (also used by swipe)
  window.__mauFlashClear = () => { hud = null; clearTimeout(flash.later); clearTimeout(flash.timer); }; // e.g. "Installing update…" takes over
  function flash(text, ms = 1600) {
    // Right after start Mochi is still saying hi in the middle of the island: a message then ran
    // straight through him (the battery check fires at start). Wait until the hello is over.
    if (!introFinished || window.__mauHelloBusy?.()) { clearTimeout(flash.later); flash.later = setTimeout(() => flash(text, ms), 400); return; }
    hud = { text, until: performance.now() + ms };
    if (mode === 'rest' && introFinished) setMode('compact', false);
    clearTimeout(flash.timer); flash.timer = setTimeout(() => { hud = null; window.__mauSettleSize?.(); }, ms + 50);
  }
  const baseMessage = window.__mauCompactMessage;
  window.__mauCompactMessage = () => (hud && performance.now() < hud.until ? hud.text : '') || baseMessage?.() || '';

  // Volume bar: "🔊 ▮▮▮▮▮▮▯▯▯▯ 62%"
  let firstVolume = true;
  api.onVolume(({ level, muted }) => {
    // the volume block on the home screen. While you slide it in the island, Windows' own reports come in a little late
    // with an older level and pulled the knob back for a moment (a user's video: "the volume slider is slightly buggy"):
    // the island keeps its own value until you let go
    if (performance.now() >= (window.__mauVolumeQuietUntil || 0)) window.__mauSysVolume = { level, muted };
    if (firstVolume) { firstVolume = false; return; } // the first report is just the starting value
    if (prefs().volumeHud === false || performance.now() < (window.__mauVolumeQuietUntil || 0)) return; // not while you slide it in the island
    window.__mauNotice('volume', { flash: muted ? '🔇 Geluid uit' : volumeText(level), title: muted ? infoT('Geluid uit', 'Muted') : 'Volume', body: muted ? '' : `${level}%`, right: muted ? '' : `${level}%` });
  });
  const volumeText = level => { const blocks = Math.round(level / 10); return `${level > 60 ? '🔊' : level > 20 ? '🔉' : '🔈'} ${'▮'.repeat(blocks)}${'▯'.repeat(10 - blocks)} ${level}%`; };

  // Scroll up or down on the small island to change the PC's volume (a customer's idea); Mochi's eyes stretch into the bar
  // (ai-monitor-ui.js drawVolume). Up and down only: sideways on a song is already next / previous (spotify-ui.js).
  // 1% per 50 px, so a mouse notch is 2% (like Windows' own steps) and a touchpad glides.
  let wheelRest = 0, wheelSetAt = 0, wheelLast = null;
  window.addEventListener('wheel', e => {
    if (mode === 'expanded' || !introFinished || !inside(e.clientX, e.clientY, islandBounds)) return;
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    e.preventDefault();
    // scrolling is not "resting on it": the island stays small instead of opening. (beta 110) On every wheel event, not only
    // on a whole step: a touchpad sends many small ones, and in between the island still opened under a slow scroll (Mira).
    hoverStartedAt = performance.now();
    wheelRest += -e.deltaY * (e.deltaMode === 1 ? 33 : 1); // (lines instead of pixels on some mice)
    const steps = Math.trunc(wheelRest / 50); if (!steps) return;
    wheelRest -= steps * 50;
    const now = performance.now(), sys = window.__mauSysVolume || { level: 50, muted: false };
    const level = Math.max(0, Math.min(100, Math.round((sys.muted ? 0 : sys.level) + steps)));
    window.__mauVolumeQuietUntil = now + 1500; window.__mauSysVolume = { level, muted: false }; // Windows' own report comes later
    flash(volumeText(level), 1400);
    clearTimeout(wheelLast);
    if (now - wheelSetAt > 50) { wheelSetAt = now; api.volumeSet?.(level)?.catch?.(() => {}); }
    wheelLast = setTimeout(() => api.volumeSet?.(level)?.catch?.(() => {}), 80); // the last notch always lands
  }, { passive: false });

  // Battery of this laptop
  const warned = new Set();
  navigator.getBattery?.().then(battery => {
    const check = () => {
      if (prefs().batteryWarn === false || battery.charging) { if (battery.charging) warned.clear(); return; }
      const pct = Math.round(battery.level * 100);
      for (const at of [20, 10]) {
        if (pct <= at && !warned.has(at)) {
          warned.add(at); window.__mauNotice('battery', { title: infoT(`Nog ${pct}% batterij`, `Only ${pct}% battery left`), body: infoT('Sluit je lader aan!', 'Plug in your charger!') });
          window.__mauFeel?.('surprised', 1500);
        }
      }
    };
    battery.addEventListener('levelchange', check); battery.addEventListener('chargingchange', check); check();
  }).catch(() => {});

  // Bluetooth devices (headphones, mouse): warn once a day when one is low
  api.onBluetooth(({ devices }) => {
    window.__mauBluetooth = devices;
    if (prefs().batteryWarn === false) return;
    for (const d of devices) {
      const key = 'mau:bt-warned:' + d.name + ':' + new Date().toDateString();
      if (d.battery <= 20 && !localStorage.getItem(key)) {
        localStorage.setItem(key, '1'); window.__mauNotice('headphones', { title: infoT(`${d.name} is bijna leeg`, `${d.name} is almost empty`), body: infoT(`Nog ${d.battery}% batterij.`, `${d.battery}% battery left.`) });
      }
    }
  });

  // ---------- the weather on Home, the warning before your next event ----------
  let weather = null, nextEvent = null;
  const ICONS = c => c === 0 ? '☀' : c <= 3 ? '⛅' : c <= 48 ? '🌫' : c <= 67 ? '🌧' : c <= 77 ? '❄' : c <= 82 ? '🌦' : '⛈';
  async function refreshInfo() {
    try { const w = await api.weatherNow(); weather = w.ok ? w.weather : null; } catch {}
    try { const c = await api.calendarNext(); nextEvent = c.ok ? c.next : null; } catch {}
  }
  refreshInfo(); setInterval(refreshInfo, 10 * 60000);
  window.__mauRefreshInfo = refreshInfo;
  const infoT = (nl, en) => window.__mauPrefs?.().lang === 'en' ? en : nl;
  // (beta 80) Home shows only the temperature, next to the Wi-Fi signs (beta 79 wrote "9° Amsterdam" over them)
  window.__mauHomeWeather = () => (weather ? `${weather.code === 0 && !weather.day ? '🌙' : ICONS(weather.code)} ${weather.temp}°` : '');
  setInterval(() => { // 10 minutes before your next event, on every page (it used to sit in the drawing of Home)
    if (!nextEvent || nextEvent.allDay || Math.round((nextEvent.start - Date.now()) / 60000) !== 10 || warned.has('cal' + nextEvent.start)) return;
    warned.add('cal' + nextEvent.start);
    const title = nextEvent.title || infoT('Afspraak', 'Event');
    window.__mauNotice('calendar', { title: infoT('Over 10 minuten', 'In 10 minutes'), body: title, open: () => window.__mauGo?.('agenda') });
  }, 20000);

  // ---------- the sound wave: how loud this PC plays right now ----------
  // (beta 80, customers report lag when they open a video or Spotify) It used to listen with a hidden screen recording
  // (getDisplayMedia, loopback): every song start made the whole PC hitch, measured up to 61 ms on a fast PC, none without it.
  // Now Windows' own meter (media-session.ps1, 10 times a second while music plays): the loudness is real, the bars are
  // shaped from it.
  const BARS = 18;
  const audio = { levels: new Array(BARS).fill(0), peak: 0, peakAt: 0, meterOn: false, doneAt: 0 };
  api.onMusicPeak?.(v => { audio.peak = Number(v) || 0; audio.peakAt = performance.now(); });
  setInterval(() => {
    const playing = Boolean(spotifyConnected && spotifyState.is_playing);
    if (playing !== audio.meterOn) { audio.meterOn = playing; audio.peakAt = 0; api.musicMeter?.(playing); if (!playing) audio.levels.fill(0); }
    window.__mauAudioLevels?.(); // keeps __mauHearing fresh when no wave is on screen
  }, 1000);
  // Levels 0..1 per bar, or null when the meter is not running (then the visualizers show their calm made-up dance).
  // (a user's wave stood still: Windows' meter can follow the volume, so on a low volume the music looked like silence. The bars now follow what is loud right now, however soft that is.)
  let loudPeak = 0.02;
  window.__mauAudioLevels = () => {
    const t = performance.now();
    if (!audio.meterOn || t - audio.peakAt > 1500) { window.__mauHearing = false; return null; }
    if (t - audio.doneAt < 12) return audio.levels; // (several visualizers in one frame)
    loudPeak = Math.max(audio.peak, loudPeak * Math.pow(0.7, Math.min(0.25, (t - audio.doneAt) / 1000)), 0.004); // (half as loud after about 2 s: turn the volume down, or a soft part comes, and the bars are back soon)
    audio.doneAt = t;
    // Real silence on this PC (e.g. the music plays on your phone): the bars settle flat.
    window.__mauHearing = audio.peak > 0.0008;
    if (!window.__mauHearing) { for (let i = 0; i < BARS; i++) audio.levels[i] *= 0.8; return audio.levels; }
    const overall = Math.min(1, Math.pow(audio.peak / loudPeak, 1.4) * 1.1), s = t / 1000;
    for (let i = 0; i < BARS; i++) {
      const v = overall * (0.45 + 0.55 * Math.abs(Math.sin(s * (2.3 + i * 0.31) + i * 1.9))) * (1 - i / BARS * 0.3);
      audio.levels[i] += (v - audio.levels[i]) * (v > audio.levels[i] ? 0.55 : 0.2); // quick up, smooth down
    }
    return audio.levels;
  };

  // ---------- album colour (soft, readable version of the cover's main colour) ----------
  let colourFor = '';
  setInterval(() => {
    const url = spotifyState.track?.image_url || '';
    if (url === colourFor) return; colourFor = url;
    if (!url) { window.__mauAlbumColour = null; return; }
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 12, 12);
        const d = x.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); const w = 1 + sat / 16; r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; n += w; }
        [r, g, b] = [r / n, g / n, b / n];
        const boost = 200 / Math.max(60, Math.max(r, g, b)); // bright enough on black
        window.__mauAlbumColour = `rgb(${[r, g, b].map(v => Math.min(255, Math.round(v * boost))).join(',')})`;
      } catch { window.__mauAlbumColour = null; }
    };
    img.src = url;
  }, 1000);
})();
