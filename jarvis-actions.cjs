// "Mochi, do it" (Jarvis, the user's wish of 11 Nov 2026): you say what you want ("open Google and look up cheap flights to
// Spain", "write my boss that I'm late", "dark mode on"), your own AI (Claude Code or Codex, buddy-main.cjs) answers with a
// short plan in JSON, and Mau itself carries it out, step by step. The AI never touches the PC; it can only ask for
// these steps, each one checked here. Anything that could do harm (a PowerShell command) waits for your yes in the island.
//   plan(text) → { say, steps } (checked), risky(steps) → true when one needs your yes, run(step) → { ok, note }
const { shell, app } = require('electron');
const { execFile } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');

const MAX_STEPS = 8;
const SEARCH = {
  google: q => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  youtube: q => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  maps: q => `https://www.google.com/maps/search/${encodeURIComponent(q)}`,
  images: q => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`,
  news: q => `https://www.google.com/search?tbm=nws&q=${encodeURIComponent(q)}`,
  shopping: q => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q)}`,
  wikipedia: q => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`,
  spotify: q => `spotify:search:${encodeURIComponent(q)}`,
};
const KEYS = { enter: '{ENTER}', tab: '{TAB}', escape: '{ESC}', esc: '{ESC}', backspace: '{BACKSPACE}', up: '{UP}', down: '{DOWN}', left: '{LEFT}', right: '{RIGHT}',
  'ctrl+t': '^t', 'ctrl+w': '^w', 'ctrl+l': '^l', 'ctrl+a': '^a', 'ctrl+c': '^c', 'ctrl+v': '^v', 'ctrl+s': '^s', 'ctrl+n': '^n', 'ctrl+f': '^f', 'ctrl+z': '^z',
  'ctrl+enter': '^{ENTER}', 'alt+tab': '%{TAB}', 'f5': '{F5}', 'space': ' ', 'page down': '{PGDN}', 'page up': '{PGUP}' };
