// 把舞台音樂離線算成 WAV，方便試聽與檢查破音。加參數 finale 只算終場（含收尾）
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), pg = path.join(here, '../page');
const pp = createRequire(import.meta.url)('puppeteer-core');
const srv = http.createServer((q, r) => { if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<script type=importmap>{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js"}}</script>'); } if (!q.url.endsWith('.js')) { r.writeHead(404); return r.end(); } r.setHeader('content-type', 'text/javascript'); r.end(fs.readFileSync(path.join(pg, q.url))); }).listen(0);
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(`http://localhost:${srv.address().port}/`);
const d = await p.evaluate(async (A) => {
  const L = A.length ? 30 : 26.5, off = new OfflineAudioContext(1, 44100 * L, 44100); let clock = 0;
  Object.defineProperty(off, 'state', { get: () => 'running' }); Object.defineProperty(off, 'currentTime', { get: () => clock });
  window.AudioContext = function () { return off; };
  const s = await import('/sound.js'); s.unlock(); s.startGroove(...A); for (; clock < L - 0.6; clock += 0.2) s.pump(); clock = 0;
  const a = (await off.startRendering()).getChannelData(0); let pk = 0; const rms = []; for (let i = 0; i < a.length; i += 44100 * 60 / 133 * 4) { let q = 0, n = 0; for (let j = i | 0; j < Math.min(a.length, i + 79579); j++) { pk = Math.max(pk, Math.abs(a[j])); q += a[j] ** 2; n++; } rms.push(+Math.sqrt(q / n).toFixed(3)); }
  const i16 = new Int16Array(a.length).map((_, i) => Math.max(-1, Math.min(1, a[i])) * 32767); let bin = ''; const u8 = new Uint8Array(i16.buffer); for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode(...u8.subarray(i, i + 32768)); return { pk, rms, b: btoa(bin) };
}, process.argv[2] === 'finale' ? [28, 88] : []);
const pcm = Buffer.from(d.b, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(path.join(here, process.argv[2] === 'finale' ? '../output/finale-8bit.wav' : '../output/stage-8bit.wav'), Buffer.concat([h, pcm])); console.log('peak', d.pk.toFixed(2), '每小節 RMS', d.rms.join(' ')); await b.close(); process.exit();
