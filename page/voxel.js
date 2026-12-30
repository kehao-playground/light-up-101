// 方塊網格產生器、共用材質、台北 101 與周邊街景
import * as THREE from 'three';

export const TIERS = 8, TIER_H = 18, TIER_Y = 32, STAGE_Z = 78;
export const hash = (x, y = 0, z = 0) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export const rgb = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255].map((v) => v ** 2.2);

// 六個面：法線、兩個切線方向（u × v = n）
const FACES = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

export class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.u = []; this.k = []; this.i = []; }
  // at(x,y,z) 回傳 null 或 {c, e?, tier?, led?}；只輸出外露面並烘 AO
  add(min, max, at, { s = 1, o = [0, 0, 0], back = false, jitter = 0.12 } = {}) {
    const [X, Y, Z] = [0, 1, 2].map((a) => max[a] - min[a]);
    const cells = new Array(X * Y * Z);
    for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++)
      cells[x + X * (z + Z * y)] = at(x + min[0], y + min[1], z + min[2]) || null;
    const get = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= X || y >= Y || z >= Z ? null : cells[x + X * (z + Z * y)]);
    for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) {
      const m = get(x, y, z);
      if (!m) continue;
      const j = 1 + (hash(x + min[0], y + min[1], z + min[2]) - 0.5) * 2 * jitter;
      FACES.forEach(([n, u, v], f) => {
        if (get(x + n[0], y + n[1], z + n[2])) return;
        if (!back && f === 5) return;
        if (f === 3 && !back && y === 0) return;
        const base = this.p.length / 3, ao = [];
        const led = m.led ? m.led(f, x + min[0], y + min[1], z + min[2]) : null;
        for (const [a, b] of CORNERS) {
          const pos = [x + min[0], y + min[1], z + min[2]].map((q, t) => (q + 0.5 + (n[t] + a * u[t] + b * v[t]) / 2) * s + o[t]);
          this.p.push(...pos);
          this.n.push(...n);
          const q = [x + n[0], y + n[1], z + n[2]];
          const s1 = !!get(q[0] + a * u[0], q[1] + a * u[1], q[2] + a * u[2]);
          const s2 = !!get(q[0] + b * v[0], q[1] + b * v[1], q[2] + b * v[2]);
          const s3 = !!get(q[0] + a * u[0] + b * v[0], q[1] + a * u[1] + b * v[1], q[2] + a * u[2] + b * v[2]);
          const w = s1 && s2 ? 0 : 3 - s1 - s2 - s3;
          ao.push(w);
          this.c.push(...m.c.map((h) => Math.min(1, h * j)), 0.4 + w * 0.2);
          this.e.push(...(m.e || [0, 0, 0]));
          this.u.push((a + 1) / 2, (b + 1) / 2);
          this.k.push(m.tier ?? 9, led ? led[0] : -1, led ? led[1] : -1);
        }
        if (ao[0] + ao[2] > ao[1] + ao[3]) this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else this.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      });
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s));
    A('position', this.p, 3); A('normal', this.n, 3); A('aCol', this.c, 4); A('aEmit', this.e, 3); A('aUv', this.u, 2); A('aKey', this.k, 3);
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1));
    return g;
  }
}

export const ledData = new Uint8Array(16 * 16 * TIERS * 4);
export const ledTex = new THREE.DataTexture(ledData, 16, 16 * TIERS);
ledTex.magFilter = ledTex.minFilter = THREE.NearestFilter;

export const uni = {
  uLed: { value: ledTex },
  uTier: { value: new Array(11).fill(0) }, // 0–7 塔節、8 塔頂、9 其他、10 微風南山的窗
  uOT: { value: 0 }, // 加班彩蛋：0→1 窗戶一格格亮，0→-1 一格格熄
  uFP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
  uFC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  uFog: { value: new THREE.Vector3(0.105, 0.05, 0.12) },
  uPulse: { value: 0 },
};
uni.uTier.value[9] = uni.uTier.value[10] = 1;