const FILE_EXT = /^(txt|md|html|css|js|py|csv|json)$/i;
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n).trim();
const safeName = s => str(s, 60).replace(/[<>:"/\\|?*]/g, '').replace(/\.+$/, '').trim();

// One step from the AI → a checked step, or null (then it is left out).
function check(s) {
  if (!s || typeof s !== 'object') return null;
  switch (s.do) {
    case 'open_url': { const u = str(s.url, 500); return /^https?:\/\/[^\s]+$/i.test(u) ? { do: 'open_url', url: u } : null; }
    case 'search': { const where = SEARCH[s.where] ? s.where : 'google', q = str(s.query, 200); return q ? { do: 'search', where, query: q } : null; }
    case 'open_app': { const n = str(s.name, 40).replace(/[^\p{L}\p{N} .+&'-]/gu, ''); return n ? { do: 'open_app', name: n } : null; }
    case 'type': { const t = str(s.text, 2000); return t ? { do: 'type', text: t } : null; }
    case 'keys': { const k = str(s.keys, 20).toLowerCase(); return KEYS[k] ? { do: 'keys', keys: k } : null; }
    case 'wait': return { do: 'wait', seconds: Math.max(0.3, Math.min(6, Number(s.seconds) || 1.5)) };
    case 'write_file': { const name = safeName(s.name) || 'Mochi', ext = FILE_EXT.test(String(s.ext || '')) ? String(s.ext).toLowerCase() : 'txt', text = str(s.text, 20000); return text ? { do: 'write_file', name, ext, text } : null; }
    case 'folder': { const name = safeName(s.name), where = s.where === 'documents' ? 'documents' : 'desktop'; return name ? { do: 'folder', name, where } : null; }
    case 'dark_mode': return { do: 'dark_mode', on: s.on !== false };
    case 'island': { // things the island does itself (music, volume, timer, a page): the same as the short voice commands
      const what = str(s.what, 40);
      return /^(pause|play|next|previous|louder|softer|mute|unmute|timer|stop_timer|agenda|music|home|mail)$/.test(what) ? { do: 'island', what, minutes: Math.max(0, Math.min(240, Math.round(Number(s.minutes) || 0))) } : null; }
    case 'powershell': { const c = str(s.command, 1500), why = str(s.why, 200); return c ? { do: 'powershell', command: c, why } : null; }
    default: return null;
  }
}
// The AI's answer → { say, steps }. It may wrap the JSON in words or a code block; no JSON = only an answer.
function plan(text) {
  const raw = String(text || ''), a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  let p = null; if (a >= 0 && b > a) try { p = JSON.parse(raw.slice(a, b + 1)); } catch {}
  if (!p || typeof p !== 'object') return { say: str(raw.replace(/```[\s\S]*?```/g, ''), 1200), steps: [] };
  const steps = (Array.isArray(p.steps) ? p.steps : []).map(check).filter(Boolean).slice(0, MAX_STEPS);
  return { say: str(p.say, 1200), steps };
}
const risky = steps => steps.some(s => s.do === 'powershell');

// ---------- doing a step ----------
function ps(script, timeout = 20000) {
  return new Promise(resolve => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
    { windowsHide: true, timeout, maxBuffer: 1 << 20 }, (err, out, errOut) => resolve({ ok: !err, out: String(out || '').trim(), err: String(errOut || err?.message || '').trim() })));
}
const psText = s => `'${String(s).replace(/'/g, "''")}'`;
// SendKeys: + ^ % ~ ( ) { } [ ] mean keys, so they go between braces; a new line is Enter
const sendKeysText = t => String(t).replace(/[+^%~(){}[\]]/g, c => `{${c}}`).replace(/\r?\n/g, '{ENTER}');
const dirOf = where => app.getPath(where === 'documents' ? 'documents' : 'desktop');
const wait = ms => new Promise(r => setTimeout(r, ms));

async function run(step) {
  switch (step.do) {
    case 'open_url': await shell.openExternal(step.url); return { ok: true };
    case 'search': await shell.openExternal(SEARCH[step.where](step.query)); return { ok: true };
    case 'open_app': { // an app from the Start menu, by its name
      const r = await ps(`$a = Get-StartApps | Where-Object { $_.Name -like ('*' + ${psText(step.name)} + '*') } | Sort-Object { $_.Name.Length } | Select-Object -First 1; if ($a) { Start-Process ('shell:AppsFolder\\' + $a.AppID); $a.Name } else { exit 3 }`);
      return r.ok ? { ok: true, note: r.out } : { ok: false, note: 'not found' };
    }
    case 'type': { await wait(250); const r = await ps(`Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait(${psText(sendKeysText(step.text))})`, 60000); return { ok: r.ok }; }
    case 'keys': { const r = await ps(`Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait(${psText(KEYS[step.keys])})`); return { ok: r.ok }; }
    case 'wait': await wait(step.seconds * 1000); return { ok: true };
    case 'write_file': {
      const dir = path.join(app.getPath('documents'), 'Mochi'); fs.mkdirSync(dir, { recursive: true });
      let file = path.join(dir, `${step.name}.${step.ext}`); for (let i = 2; fs.existsSync(file) && i < 100; i++) file = path.join(dir, `${step.name} ${i}.${step.ext}`);
      fs.writeFileSync(file, step.text, 'utf8'); await shell.openPath(file); return { ok: true, note: file };
    }
    case 'folder': { const dir = path.join(dirOf(step.where), step.name); fs.mkdirSync(dir, { recursive: true }); await shell.openPath(dir); return { ok: true, note: dir }; }
    case 'dark_mode': {
      const v = step.on ? 0 : 1, key = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize';
      const r = await ps(`Set-ItemProperty -Path '${key}' -Name AppsUseLightTheme -Value ${v} -Type DWord; Set-ItemProperty -Path '${key}' -Name SystemUsesLightTheme -Value ${v} -Type DWord`);
      return { ok: r.ok };
    }
    case 'powershell': { const r = await ps(step.command, 60000); return { ok: r.ok, note: (r.out || r.err).slice(0, 600) }; }
    default: return { ok: false };
  }
}

module.exports = { plan, check, risky, run, SEARCH, KEYS, sendKeysText };
