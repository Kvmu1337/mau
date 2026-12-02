'use strict';
// The icons of Mau's own notifications, for the island (notify-ui.js), the card (notice.html) and Settings.
window.TC_NOTICE_ICONS = {
  ai: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
  ask: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.8 2.1c-.8.5-1.3 1-1.3 1.9M12 17h.01"/>',
  check: '<path d="M5 13l4.5 4.5L19 7"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13.5" rx="2.5"/><path d="m4 7.5 8 6 8-6"/>',
  warn: '<path d="M12 4 2.5 20h19zM12 10v5M12 18h.01"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/>',
  skip: '<path d="M5 5v14l10-7zM19 5v14"/>',
  speaker: '<path d="M4 10v4h3.5L12 18V6L7.5 10zM16 9a4 4 0 0 1 0 6"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  cal: '<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  bat: '<rect x="2" y="7" width="18" height="10" rx="2.5"/><path d="M22.5 11v2M5.5 10.5v3"/>',
  head: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="7" rx="2"/><rect x="16.5" y="14" width="4.5" height="7" rx="2"/>',
  shirt: '<path d="M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z"/>',
  medal: '<circle cx="12" cy="15" r="6"/><path d="M8 10 5 3h5l2 4 2-4h5l-3 7"/>',
  down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  key: '<rect x="3" y="7" width="18" height="11" rx="2.5"/><path d="M7 11h.01M11 11h.01M15 11h.01M8 15h8"/>',
  tuck: '<path d="M6 15l6-6 6 6"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8zM7.5 8.5h.01"/>',
  star: '<path d="m12 3 2.8 6 6.2.8-4.6 4.3 1.2 6.4L12 17.4l-5.6 3.1 1.2-6.4L3 9.8 9.2 9z"/>',
  heart: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  hint: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
};
// A message that comes before notify-ui.js has loaded waits here (it picks these up when it starts).
if (typeof document !== 'undefined' && !window.__mauNotice) window.__mauNotice = (...args) => { (window.__mauNoticeEarly ||= []).push(args); };