const LIGHT = `// 天光、月光、地平線暖光
      vec3 L=mix(vec3(.07,.045,.10),vec3(.13,.17,.36),n.y*.5+.5);
      L+=vec3(.42,.50,.85)*max(dot(n,normalize(vec3(-.55,.6,.6))),0.)*.75;
      L+=vec3(.9,.34,.18)*max(dot(n,normalize(vec3(.8,-.12,.25))),0.)*.34;
      for(int i=0;i<4;i++){ vec3 d=uFP[i].xyz-vW; float r=length(d); L+=uFC[i]*uFP[i].w*(max(dot(n,d/r),0.)*.8+.2)/(1.+r*r*.0009); }`;

export const blockMat = new THREE.ShaderMaterial({
  uniforms: uni,
  vertexShader: `
    attribute vec4 aCol; attribute vec3 aEmit, aKey; attribute vec2 aUv;
    uniform float uTier[11];
    varying vec4 vCol; varying vec3 vEmit, vN, vW; varying vec2 vUv, vLed; varying float vLit, vD, vWin;
    void main(){
      vCol=aCol; vEmit=aEmit; vUv=aUv; vLed=aKey.yz; vLit=uTier[int(aKey.x+.5)]; vWin=step(9.5,aKey.x);
      vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal);
      vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v;
    }`,
  fragmentShader: `
    uniform sampler2D uLed; uniform vec4 uFP[4]; uniform vec3 uFC[4]; uniform vec3 uFog; uniform float uPulse, uOT;
    varying vec4 vCol; varying vec3 vEmit, vN, vW; varying vec2 vUv, vLed; varying float vLit, vD, vWin;
    void main(){
      vec3 n=normalize(vN);
      ${LIGHT}
      // 每塊方塊的倒角：上、左受光，下、右收暗
      vec2 fw=fwidth(vUv); float near=1.-smoothstep(.10,.34,max(fw.x,fw.y));
      float hi=max(smoothstep(.86,.95,vUv.y),smoothstep(.12,.04,vUv.x)), lo=max(smoothstep(.12,.04,vUv.y),smoothstep(.88,.96,vUv.x));
      vec3 c=vCol.rgb*L*vCol.a*(1.+near*(hi*.35-lo*.38));
      vec2 q=abs(vUv-.5);
      float dotm=mix(1.,1.-smoothstep(.36,.47,max(q.x,q.y)),near);
      vec3 em=vEmit*(.10+.90*vLit);
      if(vWin>.5&&abs(uOT)>.001){ // 每扇窗有自己的亮燈順序
        vec3 w=floor((vW-n*.4-vec3(58.,0.,-36.))/1.45+.001);
        float on=step(fract(sin(dot(w,vec3(12.9,78.2,37.7)))*4375.5)*.98+.01,abs(uOT));
        em=uOT>0.?mix(em,vec3(1.05,.88,.58),on):em*(1.-on);
      }
      if(vLed.x>=0.){
        vec4 t=texture2D(uLed,(vLed+.5)/vec2(16.,128.));
        em=mix(em*(1.-.88*vLit),t.rgb*t.rgb*2.0*vLit*(1.+uPulse*.45),t.a);
      }
      c+=em*dotm;
      float f=1.-exp(-max(vD-240.,0.)*.0021);
      gl_FragColor=vec4(mix(c,uFog,f),1.);
    }`,
});

// ── 台北 101 ─────────────────────────────────────────────
const JADE = [rgb(0x2f7f7c), rgb(0x276e70), rgb(0x3a918a)], MULL = rgb(0x7cc7b8), SLAB = rgb(0x1b4c55), STONE = rgb(0x9fb4b0);
const GOLD = { c: rgb(0xd99a3c), e: [0.95, 0.45, 0.10] };
const WARM = [1.35, 0.78, 0.30], COOL = [0.55, 0.95, 1.05];

