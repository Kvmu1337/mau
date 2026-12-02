'use strict';
// Smoother first moments (users said Mau felt laggy). The island's font, Inter, is a variable font with optical
// sizes: the first time a size and weight is used, the browser builds that font instance, and the first time the island
// opened that cost a stutter of a few hundred milliseconds on a slower laptop (measured: one frame of 217 ms, 123 ms of it
// in measureText). So Mau builds the ones the island uses ahead, one at a time, only while the island rests and your
// mouse is somewhere else (building them all at once made the island freeze for seconds on a slow PC).
(function warmup() {
  const INTER = 'Inter, "Segoe UI", sans-serif';
  const USED = [[500, 12], [700, 12], [400, 12], [500, 10], [500, 12], [600, 11], [600, 13], [600, 15], [700, 12], [700, 13], [700, 16], [700, 26], [700, 28]]; // Home, music, Claude (measured)
  const MORE = [[400, 10], [400, 11], [400, 13], [400, 14], [500, 11], [500, 13], [500, 14], [600, 10], [600, 12], [600, 14], [600, 16], [600, 18],
    [700, 10], [700, 11], [700, 14], [700, 15], [700, 18], [700, 20], [700, 22], [700, 24], [700, 34], [800, 13], [800, 16], [800, 28]]; // the other pages
  const sample = 'Mau 0123456789:· Claude Music Focus AM PM %';
  const c = document.createElement('canvas').getContext('2d');
  const fontJob = f => () => { c.font = f; c.measureText(sample); };
  // the date and the time at the top of Home: the first date format in a language loads that language's month and day
  // names (54 ms of the first opening on a slow PC); i18n-ui.js keeps the formatter once it exists
  const dateJob = () => { const d = new Date(), en = window.__mauPrefs?.().lang === 'en';
    d.toLocaleDateString(en ? 'en-GB' : 'nl-NL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    d.toLocaleTimeString(...(window.__mauTimeArgs?.() || ['nl-NL', { hour: '2-digit', minute: '2-digit' }])); };
  const jobs = [dateJob, ...[...USED, ...MORE].map(([w, s]) => fontJob(`${w} ${s}px ${INTER}`))];
  const calm = () => { try { return mode === 'rest' && !transition && !(pointer.known && pointer.y < 120); } catch { return false; } };
  function step() {
    if (!jobs.length) return;
    if (calm()) { try { jobs.shift()(); } catch {} }
    setTimeout(step, 150);
  }
  // after the startup animation, and only once the font file itself is there
  const start = () => setTimeout(step, 3000);
  if (document.fonts?.load) Promise.all([document.fonts.load('600 16px Inter'), document.fonts.ready]).then(start, start); else start();
})();
