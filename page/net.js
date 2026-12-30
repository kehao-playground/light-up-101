// 多人連線。連不上（例如放在 claude.ai）就安靜地單機玩
export function join({ fire, count, board, result, named, crown }) {
  let ws, me = null, tries = 0, dead = !!window.claude || !/^https?:$/.test(location.protocol);
  function open() {
    if (dead) return;
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onmessage = (e) => {
      let d; try { d = JSON.parse(e.data); } catch { return; }
      if (d.t === 'hi') { me = d.id; tries = 0; }
      if (typeof d.n === 'number') count(d.n);
      if (d.b) board(d.b);
      if (d.c) crown(d.c);
      if (d.t === 'res') result(d.n);
      if (d.t === 'nm') named(d.r, d.n, d.k);
      if (d.t === 'f') d.a.forEach((f, i) => { if (f.i !== me) setTimeout(fire, i * 60, f); });
    };
    ws.onclose = () => { count(0); if (me === null && tries > 2) { dead = true; return; } setTimeout(open, Math.min(20000, 1000 * 2 ** tries++) * (0.7 + Math.random() * 0.6)); };
  }
  open();
  return { fire(f) { if (ws?.readyState === 1) ws.send(JSON.stringify(f)); }, game(t, o) { if (ws?.readyState !== 1) return false; ws.send(JSON.stringify({ t, ...o })); return true; }, get id() { return me; } };
}
