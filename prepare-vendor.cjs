// language: JavaScript, file: prepare-vendor.cjs, target: node 22 (Windows/macOS/Linux)
// Hear.html loads transformers.js from vendor/ for the local speech model. The file is not in git:
// GitHub's secret scanner reads the model-name pair ["mistral3","Mistral3ForConditionalGeneration"]
// as a Mistral API key and blocks every push that carries it. So it is downloaded once, from the
// release that ships the exact same bytes, and checked against a fixed hash.
const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const crypto = require('node:crypto');

const FILE = path.join(__dirname, 'vendor', 'transformers.min.js');
const URL = 'https://github.com/Kvmu1337/mau/releases/download/v1.2.0/transformers.min.js';
const SHA256 = 'cbaa126b3f9a44d531172b99d56ec6023458cecff55be426a08559db810726df';

function get(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('too many redirects'));
    https.get(url, { headers: { 'user-agent': 'mau-installer' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(get(res.headers.location, redirects + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

(async () => {
  if (fs.existsSync(FILE)) {
    const have = crypto.createHash('sha256').update(fs.readFileSync(FILE)).digest('hex');
    if (have === SHA256) return; // already there and correct
    console.log('vendor/transformers.min.js differs from the pinned build, fetching it again');
  }
  try {
    const bytes = await get(URL);
    const got = crypto.createHash('sha256').update(bytes).digest('hex');
    if (got !== SHA256) throw new Error('hash mismatch: ' + got);
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, bytes);
    console.log('vendor/transformers.min.js downloaded (' + Math.round(bytes.length / 1024) + ' KB)');
  } catch (error) {
    // a missing file only costs the local speech model; the rest of Mau runs without it
    console.log('Could not fetch vendor/transformers.min.js (' + error.message + ').');
    console.log('Mau still starts; only the offline speech model in hear.html needs that file.');
  }
})();
