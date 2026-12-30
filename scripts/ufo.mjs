// 平時亂入的 UFO（打字觸發的 60 秒挑戰見 game.mjs）：召喚、命中、擊落、沒打就飛走、表演時離場。用法：node ufo.mjs [phone|wide]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), page = path.join(here, '../page'), out = path.join(here, '../output'), mode = process.argv[2] || 'phone';
const puppeteer = createRequire(import.meta.url)('puppeteer-core');
const srv = http.createServer((q, r) => { const n = q.url.split('?')[0], f = path.join(page, n === '/' ? 'index.html' : n); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('js') ? 'text/javascript' : f.endsWith('css') ? 'text/css' : f.endsWith('woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
p.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !/WebSocket/.test(m.text())) console.log(m.type(), m.text().slice(0, 400)); });
await p.setViewport(mode === 'phone' ? { width: 390, height: 780, deviceScaleFactor: 2, hasTouch: true } : { width: 1280, height: 760 });
await p.evaluateOnNewDocument(() => { window.__manual = true; }); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.__ready', { timeout: 40000 });
const run = (s) => p.evaluate((s) => { for (let i = 0; i < s * 30; i++) app.step(1 / 30); }, s), st = () => p.evaluate(() => JSON.stringify(app.ufo.info, (k, v) => (typeof v === 'number' ? Math.round(v) : v)));
const shot = async (n) => { await p.evaluate(() => new Promise((r) => { app.step(0.001); requestAnimationFrame(r); })); await p.screenshot({ path: `${out}/ufo-${mode}-${n}.png` }); };
// 朝 UFO 目前的畫面位置開火，跟真人一樣沒有預判
const aim = (pow, dx = 0) => p.evaluate((pow, dx) => { const [x, y] = app.ufoAt(); app.fire(x + dx * innerWidth, y, pow); }, pow, dx);
await run(1); await p.evaluate(() => app.ufo.summon()); await run(0.5); console.log('召喚', await st()); await run(3); await shot('1-hover');
// 命中率：直接瞄準 vs 預判 1.1 秒後的位置（以近兩格速度外推），各種蓄力
const rate = async (pow, lead) => p.evaluate((pow, lead) => { let hit = 0, n = 0; const go = (s) => { for (let i = 0; i < s * 30; i++) app.step(1 / 30); };
  for (let r = 0; r < 4; r++) { app.ufo.reset(); app.ufo.summon(); go(2.6); for (let k = 0; k < 6; k++) { go(0.3 + Math.random()); const a = app.ufoAt(); app.step(1 / 30); const q = app.ufoAt(), h = app.ufo.info.hp; if (app.ufo.info.st !== 'hover') break; app.fire(q[0] + (q[0] - a[0]) * 30 * lead, q[1] + (q[1] - a[1]) * 30 * lead, pow); go(1.3); n++; if (app.ufo.info.hp < h) hit++; } }
  return `${hit}/${n}`; }, pow, lead);
// 先點滿 101、跑完終場，進入自由階段再量，避免中途倒數讓 UFO 離場
await p.evaluate(() => app.ufo.reset()); await p.evaluate(() => { for (let i = 0; i < 8; i++) app.fire(innerWidth * 0.3, innerHeight * 0.2, 0); }); let s = 0; while (await p.evaluate('app.phase') !== 'free' && s < 60) { await run(1); s++; }
console.log('命中率 直接瞄準 輕點', await rate(0, 0), '蓄滿', await rate(1, 0), '｜預判 輕點', await rate(0, 1.1), '蓄滿', await rate(1, 1.1));
await p.evaluate(() => { app.ufo.reset(); app.ufo.summon(); }); await run(3); let shots = 0;
while (await p.evaluate('app.ufo.info.hp') > 0 && shots < 25) { await aim(1); await run(1.3); shots++; if (!await p.evaluate('app.ufo.info.st')) { await p.evaluate(() => app.ufo.summon()); await run(3); } } console.log('蓄滿連射到擊落', shots, '發', await st()); await shot('3-fall');
for (let i = 0; i < 90 && await p.evaluate('app.ufo.info.st'); i++) await run(1 / 30); await run(0.25); await shot('4-boom');
await p.evaluate(() => app.ufo.summon()); await run(3); await p.evaluate(() => app.fire(innerWidth * 0.5, innerHeight * 0.5, 0));
await p.evaluate(() => { app.ufo.reset(); app.ufo.summon(); }); await run(2.5); const far = await p.evaluate(() => { const [x] = app.ufoAt(); return x > innerWidth / 2 ? 0.02 : 0.98; }); await p.evaluate((f) => app.fire(innerWidth * f, innerHeight * 0.45, 0), far); await run(1.4); console.log('打偏（hp 應為 6）', await st());
await run(27); console.log('沒打就飛走', await st());
await p.evaluate(() => { app.ufo.summon(); }); await run(3); await p.evaluate(() => app.startDance('close')); await run(2); console.log('跳舞時離場', await st()); await p.evaluate(() => app.endDance());
await p.evaluate(() => app.ufo.reset()); console.log('進入自由階段', await p.evaluate('app.phase'), await st()); await run(20); console.log('20 秒時（應尚未出現）', await st()); await run(6.5); console.log('自動亂入', await st());
await b.close(); process.exit();
