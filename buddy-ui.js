// Grab Mochi out of the island: press on him and drag. Let go anywhere on the screen and buddy-main.cjs
// opens a little card next to him ("What do they mean here?", "Check my spelling"…).
// While he is out, the island hides its own Mochi (there is only one Mochi) and sends his face, with
// all his moods, to the buddy window. Dropping him back on the island just puts him home.
(() => {
  // out: Mochi is not in the island (carried or parked somewhere). dragging: the mouse button is still down.
  let down = null, out = false, dragging = false, swallowClick = false, lastFrame = 0;
  const box = 200, face = document.createElement('canvas'), fctx = face.getContext('2d');
  window.__mauCarried = () => out;
  // Only while dragging does the island keep the mouse (so letting go anywhere reaches us).
  // Once he is parked, the island goes back to normal and lets your clicks through.
  window.__mauDragging = () => dragging;
  window.__mauBuddyDrawing = false;

  // (on an open page you can also grab the little Mochi in the header)
  const onMochi = e => (hit.ghost && inside(e.clientX, e.clientY, hit.ghost)) || (mode === 'expanded' && hit.headEyes && inside(e.clientX, e.clientY, hit.headEyes));
  window.__mauOnMochi = onMochi;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || out || window.__mauAppsOff?.().has('buddy') || !onMochi(e)) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId }; warm();
  });
  // pointing at Mochi (or pressing him): his layer gets ready in the background (buddy-main.cjs), at most every 20 s
  let warmAt = 0;
  const warm = () => { const now = performance.now(); if (now - warmAt > 20000) { warmAt = now; window.mau.buddyWarm?.(); } };
  canvas.addEventListener('pointermove', e => {
    if (!down && !out && !window.__mauAppsOff?.().has('buddy') && onMochi(e)) warm();
    if (!down || out) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 14) return; // a small wiggle is still a poke
    out = true; dragging = true; swallowClick = true;
    try { canvas.setPointerCapture(down.id); } catch {}
    window.__mauFeel?.('happy', 1200);
    window.mau.buddyGrab({ lang: window.__mauPrefs?.().lang === 'en' ? 'en' : 'nl' });
  });
  const release = () => { // where he lands comes from Windows (the real cursor), see buddy-main.cjs
    if (!down) return;
    try { canvas.releasePointerCapture(down.id); } catch {}
    down = null;
    if (dragging) { dragging = false; window.mau.buddyDrop(); }
  };
  canvas.addEventListener('pointerup', release);
  // (losing the mouse is not letting go: once Mochi's layer is up it catches the release itself)
  // a drag is not a poke
  canvas.addEventListener('click', e => { if (swallowClick) { swallowClick = false; e.stopImmediatePropagation(); } }, true);

  window.mau.onBuddy?.((kind, data) => {
    if (kind === 'dropped') { if (down) { try { canvas.releasePointerCapture(down.id); } catch {} } down = null; dragging = false; }
    if (kind === 'home') { out = false; dragging = false; down = null; window.__mauFeel?.('happy', 900); }
    if (kind === 'out') { out = true; down = null; dragging = false; } // Mochi Plus: he works on the screen (there is only one Mochi)
    if (kind === 'collapse' && typeof setMode === 'function' && mode !== 'rest') setMode('rest', false); // fold the island away while he is out
    if (kind === 'mood' && data?.mood) window.__mauFeel?.(data.mood, Math.min(120000, +data.ms || 1000));
  });

  // Draw Mochi once more in a free corner of the canvas, copy him out, and put the corner back.
  // The screen only updates after this frame, so nobody ever sees it.
  // Two faces: the real Mochi while he is out (buddy layer), and the settings app's own Mochi, drawn from
  // the settings you are trying out (mau-fun.js) so nothing of the real one shows there.
  function sendFace(now) {
    requestAnimationFrame(sendFace);
    const forApp = window.__mauFaceForSettings;
    if (!(out || forApp) || now - lastFrame < (dragging ? 33 : 50)) return;
    lastFrame = now;
    if (out) window.mau.buddyFrame(drawFace(false));
    if (forApp) window.mau.settingsFrame?.(drawFace(true));
  }
  function drawFace(forApp) {
    const dpr = canvas.width / (canvas.clientWidth || canvas.width) || 1, px = Math.ceil(box * dpr);
    if (face.width !== px) { face.width = px; face.height = px; }
    const backup = ctx.getImageData(0, 0, px, px);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, px, px); ctx.restore();
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.__mauBuddyDrawing = forApp ? 'app' : true; // (the settings app's own Mochi stays the Mochi you set up; the buddy can be the glass orb)
    try { if (forApp) window.__mauDrawPreview(() => drawGhost(box / 2, box / 2 + 17, 112)); else drawGhost(box / 2, box / 2 + 17, 112); }
    finally { window.__mauBuddyDrawing = false; ctx.restore(); }
    fctx.clearRect(0, 0, px, px); fctx.drawImage(canvas, 0, 0, px, px, 0, 0, px, px);
    ctx.putImageData(backup, 0, 0);
    return face.toDataURL('image/png');
  }
  requestAnimationFrame(sendFace);
})();
