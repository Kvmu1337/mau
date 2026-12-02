// What the resting island can show instead of Mochi's eyes (Settings → General → Resting island, a user's idea): how busy
// this PC's processor is and how much memory is in use, from Node's own os module (no extra program). Graphics card and
// temperatures are not offered: Windows only gives those to apps with extra tools or administrator rights.
const { ipcMain } = require('electron');
const os = require('node:os');

let last = null;
function cpu() { // busy share of all cores since the previous question
  const t = os.cpus().reduce((a, c) => { const all = Object.values(c.times).reduce((x, y) => x + y, 0); return { idle: a.idle + c.times.idle, total: a.total + all }; }, { idle: 0, total: 0 });
  const busy = last ? 1 - (t.idle - last.idle) / Math.max(1, t.total - last.total) : 0;
  last = t;
  return Math.round(Math.max(0, Math.min(1, busy)) * 100);
}

ipcMain.handle('system:stats', e => (/mascot\.html/.test(e.senderFrame?.url || '')
  ? { cpu: cpu(), ram: Math.round((1 - os.freemem() / os.totalmem()) * 100) } : null));

// Wi-Fi and Bluetooth in the island (net-ui.js, beta 55), read and switched by the music helper (media-main.cjs), and
// Windows' own lists for picking a network or a device. Test recordings never read or switch this PC's radios.
const island = e => /mascot\.html/.test(e.senderFrame?.url || '');
ipcMain.handle('net:state', e => (island(e) && !process.env.REC_OUT ? require('./media-main.cjs').net() : null));
ipcMain.handle('net:radio', (e, kind, on) => (island(e) && !process.env.REC_OUT ? require('./media-main.cjs').radio(kind, Boolean(on)) : { ok: false }));
ipcMain.on('net:open', (e, what) => {
  if (!island(e)) return;
  // btList: Windows 11's own Bluetooth list in Quick settings (a user's idea: the Settings app was a big jump); Windows 10: Settings
  const win11 = Number(os.release().split('.')[2] || 0) >= 22621;
  const url = { wifi: 'ms-availablenetworks:', wifiSettings: 'ms-settings:network-wifi', bt: 'ms-settings:bluetooth', btList: win11 ? 'ms-actioncenter:controlcenter/bluetooth' : 'ms-settings:bluetooth' }[what];
  if (url) require('electron').shell.openExternal(url).catch(() => {});
});

module.exports = { cpu };
