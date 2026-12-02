'use strict';
// Song lyrics in the island (a user's idea, lyrics-main.cjs fetches them from LRCLIB). The small island shows the line
// that is sung right now, between the cover and the sound wave (Mochi's eyes come back between lines); the music page
// shows the line before, this one and the next. Only songs with timed lyrics; Settings → Algemeen → Songteksten.
(function lyrics() {
  const api = window.mau;
  if (!api?.lyricsGet) return;
  const LEAD = 250;              // show a line a little before it is sung (it slides in)
  const SWAP = 420;              // how long a new line takes to roll in (the old one rolls out at the same time)
  const FONT = '600 13px Inter, "Segoe UI", sans-serif'; // the small island's line (ai-monitor-ui.js draws it)
  let song = '', lines = [], index = -1, gap = false, changedAt = 0, previous = null, widest = 0;
  // Skipping to another song: the old line rolls away and the island keeps its size while the new song's lyrics are
  // asked for (up to HOLD ms), then it grows or shrinks once. Before, it went narrow and wide again (a user: "it glitches").
  const HOLD = 2500;
  let holdUntil = 0, loading = false;
  const measure = document.createElement('canvas').getContext('2d');
  // a soft roll: quick at the start, gently settling (like iOS)
  const ease = k => 1 - Math.pow(1 - k, 4);
  const on = () => window.__mauPrefs?.().lyrics !== false;
  const position = () => Math.min(spotifyState.duration_ms || Infinity,
    (spotifyState.progress_ms || 0) + (spotifyState.is_playing ? performance.now() - spotifySyncAt : 0));

  // What Windows says plays is often a video title: "Artist - Song (Official Video)" from a channel. Clean it up a bit.
  function query(track) {
    let title = String(track.name || ''), artist = String(track.artist || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
    title = title.replace(/\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|hd|4k|mv|remaster(ed)?)\b[^)\]]*[)\]]/gi, '').trim();
    const dash = /^(.+?)\s+[-–—]\s+(.+)$/.exec(title);
    if (dash) {
      if (artist && dash[1].toLowerCase() === artist.toLowerCase()) title = dash[2];
      else if (!artist || !title.toLowerCase().includes(artist.toLowerCase())) { artist = dash[1]; title = dash[2]; }
    }
    return { title, artist, duration: (spotifyState.duration_ms || 0) / 1000 };
  }

  async function load(track, key) {
    loading = true;
    const q = query(track);
    if (!q.title || !q.artist) { loading = false; return; }
    const r = await api.lyricsGet(q).catch(() => null);
    if (song !== key) return; // the song changed while we asked
    loading = false;
    lines = (r?.lines || []).filter(l => typeof l.t === 'number');
    window.__mauPack?.keep(q.title, q.artist, ...lines.map(l => l.text)); // (a song's words stay its own: lang-pack.js)
    // how wide the small island must be for this song: room for its longest line (so no line shrinks or is cut)
    measure.font = FONT; widest = lines.reduce((m, l) => Math.max(m, l.text ? measure.measureText(l.text).width : 0), 0);
    if (lines.length) window.__mauSettleSize?.();
  }

  // every frame: which song, which line
  function tick() {
    const track = spotifyState.track, key = track ? `${track.name}|${track.artist}` : '';
    if (key !== song) {
      const had = lines.length > 0 && on();
      if (had) { previous = current(); changedAt = performance.now(); holdUntil = performance.now() + HOLD; } // the old line rolls out
      song = key; lines = []; index = -1; gap = false; loading = false;
      if (!had) widest = 0;
      if (key && on()) load(track, key);
    }
    if (!lines.length) return;
    const pos = position() + LEAD;
    let i = -1;
    for (let k = 0; k < lines.length; k++) { if (lines[k].t <= pos) i = k; else break; }
    // a long instrumental part after a line: let the line go (Mochi's eyes come back)
    let g = false;
    if (i >= 0) { const since = pos - lines[i].t, next = lines[i + 1]; g = next ? next.t - lines[i].t > 14000 && since > 9000 : since > 8000; }
    if (i !== index || g !== gap) { previous = current(); index = i; gap = g; changedAt = performance.now(); }
  }
  function current() { const l = !gap && lines[index]; return l && l.text ? l.text : null; }

  // Word by word (Settings → Music, a founder's wish; off by default): LRCLIB times lines, not words, so the words of the
  // line light up one after the other while it is sung (about 0.42 s a word, never past the next line), like karaoke.
  // How far along the line is, 0 → 1, or null when it is off.
  const wordsOn = () => window.__mauPrefs?.().lyricsWords === true;
  function lit() {
    if (!wordsOn() || gap || index < 0) return null;
    const l = lines[index]; if (!l || !l.text) return null;
    const next = lines[index + 1], words = l.text.split(/\s+/).filter(Boolean).length;
    const span = Math.max(400, Math.min(next ? next.t - l.t - 150 : 4000, words * 420 + 300));
    return Math.max(0, Math.min(1, (position() - l.t) / span));
  }
  // Draws s from x (left aligned, the caller's font) with the first `at` words bright and the rest dim; the word being sung
  // brightens as it goes. (beta 121) Inside the language pack's raw(): one word alone ("home", "stop") was translated.
  window.__mauSongText = draw => (window.__mauPack?.raw ? window.__mauPack.raw(draw) : draw());
  window.__mauLitText = (s, x, y, at, dim = 0.38) => window.__mauSongText(() => {
    const words = String(s).split(' '), space = ctx.measureText(' ').width, base = ctx.globalAlpha;
    let cx = x, i = 0;
    for (const w of words) {
      if (w) { const a = i < Math.floor(at) ? 1 : i === Math.floor(at) ? dim + (1 - dim) * (at - i) : dim; ctx.globalAlpha = base * a; ctx.fillText(w, cx, y); i++; }
      cx += ctx.measureText(w).width + space;
    }
    ctx.globalAlpha = base;
  });
  const count = s => String(s || '').split(/\s+/).filter(Boolean).length;

  // (beta 107) The line follows the island's own frames: a founder saw the lyrics lag on the small island. Only the 400 ms
  // timer below moved to the next line, and Windows slows timers down in a window that does little (the small island).
  let tickedAt = -1e9;
  const fresh = () => { const t = performance.now(); if (t - tickedAt > 40) { tickedAt = t; tick(); } };

  window.__mauLyrics = Object.freeze({
    tick,
    /** This song has timed lyrics (and lyrics are on). */
    has: () => on() && Boolean(spotifyState.track) && (lines.length > 0 || (loading && performance.now() < holdUntil)),
    /** For the small island: the line now and the one sliding away, k = 0 → 1 during the slide. */
    now: () => {
      if (!on()) return null;
      fresh();
      const k = Math.min(1, (performance.now() - changedAt) / SWAP);
      if (!lines.length) return loading && performance.now() < holdUntil ? { text: null, previous: k < 1 ? previous : null, k: ease(k), font: FONT } : null;
      const f = lit();
      return { text: current(), previous: k < 1 ? previous : null, k: ease(k), font: FONT, lit: f == null ? null : f * count(current()) }; // lit: words sung so far
    },
    /** How wide the small island should be for this song (its longest line, between 340 and 500). */
    width: () => Math.round(Math.max(310, Math.min(410, widest + 140))), // shorter than before (a user: "the music pill is too long"); a longer line gets a smaller font; with room for the wave
    /** For the music page: the line before, this one and the next (text may be empty between parts). */
    around: () => {
      if (!on()) return null;
      fresh();
      if (!lines.length) return loading && performance.now() < holdUntil ? { before: '', now: '', next: '', k: 1 } : null;
      const k = Math.min(1, (performance.now() - changedAt) / SWAP), textAt = i => (lines[i] && lines[i].text) || '';
      if (index < 0) return { before: '', now: '', next: lines.find(l => l.text)?.text || '', k: 1 };
      const f = lit();
      return { before: textAt(index - 1), now: current() || '', next: textAt(index + 1), k: ease(k), lit: f == null ? null : f * count(current()) };
    },
  });

  // Windows says another song plays (media-main.cjs): ask right away instead of waiting for the next 4 s check
  let asking = false;
  window.mau?.onMusicChanged?.(async () => { if (asking) return; asking = true; try { await refreshSpotify(); } catch {} finally { asking = false; } tick(); });

  setInterval(tick, 400); // also while another page is open, so the next song's lyrics are ready
})();
