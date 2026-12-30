// 即時執行：真實點擊、長按、拖曳、祝福表單、連結還原、FPS
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), page = path.join(here, '../page'), out = path.join(here, '../output');
const pp = createRequire(import.meta.url)('puppeteer-core');
const T = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(page, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => m.type() !== 'log' && console.log(m.type(), m.text().slice(0, 500)));
await p.setViewport({ width: 360, height: 700, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const url = `http://localhost:${srv.address().port}/`, W = (ms) => new Promise((r) => setTimeout(r, ms)); let t = Date.now();
await p.goto(url); await p.waitForFunction('window.__ready'); console.log('load ms', Date.now() - t);
await p.touchscreen.tap(90, 200); await W(1600); console.log('tap lit', await p.evaluate('app.lit'));
const h = await p.touchscreen.touchStart(270, 180); await W(900); await p.screenshot({ path: out + '/ui-hold.png' }); await h.end(); await W(1700); console.log('hold lit', await p.evaluate('app.lit'));
const V = (q) => q.evaluate(() => app.view.map((v) => +v.toFixed(3)));
const v0 = await V(p), d = await p.touchscreen.touchStart(80, 260); for (let i = 0; i < 10; i++) { await d.move(80 + i * 14, 260); await W(16); } console.log('單指拖曳視角', v0, '→', await V(p)); await d.end(); await W(1600); console.log('放開後發射 lit（應為 3）', await p.evaluate('app.lit'));
const t1 = await p.touchscreen.touchStart(100, 300), t2 = await p.touchscreen.touchStart(200, 300); for (let i = 0; i < 10; i++) { await t1.move(100 + i * 12, 300); await t2.move(200 + i * 12, 300); await W(16); } await t1.end(); await t2.end(); const v1 = await V(p); await p.screenshot({ path: out + '/ui-orbit.png' }); await W(1500); console.log('兩指拖曳', v1, 'lit 不變', await p.evaluate('app.lit'));
{ const m = await (await b.createBrowserContext()).newPage(); await m.setViewport({ width: 1100, height: 700 }); await m.goto(url); await m.waitForFunction('window.__ready'); m.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  const drag = async (button) => { await m.mouse.move(400, 250); await m.mouse.down({ button }); await m.mouse.move(640, 280, { steps: 12 }); await m.mouse.up({ button }); return V(m); };
  console.log('左鍵拖曳', await drag('left')); await W(1600); console.log('  lit', await m.evaluate('app.lit')); console.log('右鍵拖曳', await drag('right')); const tr = []; for (let i = 0; i < 5; i++) { await W(1500); tr.push((await V(m))[0]); } console.log('  每 1.5 秒回正', tr, 'lit 不變', await m.evaluate('app.lit')); await m.close(); }
for (let i = 0; i < 5; i++) { await p.touchscreen.tap(60 + i * 45, 160); await W(120); }
const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const s = performance.now(); (function f() { n++; performance.now() - s > 4000 ? r(n / 4) : requestAnimationFrame(f); })(); })); console.log('fps', fps, 'phase', await p.evaluate('app.phase'));
await p.waitForFunction('app.phase==="free"', { timeout: 40000 }); await W(500);
await p.tap('#write'); await p.type('#wish', '平安喜樂龘❤️發大財多的字'); console.log('input', await p.$eval('#wish', (e) => e.value)); await p.screenshot({ path: out + '/ui-sheet.png' });
await p.tap('#copy'); await W(300); console.log('msg', await p.$eval('#msg', (e) => e.textContent)); await p.tap('#sheet [type=submit]'); await W(2500); await p.screenshot({ path: out + '/ui-wish.png' });
const hash = await p.evaluate('location.hash'); console.log('hash', hash);
const q = await b.newPage(); await q.goto(url + hash); await q.waitForFunction('window.__ready'); console.log('gift', await q.evaluate('app.shown'), await q.$eval('#hint', (e) => e.textContent));
await q.goto('about:blank'); await q.goto(url + '#w-zz%3Cscript'); await q.waitForFunction('window.__ready'); console.log('bad hash →', await q.evaluate('app.shown'));
await b.close(); process.exit();