export function buildTower() {
  const M = new Mesher();
  const led = (r, t) => (f, x, y, z) => {
    if (r < 1 || r > 16) return null;
    const col = f === 4 ? x + 8 : f === 0 ? 7 - z : f === 1 ? z + 8 : -1;
    return col >= 0 && col < 16 ? [col, t * 16 + (r - 1)] : null;
  };
  const glass = (a, y, x, z, tier, seed) => {
    const h = hash(x + seed, y, z);
    if (a % 4 === 3) return { c: MULL, tier };
    if (y % 3 === 0) return { c: SLAB, tier };
    return { c: JADE[Math.floor(h * 3)], e: h > 0.68 ? (h > 0.93 ? COOL : WARM).map((v) => v * (0.35 + hash(z, y, x) * 0.5)) : null, tier };
  };
  const strip = (tier) => ({ c: rgb(0xbfe9dc), e: [0.32, 0.85, 0.68], tier });
  const at = (x, y, z) => {
    const ax = x >= 0 ? x : -x - 1, az = z >= 0 ? z : -z - 1, m = Math.max(ax, az), lo = Math.min(ax, az);
    if (y < 26) { // 裙樓：往上收的八層台階
      const st = Math.floor(y / 4), half = 21 - Math.floor(st * 1.35);
      if (y < 7 && az >= half - 1 && ax < 5) return az === half - 1 ? { c: GOLD.c, e: [0.85, 0.45, 0.17] } : null;
      if (m >= half || (m > half - 3 && lo > half - 3)) return null;
      if (y % 4 === 3) return { c: STONE, e: m === half - 1 ? [0.16, 0.34, 0.30] : null };
      return { ...glass(lo, y + 1, x, z, 9, 7) };
    }
    if (y < TIER_Y + 1) { // 收腰與方孔古錢
      const dx = x + 0.5, dy = y - 28.5, r = Math.hypot(m === az ? dx : z + 0.5, dy);
      if (m >= 11 && m <= 12 && r < 5.2) return r > 3.5 || (Math.abs(m === az ? dx : z + 0.5) < 2 && Math.abs(dy) < 2 && !(Math.abs(m === az ? dx : z + 0.5) < 1 && Math.abs(dy) < 1)) ? GOLD : m === 11 ? { c: SLAB } : null;
      if (y >= TIER_Y) return m < 11 ? { c: SLAB, tier: 0 } : null;
      return m < 11 ? glass(lo, y, x, z, 9, 3) : null;
    }
    const ty = y - TIER_Y;
    if (ty < TIERS * TIER_H) { // 八節外斜的竹節
      const t = Math.floor(ty / TIER_H), r = ty % TIER_H;
      const half = r === 0 ? 11 : 11 + Math.floor((r + 2) / 6);
      // 四角如意
      if (r >= 12 && r <= 16 && ax >= half - 1 && az >= half - 1 && ax <= half && az <= half) return r === 13 || r === 15 ? { ...GOLD, tier: t } : { c: MULL, tier: t };
      if (r === 17) return m < half + 1 && !(ax > half - 2 && az > half - 2) ? (m >= half - 1 ? strip(t) : { c: STONE, tier: t }) : null;
      if (m >= half || (ax >= half - 2 && az >= half - 2)) return null;
      if (r === 0) return { c: SLAB, tier: t };
      const g = glass(lo, r, x, z, t, t * 31);
      if (m >= half - 1) g.led = led(r, t);
      return g;
    }
    const c = ty - TIERS * TIER_H; // 塔冠與塔尖
    if (c < 12) return m < 8 && lo < 7 ? (c === 11 ? strip(8) : glass(lo, c, x, z, 8, 5)) : null;
    if (c < 20) return m < 5 ? (c === 19 ? strip(8) : { c: STONE, tier: 8 }) : null;
    if (c < 26) return m < 3 ? { c: MULL, tier: 8 } : null;
    if (c < 47) return m < (c < 38 && c % 4 === 0 ? 2 : 1) ? { c: rgb(0xe9fff6), e: [0.7, 1.5, 1.25], tier: 8 } : null;
    return null;
  };
  M.add([-23, 0, -23], [23, TIER_Y + TIERS * TIER_H + 48, 23], at, { jitter: 0.1 });
  return new THREE.Mesh(M.geometry(), blockMat);
}

