// 西裝五人組：骨架、姿勢與 56 拍無縫循環編舞
import * as THREE from 'three';
import { Mesher, blockMat, rgb, STAGE_Z } from './voxel.js';

export const BPM = 133, LOOP = 56, FREEZE = [52, 56];
const SKIN = rgb(0xe3ad84);
const SUITS = [
  { suit: 0x1c2126, pipe: 0x2f8f78, shirt: 0x12403c, hair: 0x15141c, long: 1 },
  { suit: 0x38202b, pipe: 0xb98a5c, shirt: 0xe79aa8, hair: 0x5e3d2a, wavy: 1 },
  { suit: 0x1f55d6, pipe: 0xf2f6ff, shirt: 0xffffff, hair: 0x18171f, hero: 1 },
  { suit: 0x22202a, pipe: 0x7d7886, shirt: 0x8e1f38, hair: 0x4a4348, beard: 1, cuff: 0x8e1f38 },
  { suit: 0xebe3d0, pipe: 0xb9ab8c, shirt: 0x15485e, hair: 0x18171f },
];

function part(min, max, at, s = 1) {
  return new THREE.Mesh(new Mesher().add(min, max, at, { s, back: true, jitter: 0.05 }).geometry(), blockMat);
}
const joint = (parent, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

function person(o) {
  const S = { c: rgb(o.suit) }, D = { c: rgb(o.suit).map((v) => v * 0.62) }, W = { c: rgb(o.shirt) }, C = { c: rgb(o.cuff ?? (o.hero ? 0xffffff : o.shirt)) }, P = { c: rgb(o.pipe), e: rgb(o.pipe).map((v) => v * 0.12) }, K = { c: SKIN }, H = { c: rgb(o.hair) };
  const shoe = { c: rgb(o.suit === 0xebe3d0 ? 0x2a2630 : 0x14121a) }, dark = { c: [0.01, 0.008, 0.012] }, white = { c: [0.95, 0.95, 0.95] };
  const root = new THREE.Group(), pelvis = joint(root, 0, 12), torso = joint(pelvis, 0, 0), head = joint(torso, 0, 12);
  const wide = o.hero ? 5 : 4;
  torso.add(part([-wide, -1, -2], [wide, 12, 3], (x, y, z) => {
    const ax = x >= 0 ? x : -x - 1, open = o.hero ? (y > 9 ? 1 : 2) : y > 2 ? 1 : 0;
    if (z === 2) { // 外層：衣襟敞開，領緣與尖角肩線滾邊
      if (ax <= open || y > 11) return null;
      if (ax === open + 1) return y > 7 ? (y === 8 ? P : D) : P;
      return y === 9 + (ax === wide - 1 ? 1 : 0) ? P : S;
    }
    if (y === -1) return z === -2 || ax > 2 ? S : null;
    if (z === 1 && ax <= open) return y === 0 ? (ax ? dark : { c: rgb(0xe8c46a) }) : y > 9 && ax === 0 ? K : W;
    if (z === -2 && y === (ax < 2 ? 8 : 9)) return P;
    return S;
  }));
  head.add(part([-5, 0, -5], [5, 10, 5], (x, y, z) => {
    const ax = x >= 0 ? x : -x - 1, az = z >= 0 ? z : -z - 1;
    if (ax === 4 || az === 4 || y > 7) { // 頭髮外層
      if (y > 9 || ax > 4 || (y === 9 && (ax > 3 || az > 3))) return null;
      if (z === 4) return y === 7 && x < 3 && x > -4 ? H : y === 8 ? H : null;
      if (o.beard) return y === 8 && ax < 4 && az < 4 ? H : null;
      if (o.long && az < 5 && ax === 4 && z < 3 && y > 0) return H;
      if (o.wavy && y === 9 && (x + z) & 1) return null;
      return y > 7 || (z < 1 && y > (z < -3 ? 2 : 4)) ? H : null;
    }
    if (z === 3) {
      if (y === 4 && (ax === 1 || ax === 2)) return ax === 1 ? dark : white;
      if (y === 5 && (ax === 1 || ax === 2)) return H;
      if (y === 3 && ax === 0) return { c: SKIN.map((v) => v * 0.8) };
      if (y === 1 && ax < 2) return { c: rgb(0x9a4440) };
      if (o.beard && y === 2 && ax < 3) return H;
      if (o.beard && y === 0) return H;
    }
    return K;
  }));
  const limb = (px, py, parent, a, b) => {
    const top = joint(parent, px, py), low = joint(top, 0, -6);
    top.add(part([-2, -6, -2], [2, 1, 2], a)); low.add(part([-2, -7, -2], [2, 0, 3], b));
    return [top, low];
  };
  const sleeve = () => S;
  const fore = (x, y, z) => (z === 2 ? null : y < -4 ? K : y === -4 ? C : y === -3 ? P : S);
  const [aR, eR] = limb(wide + 2, 11, torso, sleeve, fore), [aL, eL] = limb(-wide - 2, 11, torso, sleeve, fore);
  const shin = (x, y, z) => (y < -4 ? shoe : z === 2 ? null : S);
  const [hR, kR] = limb(2, 0, pelvis, sleeve, shin), [hL, kL] = limb(-2, 0, pelvis, sleeve, shin);
  // 比讚：前臂朝鏡頭時，-y 是正面、+z 是上方。半格方塊，拇指又粗又短、靠內側，才不會像別的手指
  const thumbs = [[eR, -1], [eL, 1]].map(([e, inn]) => {
    const t = part([-5, -16, -5], [5, -7, 11], (x, y, z) => {
      const u = inn < 0 ? x : -x - 1; // u 小的一側為內側
      if (z < 4) {
        if (y === -16) return u < 3 && z >= -4 ? (z % 2 ? { c: SKIN.map((v) => v * 0.5) } : K) : null; // 四根收起的手指
        return (Math.abs(u + 0.5) > 4 && (z < -4 || z > 2)) ? null : K;
      }
      const lean = z > 7 ? 1 : 0; // 拇指微微後仰
      if (z < 5) return u < 3 && y > -15 && y < -8 ? K : null;
      return u >= -5 && u < 0 && y >= -14 + lean && y < -9 + lean && !(z === 10 && (u === -5 || u === -1)) ? K : null;
    }, 0.5);
    e.add(t); return t;
  });
  // 張開的十指、喊叫的嘴
  const hands = [eR, eL].map((e) => { const t = part([-3, -11, -1], [3, -6, 1], (x, y, z) => (y > -9 ? (Math.abs(x + 0.5) < 2.6 ? K : null) : z === 0 && x % 2 === 0 ? K : null)); e.add(t); return t; });
  const mouth = part([-1, 0, 4], [1, 3, 5], (x, y) => (y === 2 ? { c: [0.9, 0.9, 0.9] } : { c: rgb(0x5a1820) })); head.add(mouth);
  root.scale.setScalar(o.hero ? 0.33 : 0.3);
  return { root, pelvis, torso, head, aR, eR, aL, eL, hR, kR, hL, kL, thumbs, hands, mouth, cur: null };
}

// 姿勢向量：骨盆 xy、roll、軀幹 xz、頭 xyz、八個關節 xyz，再接 yaw、跳高、比讚、張手、嘴、pitch
const J = ['aR', 'eR', 'aL', 'eL', 'hR', 'kR', 'hL', 'kL'], YAW = 32;
const pose = (p) => {
  const v = [p.px || 0, (p.py ?? 12) + 1, p.roll || 0, p.tx || 0, p.tz || 0, p.hx || 0, p.hy || 0, p.hz || 0];
  J.forEach((j) => v.push(...(p[j] || [0, 0, 0])));
  v.push(p.yaw || 0, p.jump || 0, p.thumb || 0, p.splay || 0, p.shout || 0, p.pitch || 0);
  return v;
};
const mirror = (a) => [a[0], -a[1], -a[2]];
const both = (a, e) => ({ aR: a, eR: e, aL: mirror(a), eL: mirror(e) });
const HEAD = both([0.25, 0, 2.35], [0, 0, 2.05]), HANG = both([0, 0, 0.14], [-0.12, 0, 0]);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const legs = (hR, kR, hL, kL) => ({ hR, kR, hL, kL });
// d＝1 外八深蹲，0 併腿站直
const stance = (d, w = 1) => ({ py: 12 - d * 3.3, ...legs([-0.55 * d, 0, 0.05 + 0.75 * d * w], [0.8 * d, 0, -0.62 * d * w], [-0.55 * d, 0, -0.05 - 0.75 * d * w], [0.8 * d, 0, 0.62 * d * w]) });
const THUMB = (p) => ({ ...both([-1.45 - p * 0.08, 0, 0.1], [-0.08, 0, 0]), thumb: 1 });

function target(i, b, now) {
  const side = i - 2, s = Math.sin(b * Math.PI), on = 0.5 + 0.5 * Math.cos(b * Math.PI * 2), sq = ss(0.2, 0.8, on);
  if (b < 0) { const w = Math.sin(now * 1.8 + i); return pose({ tz: w * 0.04, hy: w * 0.3, ...HANG, ...stance(0) }); }
  if (b < 8) { // 抱頭、交叉腿踏步
    const f = Math.floor(b) % 2 ? 1 : -1, lift = Math.abs(s), c = 0.27;
    return pose({ jump: b < 1 ? 5 * Math.sin(Math.PI * b) : 0, px: -f * 0.7, py: 11.4 + lift * 0.5, roll: f * 0.05, tz: -f * 0.07, ...HEAD, ...legs([f > 0 ? -0.28 : 0.2, 0, -c], [0.12, 0, 0], [f > 0 ? 0.2 : -0.28, 0, c], [0.12, 0, 0]) });
  }
  if (b < 16) return pose({ ...stance(sq), ...THUMB(sq), hx: -0.12 * sq, shout: i === 2 && b > 10 ? 1 : 0 }); // 比讚，蹲與併腿交替
  if (b < 24.2) { // 抱頭外八蹲；第 20 拍轉身背對
    const d = 0.62 + 0.38 * on;
    return pose({ ...stance(d), px: s * 1.3, tz: -s * 0.1, hz: s * 0.08, ...HEAD, yaw: Math.PI * ss(19.6, 20.4, b), jump: 4 * Math.sin(Math.PI * ss(19.6, 20.5, b)) });
  }
  if (b < 28) { // 跳轉回正面，握拳大喊
    const j = Math.sin(Math.PI * ss(24.2, 25.1, b));
    return pose({ ...stance(0.25 + 0.2 * on), yaw: Math.PI * (1 + ss(24.2, 25, b)), jump: j * 6, tz: s * 0.1, hy: s * 0.25, hx: -0.1, ...both([-0.75, 0, 0.35], [-1.9, 0, 0]), shout: 1 });
  }
  if (i === 3 && b >= 30 && b < 33) { // 平頭：高踢、騰空、背摔
    if (b < 30.6) return pose({ py: 12, tx: -0.2, aR: [-0.3, 0, 2.6], aL: [0.2, 0, -1.2], hR: [-2.1, 0, 0.1], hL: [0.1, 0, 0] });
    const f = ss(30.6, 31.3, b), up = ss(32.3, 33, b);
    return pose({ py: 12 - 9.4 * f * (1 - up) - up * 2, pitch: -1.5 * f * (1 - up), jump: 7 * Math.sin(Math.PI * ss(30.5, 31.2, b)), ...both([0, 0, 1.5], [0, 0, 0.2]), hR: [-1.35 * (1 - up), 0, 0.25], kR: [0.4, 0, 0], hL: [-1.0 * (1 - up), 0, -0.25], kL: [0.7, 0, 0], shout: 1 });
  }
  if (b < 30) { // 比讚，左右單腳跳踢
    const R = Math.floor(b * 2) % 2, h = Math.abs(Math.sin(b * Math.PI * 2)), k = [-1.0 * h, 0, 0.18], kn = [0.75 * h, 0, 0], o = [0.05, 0, 0.05];
    return pose({ jump: h * 3.4, ...THUMB(h), shout: +(i === 2), ...(R ? legs(k, kn, mirror(o), [0.1, 0, 0]) : legs(o, [0.1, 0, 0], mirror(k), kn)) });
  }
  if (b < 32) return pose({ ...stance(0.45, 1.1), ...THUMB(0) }); // 其餘四人不動如山
  if (b < 40) {
    if (b >= 36 && b < 38) return pose({ ...stance(0.75, 1.15), px: s * 2.2, roll: s * 0.12, tz: -s * 0.2, ...HANG }); // 垂手左右擺
    return pose({ ...stance(sq * 0.85), px: s * 0.8, ...both([-0.25, 0, 0.35 + 1.15 * sq], [-1.7 * (1 - sq), 0, 0.05]), shout: i === 2 ? sq : 0 }); // 張臂開合
  }
  if (b < 46) { const d = Math.sin(Math.PI * ss(40.4, 45.4, b)); return pose({ py: 12 - 6.6 * d, ...HANG, ...legs([-1.2 * d, 0, 0.1], [2.05 * d, 0, 0], [-1.2 * d, 0, -0.1], [2.05 * d, 0, 0]) }); } // 面癱下蹲再起
  if (b < FREEZE[0]) { // 藍西裝繞圈找位置，其餘等他
    if (i !== 2) return pose({ ...stance(0.08), ...HANG, hy: -Math.sign(side) * 0.35 });
    if (b < 46.8) return pose({ py: 11.6, tz: -0.2, yaw: 0.3, aR: [-1.3, 0, -0.9], eR: [-0.5, 0, 0], aL: [0.3, 0, -0.4], hR: [0, 0, 0.15], hL: [0, 0, -0.15] });
    const u = ss(46.8, 51, b), w = Math.sin(b * Math.PI * 2), dive = ss(51, 52, b);
    return pose({ py: 10.6 - dive * 3, px: Math.sin(u * 6.28) * 5, tx: 0.3 + dive * 0.7, yaw: u * 6.283, aL: [-0.7 - dive * 0.8, 0, -0.4], aR: [-0.5, 0, 0.8], eL: [-0.5 + dive * 0.4, 0, 0], eR: [-0.9, 0, 0], ...legs([-0.5 * w - 0.2, 0, 0.12], [0.5, 0, 0], [0.5 * w - 0.2, 0, -0.12], [0.5, 0, 0]) });
  }
  // 單手撐地定格；四人弓步、十指張開獻上。第 56 拍副歌落下時彈起，接回第 0 拍
  return i === 2
      ? pose({ px: 3, py: 23.9 + Math.sin(b * 3) * 0.1, roll: 2.42, hz: -0.3, hy: 0.15, aL: [0, 0, -2.42], aR: [-0.12, 0, 2.08], eR: [0, 0, 2.12], hR: [-0.06, 0, 1.3], hL: [-0.1, 0, 0.18], kL: [0, 0, 1.15] })
      : pose({ py: 9.8, tx: 0.24, yaw: -Math.sign(side) * 1.15, hx: -0.12, aR: [-1.5 + Math.sin(b * 9 + i) * 0.03, -0.1, 0.1], aL: [-1.36, 0.1, -0.1], eR: [-0.1, 0, 0], eL: [-0.1, 0, 0], ...legs([-0.85, 0, 0.1], [0.8, 0, 0], [0.62, 0, -0.1], [0.2, 0, 0]), splay: 1 });
}

export function buildCrew() {
  const group = new THREE.Group();
  // 彩虹舞台
  const RB = [0xe5484d, 0xf0883e, 0xf4c842, 0x46a86b, 0x3f78d8, 0x8a56c8].map(rgb), M = new Mesher();
  M.add([-20, 0, -6], [20, 2, 6], (x, y, z) => (y === 0 ? { c: rgb(0x2a2450), e: z === 5 && x % 3 === 0 ? [2.0, 1.1, 0.4] : null }
    : { c: RB[Math.floor((z + 6) / 2)], e: RB[Math.floor((z + 6) / 2)].map((v) => v * 0.28) }), { o: [0, 0, STAGE_Z] });
  group.add(new THREE.Mesh(M.geometry(), blockMat));
  const beams = [];
  const crew = SUITS.map((s, i) => {
    const p = person(s);
    p.root.position.set((i - 2) * 7, 2, STAGE_Z + [-2.4, -0.8, 1.6, -0.8, -2.4][i]);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { c: { value: new THREE.Vector3(...RB[[0, 1, 4, 3, 5][i]]) }, a: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 c;uniform float a;varying vec2 u;void main(){float e=smoothstep(0.,.5,.5-abs(u.x-.5));gl_FragColor=vec4(c*a*e*pow(clamp(1.-u.y,0.,1.),1.6),1.);}',
    });
    // clamp 不可省：抗鋸齒會在邊緣外取樣，u.y 略大於 1 時負數開次方得 NaN，iPhone 上會讓整個畫面消失
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 60), mat);
    beam.position.set((i - 2) * 7.4, 32, STAGE_Z - 6);
    beams.push(beam); group.add(beam, p.root);
    return p;
  });
  const update = (b, dt, now) => {
    crew.forEach((p, i) => {
      const t = target(i, b, now);
      p.cur ||= t.slice();
      const k = 1 - Math.exp(-dt * (b >= FREEZE[0] && b < FREEZE[1] ? 14 : 20));
      while (p.cur[YAW] - t[YAW] > 3.3) p.cur[YAW] -= 6.2832; // 轉圈後就近對齊，不倒轉
      for (let n = 0; n < t.length; n++) p.cur[n] += (t[n] - p.cur[n]) * k;
      const c = p.cur;
      p.pelvis.position.set(c[0], c[1], 0); p.pelvis.rotation.set(c[37], 0, c[2]);
      p.torso.rotation.set(c[3], 0, c[4]); p.head.rotation.set(c[5], c[6], c[7]);
      J.forEach((j, n) => p[j].rotation.set(c[8 + n * 3], c[9 + n * 3], c[10 + n * 3]));
      p.root.rotation.y = c[YAW]; p.root.position.y = 2 + c[33] * p.root.scale.y;
      p.thumbs.forEach((q) => { q.visible = c[34] > 0.5; }); p.hands.forEach((q) => { q.visible = c[35] > 0.5; }); p.mouth.visible = c[36] > 0.5;
      const u = beams[i].material.uniforms.a, want = b >= 0 ? 0.75 + 0.35 * Math.cos(b * Math.PI * 2) : 0.16;
      u.value += (want - u.value) * k * 0.6;
      beams[i].rotation.z = Math.sin(now * 0.8 + i * 1.3) * (b >= 0 ? 0.16 : 0.05);
    });
  };
  return { group, update };
}
