// 檢查彈幕方向：打字發射後，取樣自己與彩蛋彈幕的位置（應從右緣外一路往左到左緣外）。可加參數只跑 phone|wide|calm
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), page = path.join(here, '../page'), out = path.join(here, '../output');
const pp = createRequire(import.meta.url)('puppeteer-core'), W = (ms) => new Promise((r) => setTimeout(r, ms));
const T = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(page, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const [name, width, height, calm] of [['phone', 390, 780], ['wide', 1280, 760], ['calm', 390, 780, true]].filter((c) => !process.argv[2] || c[0] === process.argv[2])) {
  const p = await b.newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); });
  if (calm) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.setViewport({ width, height }); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.__ready');
  await p.evaluate(() => { window.tr = {}; (function f() { for (const e of document.querySelectorAll('#fly span')) { const r = e.getBoundingClientRect(); (tr[e.textContent] ??= []).push([Math.round(r.left), Math.round(r.right)]); } requestAnimationFrame(f); })(); });
  for (const s of ['新年快樂！來自手機', '114514']) { await p.type('#say', s); await p.mouse.click(width / 2, 230); await W(2600); if (s[0] === '新') await p.screenshot({ path: `${out}/fly-${name}.png` }); }
  await W(width / 95 * 1000 + 4000);
  const tr = await p.evaluate('tr'), left = await p.$$eval('#fly span', (e) => e.length);
  for (const [t, a] of Object.entries(tr)) {
    const typed = !t.startsWith('や'), mono = a.every((v, i) => !i || !typed || v[0] <= a[i - 1][0]);
    const ok = calm ? a.every((v) => v[0] >= 0 && v[1] <= width) : a.at(-1)[1] < 10 && mono && (!typed || a[0][0] > width - 20);
    if (!ok) bad++; console.log(name, t, '左緣', a[0][0], '→', a.at(-1)[0], '（右緣', a.at(-1)[1] + '）', '畫面寬', width, ok ? 'OK' : 'FAIL');
  }
  console.log(name, '殘留', left); if (left || Object.keys(tr).length < 3) bad++; await p.close();
}
await b.close(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
