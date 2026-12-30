// 用無頭 Chrome 手動推進時間，跑完整輪並截圖。用法：node shoot.mjs [phone|wide] [hash]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), page = path.join(here, '../page'), out = path.join(here, '../output');
const puppeteer = createRequire(import.meta.url)('puppeteer-core');
const mode = process.argv[2] || 'phone', hash = process.argv[3] || '';
const srv = http.createServer((q, r) => { const f = path.join(page, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('js') ? 'text/javascript' : f.endsWith('css') ? 'text/css' : f.endsWith('woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); let errs = 0;
p.on('pageerror', (e) => { errs++; console.log('PAGEERROR', e.message); }); p.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) { errs++; console.log(m.type(), m.text().slice(0, 900)); } });
await p.setViewport(mode === 'phone' ? { width: 390, height: 780, deviceScaleFactor: 2 } : { width: 1280, height: 760, deviceScaleFactor: 1 });
await p.evaluateOnNewDocument(() => { window.__manual = true; });
await p.goto(`http://localhost:${srv.address().port}/${hash}`); await p.waitForFunction('window.__ready', { timeout: 40000 });
const run = (s) => p.evaluate((s) => { for (let i = 0; i < s * 30; i++) app.step(1 / 30); }, s);
const shot = async (n) => { await p.evaluate(() => new Promise((r) => { app.step(0.001); requestAnimationFrame(r); })); await p.screenshot({ path: `${out}/${mode}-${n}.png` }); };
await run(1); await shot('0-start');
for (let i = 0; i < 8; i++) { await p.evaluate((i) => app.fire(innerWidth * [0.25, 0.75, 0.3, 0.8, 0.2, 0.7, 0.35, 0.65][i], innerHeight * [0.3, 0.2, 0.15, 0.4, 0.2, 0.3, 0.12, 0.2][i], [0, 0.4, 0.9, 0.2, 0.9, 0, 0.9, 0.5][i]), i); await run(1.55); if ([0, 2, 4].includes(i)) await shot(`1-fire${i}`); }
console.log('lit', await p.evaluate('app.lit'), await p.evaluate('app.phase')); await run(2.4); await shot('2-count');
await run(4.6); const B = 60 / 133; await run(4 * B); await shot('3-finale'); await run(21.5 * B); await shot('4-freeze'); await run(5.5 * B); await shot('5-2027'); await run(29.3 * B); await shot('5b-end'); await run(9 * B); await shot('6-free');
console.log('phase', await p.evaluate('app.phase'), 'shown', await p.evaluate('app.shown'));
await p.evaluate(() => app.startDance('close')); let at = 0;
for (const b of [1.5, 6.5, 9, 9.5, 17, 22, 26, 28.75, 30.4, 31.8, 33, 33.5, 36.5, 43, 49, 51.5, 54, 56.5, 57.5]) { await run((b - at) * B); at = b; await shot('d-' + String(b).padStart(4, '0')); }
console.log('tris', await p.evaluate('JSON.stringify(app.info.render)'), 'errs', errs, 'roundtrip', await p.evaluate(() => app.dec('#' + app.enc('平安🎆ok'))));
await b.close(); process.exit();