// ── 臺北南山廣場與微風南山（Meetup 會場）────────────────────────
// 會場螢幕用的 3×5 點陣字，每列三個位元
const GLYPH = { C: [7, 4, 4, 4, 7], L: [4, 4, 4, 4, 7], A: [7, 5, 7, 5, 5], U: [5, 5, 5, 5, 7], D: [6, 5, 5, 5, 6], E: [7, 4, 7, 4, 7], M: [5, 7, 7, 5, 5], T: [7, 2, 2, 2, 2], P: [7, 5, 7, 4, 4] };
const ink = (str, x, row) => { const g = GLYPH[str[x >> 2]]; return x >= 0 && x < str.length * 4 && x % 4 < 3 && row >= 0 && row < 5 && !!(g[row] >> (2 - x % 4) & 1); };
function addNanShan(M) {
  const X = 58, EDGE = { c: rgb(0xb98d4a), e: [0.62, 0.36, 0.13] }, DARK = rgb(0x1a2036), RIB = rgb(0x3b4464), NIGHT = rgb(0x0c1122);
  // 塔樓：兩片像合掌的板樓，中間一道縫，往上微收，頂端朝縫斜上去
  M.add([-11, 0, -6], [11, 84, 6], (x, y, z) => {
    const half = 11 - Math.floor(y / 30), a = x >= 0 ? x : -x - 1, left = x < 0;
    const top = (left ? 82 : 78) - Math.floor(a * 0.6);
    if (a >= half || y > top) return null;
    if (a === 0) return z > 2 ? null : z === 2 ? { c: EDGE.c, e: EDGE.e.map((v) => v * 1.5) } : { c: DARK }; // 縫裡透光
    const front = z === 5 || z === -6, rim = front && a === half - 1;
    if (rim || (y === top && front)) return EDGE;
    if (y > 65) return y % 4 === 0 ? { c: RIB, e: [0.05, 0.11, 0.13] } : { c: rgb(0x3f7f95), e: COOL.map((v) => v * (0.14 + 0.22 * hash(x, y, z))) }; // 玻璃塔冠
    if (y % 22 === 21) return { c: NIGHT }; // 設備層
    const q = front ? a : z + 6;
    if (q % 2 === 1) return { c: RIB };
    const lit = hash(Math.floor((front ? x : z + 40) / 4), y, front ? 1 : 2) > 0.62 && hash(x, y, z) > 0.25;
    return { c: DARK, tier: 10, e: lit ? [1.0, 0.86, 0.62].map((v) => v * (0.2 + 0.4 * hash(y, x, z))) : null };
  }, { s: 1.45, o: [X, 0, -36] });
  // 商場：三個錯位的盒子，梅花鏤空立面從下往上打暖光，露台種樹
  const lattice = (u, y, y0) => ({ c: rgb(0x8d7a62), e: [1.0, 0.62, 0.27].map((v) => v * ((u + y) % 2 ? 0.62 : 0.16) * (1 - (y - y0) * 0.09)) });
  const terrace = (x, y, seed) => (hash(x >> 1, seed) > 0.4 && (y === 0 || hash(x, seed) > 0.5) ? { c: rgb(0x3b8f62) } : null);
  M.add([-17, 0, -12], [17, 35, 14], (x, y, z) => {
    if (y < 2) return x >= -14 && x < 12 && z < 9 ? { c: NIGHT, e: z === 8 && x % 3 ? [0.45, 0.55, 0.62] : null } : null; // 街面櫥窗
    const box = (x0, x1, z1) => x >= x0 && x < x1 && z < z1, skin = (x0, x1, z1) => x === x0 || x === x1 - 1 || z === z1 - 1 || z === -12;
    if (y < 8) return box(-17, 12, 11) ? (y < 7 && skin(-17, 12, 11) ? lattice(x + z, y, 2) : { c: DARK }) : null;
    if (y < 10) return box(-12, 11, 6) ? { c: NIGHT, e: y === 9 ? [0.8, 0.5, 0.22] : null } : box(-17, 12, 11) && z === 9 ? terrace(x, y - 8, 5) : null;
    if (y < 16) return box(-11, 17, 9) ? (y < 15 && skin(-11, 17, 9) ? lattice(x + z, y, 10) : { c: DARK }) : null;
    if (y < 18) return box(-10, 11, 5) ? { c: NIGHT, e: y === 17 ? [0.8, 0.5, 0.22] : null } : box(-11, 17, 9) && z === 7 ? terrace(x, y - 16, 6) : null;
    if (y < 34) { // 最上層懸挑，正面整片玻璃當會場螢幕
      const i = y === 18 ? 1 : 0;
      if (!box(-14 + i, 12 - i, 14 - i)) return null;
      if (y === 33) return z === 13 || x === -14 || x === 11 ? EDGE : { c: DARK };
      if (z === 13) {
        if (x === -14 || x === 11 || y === 19) return EDGE;
        if (ink('CLAUDE', x + 13, 31 - y)) return { c: [1, 0.4, 0.2], e: [1.15, 0.34, 0.13] };
        return ink('MEETUP', x + 13, 25 - y) ? { c: [1, 1, 1], e: [0.82, 0.76, 0.66] } : { c: NIGHT };
      }
      return skin(-14 + i, 12 - i, 14 - i) ? lattice(x + z, Math.min(y, 26), 18) : { c: DARK };
    }
    return null;
  }, { s: 1.2, o: [X, 0, -4] });
  // 東側的鈦殼迎賓館：多面體，兩端翹起
  M.add([0, 0, 0], [15, 10, 9], (x, y, z) => {
    const hi = 4 + Math.abs(x - 6) * 0.55, lo = Math.max(0, x - 7) * 0.8, e = Math.abs(z - 4) * 0.7;
    return y < hi - e * 0.6 && y >= lo && z >= lo * 0.3 ? { c: rgb(0xc9cede), e: y <= lo + 1 ? [0.5, 0.36, 0.2] : null } : null;
  }, { s: 1.2, o: [80, 0, -22] });
}

