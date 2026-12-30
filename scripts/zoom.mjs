// 縮放：兩指捏合、放大後瞄準與平移、縮回、純拖曳仍轉視角、滾輪、挑戰開始自動回全景
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), page = path.join(here, '../page'), out = path.join(here, '../output');
const pp = createRequire(import.meta.url)('puppeteer-core'), W = (ms) => new Promise((r) => setTimeout(r, ms));
const T = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const n = q.url.split('?')[0], f = path.join(page, n === '/' ? 'index.html' : n); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', n, JSON.stringify(v)); };
const p = await b.newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); });
await p.setViewport({ width: 390, height: 780, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await p.goto(`http://localhost:${srv.address().port}/?lang=zh`); await p.waitForFunction('window.__ready', { timeout: 30000 });
const z = () => p.evaluate('app.zoom'), lit = () => p.evaluate('app.lit');
const two = async (a0, b0, a1, b1, n = 16) => { const a = await p.touchscreen.touchStart(...a0), c = await p.touchscreen.touchStart(...b0); for (let i = 1; i <= n; i++) { const L = (s, e) => s.map((v, k) => v + ((e[k] - v) * i) / n); await a.move(...L(a0, a1)); await c.move(...L(b0, b1)); await W(12); } await a.end(); await c.end(); await W(80); };
await two([150, 300], [240, 300], [220, 300], [310, 300]); ok('平行拖曳只轉視角、不縮放', await z() === 1 && Math.abs((await p.evaluate('app.view'))[0]) > 0.1, [await z(), await p.evaluate('app.view')]);
await W(6000); await two([170, 200], [220, 200], [80, 200], [310, 200]); const z1 = await z(); ok('捏開放大', z1 > 2.5, z1); await W(200); await p.screenshot({ path: `${out}/zoom-1.png` });
ok('介面不動', (await p.$eval('#lang', (e) => e.getBoundingClientRect().right)) <= 390 && await p.evaluate('visualViewport.scale') === 1, await p.evaluate('visualViewport.scale'));
ok('捏合不會誤發煙火', await lit() === 0, await lit());
await p.touchscreen.tap(100, 260); await W(1500); await p.screenshot({ path: `${out}/zoom-2.png` }); ok('放大時可發射', await lit() === 1, await lit());
await two([150, 250], [250, 250], [150, 450], [250, 450]); ok('放大後平移、倍率不變', Math.abs(await z() - z1) < 0.05, await z()); await p.screenshot({ path: `${out}/zoom-3.png` });
await two([60, 300], [330, 300], [180, 300], [220, 300]); ok('捏合縮回全景', await z() === 1, await z());
await two([170, 200], [220, 200], [80, 200], [310, 200]); await p.evaluate(() => app.startGame()); await W(1800); ok('挑戰開始自動回全景', await z() === 1, await z());
{ // 網頁被瀏覽器放大（iPhone 雙點）後，要能在畫布上捏回去
  const q = await (await b.createBrowserContext()).newPage(); q.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); }); await q.setViewport({ width: 390, height: 780, hasTouch: true, isMobile: true }); await q.goto(`http://localhost:${srv.address().port}/`); await q.waitForFunction('window.__ready');
  const left = await q.evaluate(() => [...document.querySelectorAll('body, body *')].filter((e) => !['none', 'manipulation'].includes(getComputedStyle(e).touchAction)).map((e) => e.id || e.tagName)); ok('所有元素都關掉雙點放大', !left.length, left);
  const c = await q.createCDPSession(), s = () => q.evaluate('visualViewport.scale'), act = () => q.$eval('canvas', (e) => getComputedStyle(e).touchAction); await c.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 }); await W(300); const s0 = await s(), a0 = await act();
  const pinchIn = async () => { const ev = (type, d) => c.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: 100 - d, y: 200, id: 0 }, { x: 100 + d, y: 200, id: 1 }] : [] }); await ev('touchStart', 80); for (let d = 76; d >= 16; d -= 4) { await ev('touchMove', d); await W(16); } await ev('touchEnd'); await W(300); };
  await q.addStyleTag({ content: '.old canvas{touch-action:none!important}' }); await q.evaluate(() => document.documentElement.classList.add('old')); await pinchIn(); ok('對照：畫布不放行就會卡住', await s() === 2, await s());
  await q.evaluate(() => document.documentElement.classList.remove('old')); await W(200); await pinchIn(); ok('網頁放大後能捏回', s0 === 2 && a0 === 'pinch-zoom' && await s() === 1 && await act() === 'none', [s0, a0, await s(), await act()]); ok('過程不縮放場景、不誤發', await q.evaluate('app.zoom') === 1 && await q.evaluate('app.lit') === 0, null); await q.close();
}
const m = await (await b.createBrowserContext()).newPage(); m.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); }); await m.setViewport({ width: 1100, height: 700 }); await m.goto(`http://localhost:${srv.address().port}/`); await m.waitForFunction('window.__ready');
await m.mouse.move(550, 200); for (let i = 0; i < 5; i++) { await m.mouse.wheel({ deltaY: -100 }); await W(30); } const w1 = await m.evaluate('app.zoom'); for (let i = 0; i < 8; i++) { await m.mouse.wheel({ deltaY: 100 }); await W(30); } ok('滾輪放大與縮回', w1 > 2 && await m.evaluate('app.zoom') === 1, [w1, await m.evaluate('app.zoom')]);
await b.close(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
