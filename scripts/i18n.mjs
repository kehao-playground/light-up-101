// 三種語言：自動選擇、塔身預設字、漏翻、版面超出、切換時不蓋掉祝福。用法：node i18n.mjs [zh|en|ja|switch]，不給就全跑
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = path.dirname(new URL(import.meta.url).pathname), page = path.join(here, '../page'), out = path.join(here, '../output'), only = process.argv[2];
const pp = createRequire(import.meta.url)('puppeteer-core');
const T = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const n = q.url.split('?')[0], f = path.join(page, n === '/' ? 'index.html' : n); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', n, JSON.stringify(v)); };
const base = `http://localhost:${srv.address().port}/`, TOWER = { zh: '2027新年快樂', en: '2027HAPPY!', ja: '2027謹賀新年' }, NAV = { zh: ['zh-TW', 'en'], en: ['fr-FR'], ja: ['ja-JP', 'zh-TW'] };
const open = async (navs, url = base) => { const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); }); await p.setViewport({ width: 360, height: 700, deviceScaleFactor: 2 }); await p.evaluateOnNewDocument((l) => { window.__manual = true; Object.defineProperty(navigator, 'languages', { get: () => l }); }, navs); await p.goto(url); await p.waitForFunction('window.__ready', { timeout: 40000 }); return p; };
const free = (p) => p.evaluate(() => { for (let i = 0; i < 8; i++) app.fire(innerWidth * 0.3, innerHeight * 0.2, 0); for (let i = 0; i < 1500 && app.phase !== 'free'; i++) app.step(1 / 30); for (let i = 0; i < 60; i++) app.step(1 / 30); });
const over = (p) => p.evaluate(() => [...document.querySelectorAll('header *, #talk *, #rank *, #sheet *, #back *')].filter((e) => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + 0.5 || (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1))).map((e) => e.id || e.textContent.slice(0, 20)));
const hit = (p) => p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), a = r('#bar'), c = r('#side'); return a.right > c.left && a.top < c.bottom ? [Math.round(a.right), Math.round(c.left)] : null; });
const text = (p) => p.evaluate(() => [...document.querySelectorAll('h1,h2,p,button,label,span,li')].filter((e) => e.offsetParent && !e.children.length).map((e) => e.textContent).concat([...document.querySelectorAll('input')].map((e) => e.placeholder), document.title).join(' '));
const shot = async (p, n) => { await p.evaluate(() => { document.getElementById('fly').replaceChildren(); app.step(0.001); }); await p.screenshot({ path: `${out}/i18n-${n}.png` }); };
for (const l of ['zh', 'en', 'ja'].filter((x) => !only || only === x)) {
  const p = await open(NAV[l]); ok(`${l} 依裝置語言 ${NAV[l]}`, (await p.evaluate('document.documentElement.lang')).startsWith(l), await p.$eval('#hint', (e) => e.textContent));
  ok(`${l} 塔身`, await p.evaluate('app.shown') === TOWER[l], await p.evaluate('app.shown'));
  let all = await text(p); await shot(p, `${l}-1`); await free(p); all += await text(p); ok(`${l} 按鈕不超出`, !(await over(p)).length && !await hit(p), [await over(p), await hit(p)]); await shot(p, `${l}-2`);
  await p.click('#write'); all += await text(p); ok(`${l} 祝福面板不超出`, !(await over(p)).length, await over(p)); await shot(p, `${l}-3`); await p.click('#close');
  await p.click('#board'); all += await text(p); ok(`${l} 榜單不超出`, !(await over(p)).length, await over(p)); await p.click('#leave');
  await p.evaluate(() => { app.startGame(); for (let i = 0; i < 150; i++) app.step(1 / 30); app.game.n = 3; app.game.end = performance.now(); app.step(0.01); document.getElementById('nick').hidden = false; }); all += await text(p); ok(`${l} 結算不超出`, !(await over(p)).length, await over(p)); await shot(p, `${l}-4`);
  if (l === 'en') { const m = all.match(/[\u3040-\u9fff]+/g)?.filter((x) => !/^(中|日|やじゅまん|ジュッセン)$/.test(x)); ok('英文沒有殘留中日文', !m?.length, m ?? []); }
  await p.close();
}
if (!only || only === 'switch') {
  const p = await open(['ja'], base + '?lang=zh'); ok('網址指定優先', await p.evaluate('document.documentElement.lang') === 'zh-Hant', null);
  await p.click('#lang'); await p.waitForFunction('app.shown==="2027HAPPY!"', { timeout: 6000 }); ok('切到英文', true, [await p.$eval('#hint', (e) => e.textContent), await p.evaluate('location.search')]);
  await p.click('#lang'); await p.waitForFunction('app.shown==="2027謹賀新年"', { timeout: 6000 }); ok('切到日文', true, await p.$eval('#hint', (e) => e.textContent));
  await p.goto(base); await p.waitForFunction('window.__ready'); ok('重開記得上次選擇', await p.evaluate('app.shown') === TOWER.ja, await p.evaluate('app.shown'));
  await free(p); await p.click('#write'); await p.type('#wish', '平安'); await p.click('#sheet [type=submit]'); await p.waitForFunction('app.shown==="平安"', { timeout: 6000 }); await p.click('#lang'); await new Promise((r) => setTimeout(r, 500)); ok('換語言不蓋掉祝福', await p.evaluate('app.shown') === '平安', await p.$eval('h1', (e) => e.textContent));
  await p.evaluate('app.fire(100,150,0);for(let i=0;i<40;i++)app.step(1/30)'); await p.$eval('#say', (e) => { e.value = '残業したくない'; }); await p.evaluate('app.fire(100,150,0);for(let i=0;i<150;i++)app.step(1/30)'); ok('日文不加班 → 熄燈', await p.evaluate('app.ot') === -1, await p.evaluate('app.ot'));
  await p.$eval('#say', (e) => { e.value = 'Overtime again'; }); await p.evaluate('app.fire(100,150,0);for(let i=0;i<240;i++)app.step(1/30)'); ok('英文加班 → 亮燈', await p.evaluate('app.ot') === 1, await p.evaluate('app.ot')); await p.close();
}
await b.close(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
