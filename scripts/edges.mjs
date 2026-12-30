// 檢查城市邊緣會不會穿幫：各種螢幕比例 × 視角極限。用法：node edges.mjs [前綴]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), page = path.join(here, '../page'), out = path.join(here, '../output'), pre = process.argv[2] || 'edge';
const puppeteer = createRequire(import.meta.url)('puppeteer-core');
const srv = http.createServer((q, r) => { const f = path.join(page, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('js') ? 'text/javascript' : f.endsWith('css') ? 'text/css' : f.endsWith('woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); let errs = 0;
p.on('pageerror', (e) => { errs++; console.log('PAGEERROR', e.message); }); p.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) { errs++; console.log(m.type(), m.text().slice(0, 900)); } });
await p.evaluateOnNewDocument(() => { window.__manual = true; });
await p.setViewport({ width: 1280, height: 760 });
await p.goto(`http://localhost:${srv.address().port}/`); const t0 = Date.now(); await p.waitForFunction('window.__ready', { timeout: 40000 }); console.log('ready +', Date.now() - t0, 'ms');
for (const [n, w, h] of [['phone', 390, 780], ['wide', 1280, 760], ['ultra', 2560, 1080]]) {
  await p.setViewport({ width: w, height: h }); await new Promise((r) => setTimeout(r, 300));
  for (const [v, a, e] of [['mid', 0, 0], ['left', -0.95, 0], ['right', 0.95, 0], ['high', 0.5, 0.34], ['low', -0.5, -0.1]]) {
    await p.evaluate(([a, e]) => { app.look(a, e); app.step(0.001); }, [a, e]);
    await p.evaluate(() => new Promise((r) => { app.step(0.001); requestAnimationFrame(r); })); await p.screenshot({ path: `${out}/${pre}-${n}-${v}.png` });
  }
}
console.log('tris', await p.evaluate('app.tris'), 'mem', await p.evaluate('JSON.stringify(app.info.memory)'), 'errs', errs);
await b.close(); process.exit();
