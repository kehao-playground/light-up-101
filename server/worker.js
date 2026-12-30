// 點亮 101 多人伺服器：轉送煙火與彈幕（不儲存，送出後就消失），以及 UFO 挑戰排行榜（只存玩家自己填的暱稱、台數、隨機裝置代號）
import { DurableObject } from 'cloudflare:workers';

const MAX = 300, SAY = 20, seg = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' });
const BAD = /(幹你|操你|幹您|肏|屌你|雞掰|機掰|婊子|賤人|智障|死全家|支那|fuck|shit|bitch|nigg|cunt|faggot|https?:|www\.|\.com|\.tw|line\s*id|加賴)/i;
const num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null);

export function words(v, max) { // 清掉控制字元與過長內容；含髒話或網址就回空字串
  let m = typeof v === 'string' ? v.slice(0, 200).normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, (c) => (c === '\u200d' ? c : '')).replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim() : '';
  m = [...seg.segment(m)].slice(0, max).map((s) => s.segment).join('').trim();
  const k = m.normalize('NFKC'); // 全形字也要擋，但顯示保留原樣
  return BAD.test(k.replace(/[\s.*_-]/g, '')) || BAD.test(k) ? '' : m;
}
export function clean(d) { // 驗證並重組，不轉送任何未知欄位
  if (!d || typeof d !== 'object') return null;
  const f = { x: num(d.x, -190, 190), y: num(d.y, 60, 275), z: num(d.z, -190, 190), p: num(d.p, 0, 1), k: num(d.k, 0, 3), c: num(d.c, 0, 5) };
  if (Object.values(f).includes(null)) return null;
  f.k |= 0; f.c |= 0;
  f.m = words(d.m, SAY);
  return f;
}

// UFO 挑戰：台數由伺服器數。每第 5 台是金色 UFO，算 2 台；擊落間隔平均至少 1 秒、只收開局後 66 秒內的。換 BOARD 名稱就是清空排行榜
const BOARD = 'ufo-2026', KEEP = 200, TOP = 10, NAME = 8, SPAN = 66000;

export class Sky extends DurableObject {
  out = []; timer = null; list = null;
  board() { return (this.list ??= this.ctx.storage.kv.get(BOARD) ?? []); }
  top() { return this.board().slice(0, TOP).map((e) => ({ m: e.m, n: e.n, k: e.k })); }
  game(ws, s, d, now) {
    const tell = (o) => ws.send(JSON.stringify(o));
    if (d.t === 'g0') { s.g = { at: now, d: 0, n: 0, ms: 0 }; s.r = null; }
    else if (d.t === 'gk') { const g = s.g, ms = g && now - g.at; if (g && ms <= SPAN && g.d < 1 + ms / 1000) { g.d++; g.n += g.d % 5 ? 1 : 2; g.ms = ms; } }
    else if (d.t === 'g1') { s.r = s.g ? { n: s.g.n, ms: s.g.ms } : null; s.g = null; tell({ t: 'res', n: s.r ? s.r.n : null }); }
    else if (d.t === 'gn') {
      const m = words(d.m, NAME), id = typeof d.id === 'string' && /^[\w-]{8,40}$/.test(d.id) ? d.id : null;
      if (!s.r?.n || !id) return;
      if (!m) { tell({ t: 'nm', r: 0 }); return; }
      const L = this.board(), first = L[0]?.id, old = L.find((e) => e.id === id), better = !old || s.r.n > old.n || (s.r.n === old.n && s.r.ms < old.ms);
      const e = { ...(better ? s.r : { n: old.n, ms: old.ms }), id, m, k: old?.k ?? crypto.randomUUID().slice(0, 8) }; // k：公開的列代號，讓本人認得自己那一列
      this.list = [...L.filter((x) => x.id !== id), e].sort((p, q) => q.n - p.n || p.ms - q.ms).slice(0, KEEP);
      this.ctx.storage.kv.put(BOARD, this.list); s.r = null;
      tell({ t: 'nm', r: this.list.indexOf(e) + 1, n: e.n, k: e.k });
      const b = JSON.stringify({ t: 'b', b: this.top(), ...(this.list[0] === e && first !== id ? { c: { m, n: e.n } } : {}) }); // c：換人登頂
      for (const w of this.ctx.getWebSockets()) { try { w.send(b); } catch { /* 正在關閉 */ } }
    }
  }
  fetch() {
    const all = this.ctx.getWebSockets();
    if (all.length >= MAX) return new Response('full', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair()), id = crypto.randomUUID().slice(0, 8);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, tok: 6, at: Date.now(), say: 0 });
    server.send(JSON.stringify({ t: 'hi', id, n: all.length + 1, b: this.top() }));
    this.flush();
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 600) return;
    const s = ws.deserializeAttachment(), now = Date.now();
    if (raw.startsWith('{"t":"g')) { let d; try { d = JSON.parse(raw); } catch { return; } this.game(ws, s, d, now); ws.serializeAttachment(s); return; }
    s.tok = Math.min(6, s.tok + ((now - s.at) / 1000) * 2); s.at = now; // 每秒 2 發，最多連放 6 發
    let f = null; if (s.tok >= 1) { try { f = clean(JSON.parse(raw)); } catch { /* 忽略壞資料 */ } }
    if (f) { s.tok--; if (f.m) { if (now - s.say < 1200) f.m = ''; else s.say = now; } f.i = s.id; this.out.push(f); this.flush(); }
    ws.serializeAttachment(s);
  }
  webSocketClose() { this.flush(); }
  webSocketError() { this.flush(); }
  flush() { // 合併 100 ms 內的訊息，人多時降低傳送量；有字的優先
    this.timer ??= setTimeout(() => {
      this.timer = null;
      const a = this.out.sort((p, q) => !!q.m - !!p.m).slice(0, 14), open = this.ctx.getWebSockets().filter((w) => w.readyState === 1); this.out = [];
      const msg = JSON.stringify({ t: 'f', n: open.length, a });
      for (const w of open) { try { w.send(msg); } catch { /* 正在關閉 */ } }
    }, 100);
  }
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname !== '/ws') return env.ASSETS ? env.ASSETS.fetch(req) : new Response('not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    const o = req.headers.get('Origin'); if (!o || new URL(o).host !== u.host) return new Response('forbidden', { status: 403 });
    return ctx.exports.Sky.getByName('taipei').fetch(req);
  },
};