// ── 街景、山、樹、雲 ──────────────────────────────────────
export function buildCity() {
  const M = new Mesher();
  const WALL = [0x4a4f7c, 0x5b4672, 0x76506a, 0x3e5a7a, 0x8a6a62, 0x506a78].map(rgb);
  const box = (cx, cz, w, h, d, i, s = 2.4) => {
    const wall = WALL[i % WALL.length], style = i % 4, roof = rgb([0x3d8a78, 0xa8534a, 0x5a5f86][i % 3]);
    const tint = hash(i, 9) > 0.75 ? COOL : WARM;
    M.add([0, 0, 0], [w, h + 5, d], (x, y, z) => {
      if (y >= h) { // 頂樓加蓋、水塔、警示燈
        const rx = x - 1, rz = z - 1;
        if (style === 0 && y < h + 2 && rx >= 0 && rx < w * 0.55 && rz >= 0 && rz < d - 2) return { c: roof };
        if (x >= w - 3 && x < w - 1 && z >= 1 && z < 3 && y < h + 2) return { c: rgb(0xb9c4d2) };
        if (style === 2 && x === (w >> 1) && z === (d >> 1)) return y === h + 4 ? { c: [1, 0.2, 0.15], e: [2.4, 0.22, 0.12] } : { c: rgb(0x8890a8) };
        return null;
      }
      if (y === h - 1) return { c: wall.map((v) => v * 1.5) };
      const edge = x === 0 || x === w - 1 || z === d - 1;
      const q = (z === d - 1 ? x : z), win = style === 1 ? y % 3 !== 0 : style === 3 ? q % 2 === 1 : y % 2 === 1 && q % 3 !== 0;
      if (edge && win && y > 1) {
        const r = hash(x + i * 13, y, z + i);
        return { c: rgb(0x1a2142), e: r > 0.52 ? tint.map((v) => v * (0.15 + 0.75 * hash(y, x, i))) : null };
      }
      if (y < 2 && z === d - 1) return { c: wall, e: [0.9, 0.42, 0.2].map((v) => v * hash(x >> 1, i)) };
      return { c: wall };
    }, { s, o: [cx - w * s / 2, 0, cz - d * s / 2] });
  };
  // [x, z, 寬, 高, 深]，塔的正後方留空給天空
  [[-50, -52, 9, 26, 8], [-76, -30, 10, 34, 9], [-104, -58, 11, 45, 9], [-134, -20, 11, 30, 10], [-62, -104, 11, 38, 7], [-162, -70, 13, 41, 9],
    [-96, 14, 9, 15, 8], [-124, 34, 10, 20, 8], [-160, 20, 12, 26, 9], [-196, -40, 14, 36, 9], [-28, -130, 9, 21, 6],
    [100, -92, 10, 30, 8], [112, -52, 12, 36, 9], [140, -14, 11, 28, 9], [66, -108, 11, 34, 7], [168, -64, 13, 44, 9],
    [94, 18, 10, 14, 8], [126, 36, 10, 22, 8], [164, 22, 12, 27, 9], [200, -36, 14, 38, 9], [30, -136, 9, 18, 6]].forEach((b, i) => box(...b, i));
  addNanShan(M);
  // 行道樹，掛小燈
  const LEAF = [0x2f7a5a, 0x3b8f62, 0x27684f].map(rgb);
  for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) {
    const x0 = sx * (33 + (k % 2) * 3), z0 = 14 + k * 17;
    M.add([-4, 0, -4], [5, 15, 5], (x, y, z) => {
      if (y < 7 && x === 0 && z === 0) return { c: rgb(0x6d4a3a) };
      const r = Math.hypot(x, (y - 9.5) * 1.05, z), h = hash(x + k * 7, y, z + sx);
      if (y > 4 && r < 4.3 - h * 0.9) return { c: LEAF[Math.floor(h * 3)], e: hash(z, x + k, y) > 0.93 ? [2.2, 1.2, 0.45] : null };
      return null;
    }, { o: [x0, 0, z0] });
  }
  // 廣場觀眾，舉著手機
  const TOPS = [0xc9574f, 0x4f79b8, 0xe0b45c, 0x7e63a8, 0x4d9a85, 0xd8d3c8].map(rgb);
  for (let k = 0; k < 46; k++) {
    const sx = k % 2 ? 1 : -1, x0 = sx * (17 + hash(k, 1) * 13), z0 = 34 + hash(k, 2) * 40, top = TOPS[k % 6];
    M.add([-2, 0, -1], [2, 8, 2], (x, y, z) => {
      if (z === 1) return k % 3 === 0 && y === 7 && x === 1 ? { c: [1, 1, 1], e: [1.3, 1.6, 2.0] } : null;
      const b = x >= -1 && x <= 0;
      if (y < 3) return b && z === 0 ? { c: rgb(0x2b2c4a) } : null;
      if (y < 5) return z === 0 ? { c: top } : null;
      if (y < 7) return b ? { c: y === 6 ? rgb(0x2a1d24) : rgb(0xd9a67e) } : null;
      return b ? { c: rgb(0x2a1d24) } : null;
    }, { s: 0.75, o: [x0, 0, z0] });
  }
  const city = new THREE.Mesh(M.geometry(), blockMat);

  const C = new Mesher(), cloudA = (k) => ((k + hash(k, 6)) / 30 - 0.5) * 3.3, cloudR = (k) => 270 + hash(k, 8) * 150;
  for (let k = 0; k < 30; k++) { // 繞著城市排，轉到哪邊都有雲
    const w = 9 + Math.floor(hash(k, 4) * 12), d = 4 + Math.floor(hash(k, 5) * 4);
    C.add([0, 0, 0], [w, 2, d], (x, y, z) => {
      const e = Math.hypot((x + 0.5) / w - 0.5, (z + 0.5) / d - 0.5) * 2 + hash(x + k, z) * 0.4;
      return e < (y ? 0.72 : 1.05) ? { c: rgb(0x7c70ac) } : null;
    }, { s: 7, o: [Math.sin(cloudA(k)) * cloudR(k) - w * 3.5, 128 + hash(k, 7) * 120, -Math.cos(cloudA(k)) * cloudR(k)], back: true, jitter: 0.04 });
  }
  const clouds = new THREE.Mesh(C.geometry(), blockMat);
  return { city, clouds };
}

