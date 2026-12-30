// 對本機 cf dev 測排行榜協定：台數上限、暱稱過濾、同裝置只留最佳。會寫入排行榜，不可對正式網址跑
const H = process.argv[2] || 'localhost:8787'; if (!H.startsWith('localhost')) throw new Error('只能測本機');
const W = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', n, JSON.stringify(v)); };
const open = async () => { const w = new WebSocket(`ws://${H}/ws`, { headers: { Origin: `http://${H}` } }), got = []; w.onmessage = (e) => got.push(JSON.parse(e.data)); await new Promise((r, j) => { w.onopen = r; w.onerror = () => j(new Error('連不上')); }); await W(150);
  return { got, s: (o) => w.send(JSON.stringify(o)), last: (t) => got.filter((d) => d.t === t).at(-1), close: () => w.close() }; };
const run = Math.random().toString(36).slice(2, 8), id = (n) => `test-${run}-${n}`;
const play = async (c, sec, kills) => { c.s({ t: 'g0' }); await W(sec * 1000); const c0 = c.got.filter((d) => d.t === 'res').length, t = Date.now(); for (let i = 0; i < kills; i++) c.s({ t: 'gk' }); c.s({ t: 'g1' }); while (c.got.filter((d) => d.t === 'res').length === c0 && Date.now() - t < 5000) await W(20); console.log('     回覆耗時', Date.now() - t, 'ms'); return c.last('res').n; };
const A = await open(), B = await open();
ok('連線就收到榜單', Array.isArray(A.last('hi').b), A.last('hi').b.length);
A.s({ t: 'g1' }); await W(150); ok('沒開局就結束 → null', A.last('res').n === null, A.last('res'));
A.s({ t: 'gn', m: '偷上榜', id: id('a') }); await W(150); ok('沒成績不能上榜', !A.last('nm'), A.last('nm') ?? null);
let n = await play(A, 3, 100); ok('3 秒灌 100 台 → 只收 4～5 次（第 5 台算 2）', n >= 4 && n <= 6, n);
A.s({ t: 'gn', m: 'f u c k', id: id('a') }); await W(150); ok('髒話暱稱被拒', A.last('nm').r === 0, A.last('nm'));
A.s({ t: 'gn', m: '<b>超過八個字的暱稱測試', id: id('a') }); await W(200); ok('可重新填、截成 8 字', A.last('nm').r > 0, A.last('nm'));
ok('別人即時收到榜單', B.last('b')?.b.some((e) => e.m === '<b>超過八個字'.slice(0, 8)), B.last('b')?.b);
ok('榜單不外洩裝置代號', !JSON.stringify(B.got).includes(run), null);
n = await play(A, 1, 1); const c0 = A.got.filter((d) => d.t === 'nm').length, b0 = B.got.filter((d) => d.t === 'b').length; A.s({ t: 'gn', m: '改名', id: id('a') }); for (let i = 0; i < 50 && (A.got.filter((d) => d.t === 'nm').length === c0 || B.got.filter((d) => d.t === 'b').length === b0); i++) await W(100); ok('較差成績不覆蓋最佳', n === 1 && A.last('nm').n >= 4 && !B.last('b').b.some((e) => e.m.startsWith('<b>超')), [A.last('nm'), B.last('b').b]);
n = await play(B, 4.5, 5); ok('第 5 台金色算 2 → 6', n === 6, n);
n = await play(B, 13, 13); ok('13 次擊落 → 15', n === 15, n); // 5、10 為金色
B.s({ t: 'gn', m: '登頂者', id: id('b') }); await W(600); { const c = A.got.filter((d) => d.c).at(-1)?.c, top = B.last('b').b[0]; ok('換人登頂才通知全場', top.m !== '登頂者' || c?.m === '登頂者', [c ?? null, top]); const k = A.got.filter((d) => d.c).length; await play(B, 1, 1); B.s({ t: 'gn', m: '登頂者', id: id('b') }); await W(600); ok('同一人更新不重複通知', A.got.filter((d) => d.c).length === k, k); }
B.s({ t: 'gk' }); B.s({ t: 'g1' }); await W(150); ok('未開局的擊落不算', B.last('res').n === null, B.last('res'));
A.close(); B.close(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
