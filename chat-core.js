'use strict';
// The pieces of Mochi's chat that are pure logic (beta 128): the island loads this before chat-ui.js
// (window.__mauChatCore), and mochi-chats.cjs and the tests require it.
//   md(text)        the AI's answer as safe HTML: paragraphs, lists, **bold**, *italic*, # headings, `code`, code blocks
//                   with a copy button, key caps (Ctrl + C), and links that only ever go to http(s)
//   titleOf(list)   a chat's tab name: its first question, short
//   history(list)   the earlier turns that go along with a question (the newest, within a size)
//   nextScroll(…)   where the chat scrolls to after a change (the user: "you must see the bottom, not scroll down all the time")
//   atBottom(…)     whether you are at the newest message (else the ↓ button shows)
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.__mauChatCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
  const LINK = /https?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)\]]/g; // (on escaped text: no < > " ' can be in it)

  function md(text, { copy = 'Copy' } = {}) {
    const KEY = '(?:Windows|Win|Ctrl|Alt|Shift|Tab|Esc|Enter|Spatie|Space|Delete|Del|Backspace|PrtSc|F\\d{1,2}|[A-Z0-9])';
    const combo = new RegExp(`\\b(?:Windows|Win|Ctrl|Alt|Shift)(?:\\s*\\+\\s*${KEY})+\\b`, 'g'), onlyKeys = new RegExp(`^${KEY}(?:\\s*\\+\\s*${KEY})*$`);
    const WIN = '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="1" width="6.5" height="6.5" rx="1"/><rect x="8.5" y="1" width="6.5" height="6.5" rx="1"/><rect x="1" y="8.5" width="6.5" height="6.5" rx="1"/><rect x="8.5" y="8.5" width="6.5" height="6.5" rx="1"/></svg>';
    const caps = c => `<span class="cr-keys">${c.split(/\s*\+\s*/).map(k => `<kbd class="cr-key">${/^win/i.test(k) ? WIN + 'Win' : k}</kbd>`).join('')}</span>`;
    const link = (url, label) => `<a href="#" class="cr-link" data-link="${url}" title="${url}">${label}</a>`;
    // links first ([label](https://…) and bare https://…), so nothing inside a link becomes bold or code
    const links = s => {
      const parts = []; let last = 0;
      const re = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)<>"'`]+)\)|(https?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)\]])/g; let m;
      while ((m = re.exec(s))) { parts.push({ t: s.slice(last, m.index) }); parts.push({ a: m[2] || m[3], label: m[1] || m[3] }); last = re.lastIndex; }
      parts.push({ t: s.slice(last) });
      return parts;
    };
    const style = s => s.split(/(`[^`]+`)/).map(part => /^`[^`]+`$/.test(part)
      ? (onlyKeys.test(part.slice(1, -1)) && /\+/.test(part) ? caps(part.slice(1, -1)) : `<code>${part.slice(1, -1)}</code>`)
      : part.replace(combo, caps).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>')).join('');
    const inline = s => links(s).map(p => p.a ? link(p.a, style(p.label)) : style(p.t)).join('');
    const lines = esc(text).split('\n'); let html = '', list = null, block = null, para = [];
    const flush = () => { if (para.length) { html += '<p>' + inline(para.join('\n')).replace(/\n/g, '<br>') + '</p>'; para = []; } };
    const close = () => { if (list) { html += `</${list}>`; list = null; } };
    const code = b => `<div class="cr-code"><pre>${b.join('\n')}</pre><button type="button" class="cr-copy" data-copycode="1">${esc(copy)}</button></div>`;
    for (const line of lines) {
      if (/^\s*```/.test(line)) { if (block) { html += code(block); block = null; } else { flush(); close(); block = []; } continue; }
      if (block) { block.push(line); continue; }
      const head = line.match(/^\s*#{1,4}\s+(.*)$/);
      if (head) { flush(); close(); html += `<p class="cr-h">${inline(head[1])}</p>`; continue; }
      const item = line.match(/^\s*(?:([-•*])|(\d+)[.)])\s+(.*)$/);
      if (item) { flush(); const kind = item[1] ? 'ul' : 'ol'; if (list !== kind) { close(); html += `<${kind}>`; list = kind; } html += '<li>' + inline(item[3]) + '</li>'; continue; }
      if (!line.trim()) { flush(); close(); continue; }
      close(); para.push(line);
    }
    if (block) html += code(block);
    flush(); close();
    return html;
  }
  // only http and https leave the chat (main checks it again before it opens anything)
  const safeLink = url => { try { const u = new URL(String(url || '')); return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''; } catch { return ''; } };
  // an answer as plain text for the clipboard: the words, without the ** and ` of the markup
  const plain = t => String(t || '').replace(/```[a-z]*\n?/gi, '').replace(/`([^`]+)`/g, '$1').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*#{1,4}\s+/gm, '').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)').trim();

  function titleOf(messages, max = 28) {
    const first = (Array.isArray(messages) ? messages : []).find(m => m?.who === 'me' && String(m.text || '').trim());
    const t = first ? String(first.text).replace(/\s+/g, ' ').trim() : '';
    return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
  }
  function history(messages, { turns = 12, chars = 12000, each = 2000 } = {}) {
    const list = (Array.isArray(messages) ? messages : []).filter(m => m && (m.who === 'me' || m.who === 'ai') && !m.error && String(m.text || '').trim());
    const out = []; let total = 0;
    for (let i = list.length - 1; i >= 0 && out.length < turns; i--) {
      const text = String(list[i].text).slice(0, each);
      if (total + text.length > chars && out.length) break;
      total += text.length; out.unshift({ who: list[i].who, text });
    }
    return out;
  }

  const NEAR = 28;
  const atBottom = (top, scrollHeight, clientHeight) => scrollHeight - clientHeight - top <= NEAR;
  // open: the chat just opened or another tab was picked → the newest. readFrom: you just asked → your question at the top,
  // with the answer under it (a short answer: that is simply the bottom). end: something you must answer (a yes/no) → the
  // bottom. Otherwise: were you at the bottom, stay there; were you reading higher up, nothing moves (the ↓ button shows).
  function nextScroll({ open = false, readFrom = false, end = false, pinned = true, prevTop = 0, mineTop = null, scrollHeight = 0, clientHeight = 0 } = {}) {
    const bottom = Math.max(0, scrollHeight - clientHeight);
    if (open || end) return bottom;
    if (readFrom && mineTop != null) return Math.min(bottom, Math.max(0, mineTop - 4));
    if (pinned) return bottom;
    return Math.min(Math.max(0, prevTop), bottom);
  }
  return { md, esc, safeLink, plain, titleOf, history, nextScroll, atBottom, NEAR };
});
