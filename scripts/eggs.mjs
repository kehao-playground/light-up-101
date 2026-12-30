// 彩蛋截圖與檢查：Claude 星芒、加班／不加班、金色 UFO、登頂彈幕（需本機 cf dev 8787）
import path from 'node:path'; import { createRequire } from 'node:module';
const out = path.join(path.dirname(new URL(import.meta.url).pathname), '../output'), pp = createRequire(import.meta.url)('puppeteer-core');
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', n, JSON.stringify(v)); };
const p = await b.newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log(m.text().slice(0, 500)); } });
await p.setViewport({ width: 390, height: 780, deviceScaleFactor: 2 }); await p.evaluateOnNewDocument(() => { window.__manual = true; }); await p.goto('http://localhost:8787/'); await p.waitForFunction('window.__ready', { timeout: 30000 });
const run = (s) => p.evaluate((s) => { for (let i = 0; i < s * 30; i++) app.step(1 / 30); }, s), shot = async (n) => { if (n !== 'claude') await p.$eval('#fly', (e) => e.replaceChildren()); await p.evaluate(() => new Promise((r) => { app.step(0.001); requestAnimationFrame(r); })); await p.screenshot({ path: `${out}/egg-${n}.png` }); };
const say = async (s, x = 0.42, y = 0.3) => { await p.$eval('#say', (e, s) => { e.value = s; }, s); await p.evaluate((x, y) => app.fire(innerWidth * x, innerHeight * y, 0.5), x, y); };
await run(1); await say('Claude'); await run(2.1); await shot('claude');
await say('今天又加班'); await run(5.5); ok('加班 → 全亮', await p.evaluate('app.ot') === 1, await p.evaluate('app.ot')); await shot('ot-on'); await run(9); ok('自動恢復', Math.abs(await p.evaluate('app.ot')) < 1e-6, await p.evaluate('app.ot'));
await say('２０２７不要加班'); await run(5.5); ok('不要加班 → 全熄', await p.evaluate('app.ot') === -1, await p.evaluate('app.ot')); await shot('ot-off');
await p.evaluate(() => app.startGame()); await run(4);
for (let w = 0; w < 5; w++) { let k = 0; while (await p.evaluate('app.ufo.info.st') !== 'hover' && k++ < 200) await run(1 / 30); const i = await p.evaluate('app.ufo.info'); if (i.wave !== w || i.gold !== (w === 4)) ok('金色只在第 5 台', false, i); if (w === 4) { ok('第 5 台是金色', i.gold, i.wave + 1); await run(0.4); await shot('gold'); } await p.evaluate(() => { while (app.ufo.info.st === 'hover') app.ufo.hit(app.ufo.info.pos, 1); }); }
ok('5 台算 6', await p.evaluate('app.game.n') === 6, await p.evaluate('app.game.n'));
await b.close(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
