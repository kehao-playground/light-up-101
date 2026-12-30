// 彈幕：從畫面右緣進場，一路飛到左緣。有給 x 的（彩蛋、UFO 提示）則在原地蹦出來，停一下，再往左飛出。內容一律以 textContent 寫入
const box = document.getElementById('fly'), lanes = [], H = 36;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function danmaku(text, x, y, color, mine) {
  if (box.childElementCount > 26) box.firstElementChild.remove();
  const el = document.createElement('span'); el.textContent = text; el.style.color = color; if (mine) el.className = 'me';
  box.append(el);
  const W = innerWidth, w = el.offsetWidth, now = performance.now(), top = 104, n = Math.max(3, Math.floor((innerHeight * 0.62 - top) / H));
  // 找離煙火最近、目前沒人用的一道
  const want = y == null ? Math.floor(Math.random() * n) : Math.round((y * innerHeight - top) / H);
  const order = [...Array(n).keys()].sort((a, b) => Math.abs(a - want) - Math.abs(b - want));
  const lane = order.find((i) => (lanes[i] || 0) < now) ?? order[0], Y = top + lane * H;
  const speed = 95 + Math.min(70, w * 0.12), X = x == null ? W : Math.max(8, Math.min(W - w - 8, x * W - w / 2)), hold = x == null ? 0 : 1100, fly = ((X + w + 20) / speed) * 1000, D = hold + fly;
  lanes[lane] = now + hold + ((w + 40) / speed) * 1000;
  const still = Math.max(8, Math.min(X, W - w - 8)), at = (q, s) => `translate(${q}px,${Y}px) scale(${s})`;
  const k = hold ? [{ transform: at(X, 0.2), opacity: 0, offset: 0 }, { transform: at(X, 1.18), opacity: 1, offset: 180 / D }, { transform: at(X, 1), offset: 300 / D }, { transform: at(X, 1), offset: hold / D }, { transform: at(-w - 20, 1), offset: 1 }]
    : [{ transform: at(X, 1) }, { transform: at(-w - 20, 1) }];
  el.animate(calm ? [{ transform: at(still, 1), opacity: 1 }, { transform: at(still, 1), opacity: 0 }] : k, { duration: calm ? 4000 : D, easing: 'linear', fill: 'both' }).onfinish = () => el.remove();
}