// ── 遠方城市：每棟只是一個方盒，窗戶與倒角由 shader 依格子算；一次繪製鋪到地平線 ──
export const BLOCK = 40; // 街廓間距，地面 shader 的街道用同一個值
export function buildFar() {
  const P = [], S = [], C = [];
  const put = (x, y, z, cell, w, h, d, seed, c) => { P.push(x, y, z, cell); S.push(w, h, d, seed); C.push(...c); };
  const WALL = [0x4a4f7c, 0x5b4672, 0x76506a, 0x3e5a7a, 0x8a6a62, 0x506a78].map(rgb), R = 600;
  for (let i = -15; i < 15; i++) for (let j = -15; j < 15; j++) {
    const x = (i + 0.5) * BLOCK, z = (j + 0.5) * BLOCK, r = Math.hypot(x, z), a = hash(i, j, 1), b = hash(i, j, 2), c = hash(i, j, 3);
    if (r > R || (z > 84 && z < 156)) continue; // 車道
    const front = z > 156;
    if (front ? r < 440 : Math.abs(x) < 225 && z > -160) continue; // 廣場、近景建築、鏡頭會經過的範圍（半徑 345）
    // 塔的正後方壓低，留給天空
    const open = Math.min(1, Math.abs(x) / 170), hill = 0.5 + 0.5 * Math.sin(x * 0.013 + 1) * Math.cos(z * 0.011);
    const n = 1 + (c > 0.55); // 有些街廓拆成兩棟
    for (let k = 0; k < n; k++) {
      const seed = 1 + Math.floor(hash(i + k * 40, j, 4) * 900), v = hash(i, j + k * 40, 5);
      const w = n > 1 ? 6 : 8 + Math.floor(a * 5), d = 7 + Math.floor(b * 5), px = x + (n > 1 ? (k - 0.5) * 17 : 0);
      const h = Math.floor((8 + 24 * v * v + 10 * hill) * (0.4 + 0.6 * open));
      const wall = WALL[seed % 6];
      put(px, 0, z, 2.4, w, h, d, seed, wall);
      if (v > 0.3) put(px + (a - 0.5) * 5, h * 2.4, z - 2, 2.4, Math.ceil(w * 0.45), 1 + (seed % 2), Math.ceil(d * 0.4), 0, rgb([0x3d8a78, 0xa8534a, 0x5a5f86][seed % 3]));
      if (h > 26) put(px, h * 2.4, z, 1.2, 1, 7, 1, -1, [1, 0.2, 0.15]); // 航空警示燈
    }
  }
  // 大馬路兩側的行道樹一路排到遠方，南側是公園
  const LEAF = [0x2f7a5a, 0x3b8f62, 0x27684f].map(rgb);
  const tree = (x, z, i) => {
    const c = LEAF[i % 3], s = 1.2 + hash(i, 11) * 0.5;
    put(x, 0, z, s, 1, 4, 1, 0, rgb(0x6d4a3a));
    put(x, 3 * s, z, s, 7, 3, 7, -2 - i, c); put(x, 6 * s, z, s, 5, 2, 5, -2 - i, c); put(x, 8 * s, z, s, 3, 1, 3, -2 - i, c);
  };
  let id = 0;
  for (let x = 84; x < 620; x += 18) for (const s of [-1, 1]) { tree(s * x, 105, id++); tree(s * x, 150, id++); }
  for (let k = 0; k < 150; k++) {
    const x = (hash(k, 21) - 0.5) * 860, z = 172 + hash(k, 22) * 230;
    if (Math.abs(x) > 70 && Math.hypot(x, z) < 425 && Math.abs(Math.hypot(x, z) - 340) > 26) tree(x, z, id++); // 讓開鏡頭軌道
  }
  // 盆地四周的山，層層往外升高，收住地平線
  const G = 28, m = 26;
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) {
    const x = i * G, z = j * G, r = Math.hypot(x, z), q = Math.atan2(x, -z);
    if (r < 590 || r > 730 || Math.abs(q) > 2.75) continue;
    const u = (r - 590) / 140, back = 0.55 + 0.45 * Math.max(0, Math.cos(q));
    const h = back * (14 + u * 105) * (0.72 + 0.3 * Math.sin(q * 5 + 1) + 0.2 * Math.sin(q * 13 + 2.3)) + hash(i, j) * 16;
    if (h > 6) put(x, 0, z, 14, 2, Math.max(1, Math.round(h / 14)), 2, 0, rgb([0x2c2350, 0x3a2a5c, 0x4d3263][Math.min(2, Math.floor(u * 3))]));
  }
  const g = new THREE.InstancedBufferGeometry(), cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  g.index = cube.index; g.setAttribute('position', cube.attributes.position); g.setAttribute('normal', cube.attributes.normal);
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4));
  g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(S), 4));
  g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 3));
  g.instanceCount = P.length / 4;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: `
      attribute vec4 iP, iS; attribute vec3 iC;
      varying vec3 vN, vW, vC, vG; varying float vD; flat varying vec4 vS;
      void main(){
        vN=normal; vC=iC; vS=iS; vec3 b=position*iS.xyz; // 以方塊為單位的座標
        vG=b+vec3(iS.x*.5,0.,iS.z*.5); vW=b*iP.w+iP.xyz;
        vec4 v=viewMatrix*vec4(vW,1.); vD=-v.z; gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform vec4 uFP[4]; uniform vec3 uFC[4]; uniform vec3 uFog;
      varying vec3 vN, vW, vC, vG; varying float vD; flat varying vec4 vS;
      float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main(){
        vec3 n=normalize(vN);
        ${LIGHT}
        vec3 a=abs(n); vec2 g=a.y>.5?vG.xz:a.x>.5?vG.zy:vG.xy, i=floor(g), u=g-i, fw=fwidth(g);
        float seed=vS.w, near=1.-smoothstep(.10,.34,max(fw.x,fw.y)), side=1.-step(.5,a.y);
        float hi=max(smoothstep(.86,.95,u.y),smoothstep(.12,.04,u.x)), lo=max(smoothstep(.12,.04,u.y),smoothstep(.88,.96,u.x));
        vec3 k=vec3(i,seed+a.x*17.), c=vC*(1.+(h(k+5.)-.5)*.24), e=vec3(0.);
        if(seed<-1.5) e=step(.94,h(k+3.))*vec3(2.2,1.2,.45); // 樹上小燈
        else if(seed<-.5) e=i.y>5.5?vec3(2.4,.22,.12):vec3(0.);
        else if(seed>.5&&side>.5){
          float st=mod(seed,4.), q=mod(i.x,3.), r=h(k);
          float win=st<.5?step(.5,mod(i.y,3.)):st<1.5?step(.5,mod(i.x,2.)):step(.5,mod(i.y,2.))*step(.5,q);
          win*=step(1.5,i.y)*step(i.y,vS.y-1.5);
          vec3 tint=mod(seed,7.)<1.5?vec3(.55,.95,1.05):vec3(1.35,.78,.30);
          vec3 lit=tint*step(.52,r)*(.15+.75*h(k+9.));
          e=mix(lit,tint*.25,smoothstep(.5,1.2,max(fw.x,fw.y)))*win; // 太遠就取平均，避免閃爍
          c=mix(c,vec3(.010,.015,.055),win);
          if(i.y<1.5) e=vec3(.9,.42,.2)*h(vec3(floor(i.x*.5),seed,3.));
          c*=1.+.5*step(vS.y-1.,i.y);
        }
        vec2 p=abs(u-.5);
        c=c*L*(1.+near*(hi*.35-lo*.38))*mix(1.,.6+.4*smoothstep(0.,3.,vG.y),side);
        c+=e*mix(1.,1.-smoothstep(.36,.47,max(p.x,p.y)),near);
        gl_FragColor=vec4(mix(c,uFog,1.-exp(-max(vD-240.,0.)*.0021)),1.);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// 小黃
export function buildTaxi() {
  const Y = rgb(0xf2b52c), M = new Mesher();
  M.add([-7, 0, -3], [7, 7, 3], (x, y, z) => {
    if (y === 0) return Math.abs(Math.abs(x + 0.5) - 4) < 1.2 && (z === -3 || z === 2) ? { c: [0.01, 0.01, 0.02] } : null;
    if (y < 3) return x === 6 && (z === -3 || z === 2) ? { c: [1, 1, 1], e: [2.6, 2.1, 1.3] } : x === -7 && (z === -3 || z === 2) ? { c: [1, 0, 0], e: [2, 0.12, 0.08] } : { c: Y };
    if (y < 5) return x > -5 && x < 4 && z > -3 && z < 2 ? (y === 3 && x % 3 ? { c: rgb(0x2a3a66) } : { c: Y }) : null;
    return y === 5 && Math.abs(x) < 2 && (z === 0 || z === -1) ? { c: [1, 1, 1], e: [1.6, 1.4, 0.9] } : null;
  }, { s: 0.8, back: true });
  return new THREE.Mesh(M.geometry(), blockMat);
}
