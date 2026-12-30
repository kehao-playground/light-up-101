// 對本機 cf dev 實玩 UFO 挑戰：打字觸發、倒數、自動瞄準、結算、上榜、回到原進度。用法：game.mjs phone|wide
import path from 'node:path'; import { createRequire } from 'node:module';
const out = path.join(path.dirname(new URL(import.meta.url).pathname), '../output'), mode = process.argv[2] || 'phone', W = (ms) => new Promise((r) => setTimeout(r, ms));
const pp = createRequire(import.meta.url)('puppeteer-core');
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
process.on('uncaughtException', async (e) => { console.log('中斷', e.message); await b.close(); process.exit(1); });
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(mode, c ? 'OK  ' : 'FAIL', n, JSON.stringify(v)); };
const p = await b.newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); });
await p.setViewport(mode === 'phone' ? { width: 390, height: 780, deviceScaleFactor: 2 } : { width: 1280, height: 760 });
await p.goto('http://localhost:8787/'); await p.waitForFunction('window.__ready', { timeout: 30000 }); await W(500);
const E = (s) => p.evaluate(s), shot = (n) => p.screenshot({ path: `${out}/game-${mode}-${n}.png` }), txt = (q) => p.$eval(q, (e) => e.textContent);
await p.mouse.click(100, 200); await W(1700); ok('先點亮 1 節', await E('app.lit') === 1, await E('app.lit'));
await p.type('#say', 'ＵＦＯ'); await p.keyboard.press('Enter'); await p.waitForFunction('app.phase==="game"', { timeout: 5000 }); ok('關鍵字觸發，不多點亮', await E('app.lit') === 1, await txt('#hint'));
await W(1300); await shot('1-count'); await p.waitForFunction('app.ufo.info.st==="hover"', { timeout: 8000 });
const t0 = Date.now(); const fp = p.evaluate(() => new Promise((r) => { let n = 0; const s = performance.now(); (function f() { n++; performance.now() - s > 18000 ? r(n / 18) : requestAnimationFrame(f); })(); }));
// 預判 1.1 秒後位置，按住蓄力
while (Date.now() - t0 < 18000) {
  const q = await p.evaluate(() => new Promise((r) => { const a = app.ufoAt(), s = performance.now(); setTimeout(() => { const c = app.ufoAt(), d = (performance.now() - s) / 1000; r([c[0] + (c[0] - a[0]) / d * 1.1, c[1] + (c[1] - a[1]) / d * 1.1]); }, 60); }));
  await p.mouse.move(Math.min(Math.max(q[0], 4), (mode === 'phone' ? 386 : 1276)), Math.min(Math.max(q[1], 110), 500)); await p.mouse.down(); await W(200); await p.mouse.up(); await W(120);
}
await shot('2-play'); const fps = await fp; const kills = await E('app.game.n'); ok('自動瞄準 18 秒擊落', kills > 0, { kills, hud: await txt('#hint'), fps: Math.round(fps) });
await E('app.game.end = performance.now() + 1500'); await p.waitForFunction('!document.getElementById("rank").hidden', { timeout: 6000 }); await W(700);
ok('回到原階段', await E('app.phase') === 'play' && await E('app.lit') === 1, [await E('app.phase'), await E('app.lit')]);
ok('伺服器認可並可填暱稱', !await p.$eval('#nick', (e) => e.hidden), [await txt('#got'), await txt('#rmsg')]); await shot('3-result');
await p.$eval('#name', (e) => { e.value = ''; }); await p.type('#name', mode === 'phone' ? '手機測試員' : '寬螢幕測試'); await p.click('#nick button'); await W(500);
ok('上榜', await p.$('#top .me') !== null, [await txt('#rmsg'), await txt('#top')]); await shot('4-board');
if (mode === 'phone') { // 別人即時超車：標記與名次要跟著本人
  const row = () => p.$eval('#top .me', (e) => e.textContent), before = [await row(), await txt('#rmsg')];
  await p.evaluate(async () => { const w = new WebSocket('ws://localhost:8787/ws'), s = (o) => w.send(JSON.stringify(o)); await new Promise((r) => { w.onopen = r; }); s({ t: 'g0' }); await new Promise((r) => setTimeout(r, 12000)); for (let i = 0; i < 12; i++) s({ t: 'gk' }); s({ t: 'g1' }); s({ t: 'gn', m: '超車者', id: 'over-' + crypto.randomUUID().slice(0, 8) }); await new Promise((r) => setTimeout(r, 400)); w.close(); });
  const after = [await row(), await txt('#rmsg')]; ok('被超車後標記仍在本人', after[0].includes('手機測試員') && after[1] !== before[1], [before, after]);
}
await p.mouse.click(120, 200); await W(1700); ok('面板開著不會發射', await E('app.lit') === 1, await E('app.lit'));
await p.click('#leave'); await p.mouse.click(120, 200); await W(1700); ok('回到夜空可繼續點亮', await E('app.lit') === 2 && !await p.$eval('#talk', (e) => e.hidden), await txt('#hint'));
await b.close(); console.log(mode, bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
