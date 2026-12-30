// 點亮 101：場景、煙火、流程與操作
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { TIERS, TIER_H, TIER_Y, STAGE_Z, uni, ledData, ledTex, buildTower, buildCity, buildFar, BLOCK, buildTaxi, rgb, hash } from './voxel.js';
import { buildCrew, BPM, LOOP, FREEZE } from './crew.js';
import * as snd from './sound.js';
import { danmaku } from './danmaku.js';
import { join } from './net.js';
import { createUfo, isUfo } from './ufo.js';
import { t as tr, put, tower as towerText, next as nextLang, apply as applyLang } from './i18n.js';

const SHARE_URL = 'https://claude.ai/artifact/XfDZ8cB1GF7eXwetSJuHVk'; // 放在 claude.ai 時的作品網址；自架時用目前網址
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(pointer: coarse)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + Math.random() * (b - a);

// ── 畫面 ────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
let ratio = Math.min(devicePixelRatio, phone ? 1.75 : 2);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 1, 1400);

// 天空：藍調時刻，地平線留一抹餘暉，方形星星
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, uFC: uni.uFC, uFP: uni.uFP },
  vertexShader: 'varying vec3 d;void main(){d=position/900.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float t;uniform vec3 uFC[4];uniform vec4 uFP[4];varying vec3 d;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){vec3 n=normalize(d);float y=n.y;
      vec3 c=mix(vec3(.50,.15,.09),vec3(.15,.045,.14),smoothstep(-.02,.13,y));
      c=mix(c,vec3(.030,.026,.115),smoothstep(.08,.34,y));c=mix(c,vec3(.006,.008,.040),smoothstep(.28,.75,y));
      vec2 p=vec2(atan(n.x,-n.z)*46.,asin(clamp(y,-1.,1.))*46.),i=floor(p),f=abs(fract(p)-.5);float r=h(i);
      float s=step(.955,r)*step(max(f.x,f.y),.05+.09*h(i+9.));
      c+=vec3(.8,.88,1.)*s*smoothstep(.12,.45,y)*(.5+.5*sin(t*(1.+r*3.)+r*90.))*1.3;
      for(int k=0;k<4;k++)c+=uFC[k]*uFP[k].w*.006;
      gl_FragColor=vec4(c,1.);}`,
}));
scene.add(sky);

const tower = buildTower(), { city, clouds } = buildCity(), crew = buildCrew();
scene.add(tower, city, buildFar(), clouds, crew.group);
const taxis = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const t = buildTaxi(); t.position.set(0, 0.4, i % 2 ? 122 : 132); if (i % 2) t.rotation.y = Math.PI; scene.add(t); return t; });

const pmTime = { value: 0 }; // 共用時鐘
// 雨後廣場：地磚各有濕度，倒影沿方格錯位
const ground = new Reflector(new THREE.PlaneGeometry(1500, 1500), {
  textureWidth: 512, textureHeight: 512, clipBias: 0.02,
  shader: {
    name: 'Plaza', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 u;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float t;uniform vec4 uFP[4];uniform vec3 uFC[4];varying vec4 u;varying vec3 w;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec2 T=w.xz/3.,i=floor(T),f=fract(T);float r=h(i),D=distance(w,cameraPosition);
        float road=step(112.,w.z)*step(w.z,142.);
        vec2 uv=u.xy/u.w;uv+=(vec2(h(i+3.),h(i+7.))-.5)*vec2(.010,.022);
        vec3 R=texture2D(tDiffuse,uv).rgb*.6+texture2D(tDiffuse,uv+vec2(0.,.014)).rgb*.25+texture2D(tDiffuse,uv-vec2(0.,.014)).rgb*.25;
        float edge=smoothstep(.0,.05,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));edge=mix(1.,edge,1.-smoothstep(160.,300.,D));
        vec3 b=mix(vec3(.050,.045,.095),vec3(.085,.068,.125),r);
        if(mod(i.x+i.y,6.)<1.)b*=1.5; b=mix(b,vec3(.022,.022,.045),road);
        if(road>.5&&abs(w.z-127.)<.5&&fract(w.x/14.)<.55){b=vec3(.75,.62,.30);}
        // 廣場以外是街廓：街道、路燈與來往車燈
        vec2 aw=abs(w.xz);vec3 cars=vec3(0.);
        float town=(w.z>156.?step(425.,length(w.xz)):w.z<84.?max(step(225.,aw.x),step(w.z,-160.)):0.);
        if(town>.5){
          vec2 B=w.xz/${BLOCK}.+.5,id=floor(B),s=(fract(B)-.5)*${BLOCK}.;
          vec2 st=1.-smoothstep(4.6,5.2,abs(s));b=mix(b*.8,vec3(.022,.022,.045),max(st.x,st.y));
          for(int k=0;k<2;k++){
            float l=k==0?s.x:s.y,g=k==0?w.z:w.x,n=k==0?id.x:id.y+50.,dir=l>0.?1.:-1.;
            float q=g/34.+dir*t*(.25+.2*h(vec2(n,dir)))+h(vec2(n,dir+4.)),on=step(.35,h(vec2(floor(q),n+dir)));
            float car=on*smoothstep(.30,.02,abs(fract(q)-.5))*smoothstep(2.2,.4,abs(abs(l)-2.4));
            cars+=car*(dir>0.?vec3(1.3,.85,.42):vec3(1.2,.12,.07));
            cars+=vec3(.55,.27,.10)*st[k]*smoothstep(.36,0.,abs(fract(g/20.)-.5));
          }
        }
        for(int k=0;k<4;k++){float q=distance(uFP[k].xyz,w);b+=b*uFC[k]*uFP[k].w*2.5/(1.+q*q*.0009);}
        float wet=mix(.34,.80,smoothstep(.25,.8,r))*mix(1.,.65,road);
        vec3 c=b*edge+R*wet*mix(.55,1.,edge)+cars;
        c=mix(c,vec3(.105,.05,.12),1.-exp(-max(D-240.,0.)*.0028));gl_FragColor=vec4(c,1.);}`,
  },
});
Object.assign(ground.material.uniforms, { t: pmTime, uFP: uni.uFP, uFC: uni.uFC });
ground.rotation.x = -Math.PI / 2; ground.position.y = 0.01;
scene.add(ground);

// ── 煙火粒子：出生時寫一次，之後全由 shader 依時間推算 ────────
const CAP = phone ? 12000 : 18000;
const pg = new THREE.InstancedBufferGeometry(), cube = new THREE.BoxGeometry(1, 1, 1);
pg.index = cube.index; pg.setAttribute('position', cube.attributes.position); pg.setAttribute('normal', cube.attributes.normal);
pg.instanceCount = CAP;
const PA = ['iO', 'iV', 'iC', 'iD', 'iE'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); pg.setAttribute(n, a); return a; });
PA[0].array.fill(1e9);
const pm = new THREE.ShaderMaterial({
  uniforms: { t: pmTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec4 iO,iV,iC,iD,iE;uniform float t;varying vec3 c;
    void main(){float age=t-iO.w,L=iV.w;
      if(age<0.||age>L){gl_Position=vec4(2.,2.,2.,1.);c=vec3(0.);return;}
      float a=max(age-iE.y,0.),k=iD.w,f=(1.-exp(-k*a))/k,q=age/L;
      vec3 p=iO.xyz+iV.xyz*f;p.y-=iE.x/k*(a-f);
      float s=iC.w*(1.-q*q*q)*smoothstep(0.,.04,age);
      float r=iE.w*6.28+a*(1.+iE.w*3.),C=cos(r),S=sin(r);
      vec3 v=position*s,n=normal;v.xz=mat2(C,-S,S,C)*v.xz;v.xy=mat2(C,S,-S,C)*v.xy;
      float tw=mix(1.,step(.45,fract(sin(floor(age*22.)*12.9+iE.w*78.2)*437.5)),iE.z*smoothstep(.45,.6,q));
      c=mix(iC.rgb,iD.rgb,smoothstep(.15,.75,q))*(.95+.6*exp(-age*4.))*(1.-q*q)*tw*(.72+.28*abs(n.y)+.2*n.z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p+v,1.);}`,
  fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}',
});
const parts = new THREE.Mesh(pg, pm); parts.frustumCulled = false; scene.add(parts);
let head = 0, dirty = 0;
function spark(birth, o, v, life, size, ca, cb, { k = 1.3, g = 9, lag = 0, flick = 0 } = {}) {
  const j = head * 4; head = (head + 1) % CAP; dirty++;
  PA[0].array.set([o[0], o[1], o[2], birth], j); PA[1].array.set([v[0], v[1], v[2], life], j);
  PA[2].array.set([ca[0], ca[1], ca[2], size], j); PA[3].array.set([cb[0], cb[1], cb[2], k], j); PA[4].array.set([g, lag, flick, Math.random()], j);
}
function flushSparks() {
  if (!dirty) return;
  const n = Math.min(dirty, CAP), s = (head - n + CAP) % CAP;
  for (const a of PA) {
    a.clearUpdateRanges();
    if (s + n <= CAP) a.addUpdateRange(s * 4, n * 4); else { a.addUpdateRange(s * 4, (CAP - s) * 4); a.addUpdateRange(0, (s + n - CAP) * 4); }
    a.needsUpdate = true;
  }
  dirty = 0;
}

// 爆開時的光暈，並把光打在塔身、雲與地面
const cv = document.createElement('canvas'); cv.width = cv.height = 64;
{ const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
const glowTex = new THREE.CanvasTexture(cv);
const glows = [0, 1, 2, 3, 4, 5].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); scene.add(s); return s; });
let gi = 0, fi = 0;
function flash(p, c, pow) {
  const s = glows[gi++ % 6]; s.position.set(...p); s.scale.setScalar(70 + pow * 90); s.material.color.setRGB(...c); s.material.opacity = 0.3;
  const k = fi++ % 4; uni.uFP.value[k].set(p[0], p[1], p[2] + 25, 1.5 + pow * 2.2); uni.uFC.value[k].set(...c);
}

const PAL = [[0xffc45e, 0xff5a36], [0xff6f91, 0xffd9a0], [0x7fe3ff, 0x3f6bff], [0x8dffc8, 0x2fb7a0], [0xd59bff, 0xff6fb5], [0xfff0c8, 0xff9a3d]].map((p) => p.map(rgb));
const SPOKES = [1, 0.8, 0.95, 0.84, 1, 0.78, 0.96, 0.86, 1, 0.8, 0.92, 0.85].map((l, k) => [(k / 12) * 6.283 + 0.12 + [0, 0.07, -0.05][k % 3], l]);
function burst(p, pow, kind, birth = T, scale = 1, pal = Math.floor(Math.random() * PAL.length)) {
  const [ca, cb] = PAL[pal], R = (24 + pow * 26) * scale, n = Math.round((44 + pow * 72) * scale), trail = phone ? 4 : 5;
  const star = (v, a = ca, b = cb, life = 1.7 + pow * 0.8, o = {}) => {
    for (let j = 0; j < trail; j++) spark(birth, p, v, life * (1 - j * 0.03), (2.0 + pow * 0.9) * (1 - j * 0.17) * Math.max(0.6, scale), a.map((q) => q * (1 - j * 0.16)), b, { k: 1.7, lag: j * 0.055, flick: 0.6, ...o });
  };
  const V = R * 1.75;
  if (kind === 'claude') { // Claude 星芒：十二道長短不一的光
    const o = rgb(0xe07850), w = rgb(0xffc2a0);
    SPOKES.forEach(([q, len], k) => { for (let i = 0; i < 9; i++) { const d = (0.16 + (0.84 * i) / 8) * len * V * 1.15, a = q + rnd(-0.02, 0.02); star([Math.cos(a) * d, Math.sin(a) * d, rnd(-2, 2)], o, i > 6 ? w : o, 2.7, { g: 3, flick: 0.2 }); } });
    return o;
  }
  for (let i = 0; i < n; i++) { // 費氏球面，分佈均勻
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + birth;
    const d = [Math.cos(a) * r, y, Math.sin(a) * r];
    if (kind === 'ring') { const q = (i / n) * 6.283; star(i % 3 ? [Math.cos(q) * V * 1.15, Math.sin(q) * V * 0.42, Math.sin(q) * V * 0.9] : d.map((c) => c * V * 0.5), i % 3 ? ca : cb); }
    else if (kind === 'heart') { const q = (i / n) * 6.283, s = Math.sin(q); star([V * 0.066 * 16 * s ** 3, V * 0.066 * (13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q)), rnd(-2, 2)], rgb(0xff7a9c), rgb(0xff2f5e), 2.3, { g: 5 }); }
    else if (kind === 'willow') star(d.map((c, t) => c * V * 0.95 + (t === 1 ? 10 : 0)), rgb(0xffdf9a), rgb(0xc8702c), 3.0, { g: 16, flick: 1 });
    else star(d.map((c) => c * V * (i % 4 ? 1 : 0.55)), i % 4 ? ca : cb, i % 4 ? cb : ca);
  }
  return ca;
}
const PAL_CSS = ['#ffd27a', '#ff9db4', '#9be9ff', '#a6ffd6', '#e2b8ff', '#fff0c8'], ALL = ['peony', 'ring', 'heart', 'willow'];
const isClaude = (s) => /claude|克勞德|クロード/i.test(s.normalize('NFKC'));
// 加班彩蛋：微風南山的窗一格格亮起來；許願不加班就全部熄燈
let otGoal = 0, otEnd = 0;
function overtime(text, mine) {
  const s = text.normalize('NFKC').replace(/\s/g, ''), off = /(不|別|拒絕|免|零|沒有?)[要用想再必需]*加班|(準時|提早)下班|定時(退社|で帰)|残業(なし|ゼロ|しない|したくない|禁止|反対)|no(more)?overtime/i.test(s); if (!off && !/加班|残業|overtime/i.test(s)) return;
  otGoal = off ? -1 : 1; otEnd = T + 9; if (mine) later(2.6, () => danmaku(tr(off ? 'offwork' : 'overtime'), null, 0.5, '#ffe2a8', false));
}
const KINDS = ['peony', 'ring', 'peony', 'willow', 'heart'];
let kc = 0;
const pickKind = (pow) => (pow > 0.75 ? ['heart', 'willow', 'ring'][kc++ % 3] : KINDS[kc++ % KINDS.length]);
function launch(p, pow, { kind = pickKind(pow), pal = Math.floor(Math.random() * PAL.length), text = '', mine = true, onBurst } = {}) {
  if (isClaude(text)) { kind = 'claude'; pow = Math.max(pow, 0.75); p = [clamp(p[0], -95, 95), Math.max(p[1], 120), 45]; } // 放在塔前面，不被擋住
  const dur = 0.75 + p[1] / 480, x0 = p[0] * 0.8, [ca] = PAL[5];
  for (let i = 0; i < 26; i++) { // 升空尾焰
    const u = i / 26, e = 1 - (1 - u) ** 2, o = [x0 + (p[0] - x0) * e, 4 + (p[1] - 4) * e, p[2]];
    spark(T + u * dur, o, [rnd(-2, 2), -14, rnd(-2, 2)], 0.55, 1.5, ca, PAL[0][1], { g: 14, flick: 1 });
  }
  if (mine) snd.whistle(dur);
  later(dur, () => {
    flash(p, burst(p, pow, kind, T, 1, pal), pow); snd.boom(mine ? pow : pow * 0.4); onBurst?.();
    overtime(text, mine);
    if (text) { const v = new THREE.Vector3(...p).project(camera), on = close < 0.4 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; danmaku(text, null, on ? (1 - v.y) / 2 : null, kind === 'claude' ? '#ff9f78' : PAL_CSS[pal], mine); }
  });
  return { kind, pal };
}
// 塔身煙火：由各節平台往兩側噴出
function ledge(t, pow = 1, pal = PAL[t % PAL.length]) {
  const y = TIER_Y + (t + 1) * TIER_H;
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) {
    const a = rnd(-0.25, 1.1), v = rnd(40, 74) * pow;
    for (let j = 0; j < 3; j++) spark(T + i * 0.012, [s * 14, y, rnd(-10, 14)], [s * Math.cos(a) * v, Math.sin(a) * v, rnd(-10, 26)], rnd(1.0, 1.7), 1.7 - j * 0.35, pal[0], pal[1], { k: 1.5, g: 26, lag: j * 0.05, flick: 0.7 });
  }
}

// ── 塔身文字 ─────────────────────────────────────────────
const tc = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const FONT = (s) => (/^[\x20-\x7e]+$/.test(s) ? '16px DotGothic16,monospace' : '16px Unifont,"PingFang TC",sans-serif'); // Unifont 原生 16×16，一點對一塊方塊
const loadFont = (s) => Promise.race([document.fonts.load('16px DotGothic16', '0123456789').then(() => { const z = s.replace(/[\x20-\x7e]/g, ''); return z && document.fonts.load('16px Unifont', z); }), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
const chars = (s) => [...new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment);
function bitmap(s, w = 16) { // 回傳 w×16 的布林點陣，字超寬時縮放置中
  tc.canvas.width = w; tc.canvas.height = 16; tc.font = FONT(s); tc.textBaseline = 'alphabetic'; tc.fillStyle = '#fff';
  const m = tc.measureText(s).width; tc.save(); if (m > w) { tc.scale(w / m, 1); tc.fillText(s, 0, 14); } else tc.fillText(s, Math.floor((w - m) / 2), 14); tc.restore();
  const d = tc.getImageData(0, 0, w, 16).data; return Array.from({ length: w * 16 }, (_, i) => d[i * 4 + 3] > 110);
}
const LEDC = [[255, 214, 120], [255, 190, 110], [255, 160, 120], [255, 140, 160], [240, 150, 220], [190, 170, 255], [140, 210, 255], [140, 255, 220]];
let shown = [];
function setTower(list) {
  shown = list; ledData.fill(0);
  for (let t = 0; t < TIERS; t++) {
    const s = list[TIERS - 1 - t] || ''; if (!s.trim()) continue; // 由上往下讀
    const b = bitmap(s), c = LEDC[t];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (b[y * 16 + x]) ledData.set([...c, 255], ((t * 16 + 15 - y) * 16 + x) * 4);
  }
  ledTex.needsUpdate = true;
}
const spread = (s) => { if (!s) return towerText(); const c = chars(s).slice(0, TIERS), top = Math.floor((TIERS - c.length) / 2); return Array.from({ length: TIERS }, (_, i) => c[i - top] || ''); };
function skyText(s) {
  const w = 32, b = bitmap(s, w), u = Math.min(3, camera.aspect * 5), y0 = 226;
  for (let y = 0; y < 16; y++) for (let x = 0; x < w; x++) if (b[y * w + x]) {
    const c = rgb(0xffe2a6), v = [(x - w / 2 + 0.5) * u * 3, (8 - y) * u * 3, 0];
    spark(T, [0, y0, 24], v, 5.4, u * 0.86, c, rgb(0xff8a4c), { k: 3, g: 0.6 });
  }
  flash([0, y0, 0], [1, 0.75, 0.4], 1);
}

// 祝福放在 #w-<hex>，只含英數字
const enc = (s) => 'w-' + [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
function dec(h) {
  const m = /^#w-((?:[0-9a-f]{2}){1,200})$/.exec(h); if (!m) return '';
  try { return chars(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(m[1].match(/../g), (x) => parseInt(x, 16)))).slice(0, TIERS).join('').trim(); } catch { return ''; }
}

// ── 流程 ────────────────────────────────────────────────
let T = 0, wish = dec(location.hash), gift = !!wish, lit = 0, phase = 'load', queue = [], dance = null, shake = 0;
const later = (d, f) => queue.push([T + d, f]);
const hint = (k, ...a) => put('hint', k, ...a);
const tierGoal = new Array(9).fill(0);

function begin() {
  queue = []; far = 0; ufo.reset(); game = null; $('rank').hidden = true; lit = 0; tierGoal.fill(0); endDance(); phase = 'play';
  setTower(spread(wish)); $('bar').hidden = $('sheet').hidden = true; $('talk').hidden = false; $('count').style.opacity = 0;
  hint(gift ? 'gift' : 'start');
}
function lightNext() {
  if (phase !== 'play' || lit >= TIERS) return;
  tierGoal[lit] = 1; ledge(lit, 0.6); snd.pluck([57, 60, 62, 64, 67, 69, 72, 76][lit]); lit++;
  if (lit < TIERS) hint(lit === 2 ? 'orbit' : 'remain', TIERS - lit, phone);
  else { phase = 'count'; hint(''); tierGoal[8] = 1; later(1.6, countdown); }
}
function countdown() {
  endDance();
  for (let i = 0; i < 5; i++) later(i, () => {
    const n = 5 - i, el = $('count'); el.textContent = n; setTower(Array(TIERS).fill(String(n))); snd.tick(false); uni.uPulse.value = 1;
    el.animate([{ opacity: 0.95, transform: 'scale(1.12)' }, { opacity: 0, transform: 'scale(.92)' }], { duration: 900, easing: 'ease-in' });
  });
  later(5, finale);
}
function startDance(mode, from = 0, end = Infinity) { // mode：close 特寫並無限循環；finale 從跳踢段切入
  const clock = snd.startGroove(from, end), t0 = T; let off = 0, was = false;
  dance = { mode, from, end, froze: -1, beat: () => { const c = clock?.(), m = ((T - t0) * BPM) / 60 + from + off; if (c != null) { off += c - m; was = true; return c; } return m; } };
  $('back').hidden = mode !== 'close';
}
function endDance() { dance = null; snd.stopGroove(); $('back').hidden = true; }
const aerial = (pow, front) => { const s = Math.random() < 0.5 ? -1 : 1, w = Math.min(95, 26 + 60 * camera.aspect); const p = [s * rnd(24, w), rnd(120, 225), front ? 20 : -40]; flash(p, burst(p, pow, KINDS[kc++ % 5]), pow); snd.boom(pow * 0.7); };
function finale() {
  phase = 'finale'; snd.tick(true); $('count').textContent = ''; setTower(spread(wish)); startDance('finale', 28, 88); if (!calm) shake = 1;
  const B = 60 / BPM;
  for (let b = 0; b < 15; b++) later(b * B, () => { ledge(b % 8, 0.95, PAL[(b >> 2) % 6]); uni.uPulse.value = 1; if (b % 2 === 0) aerial(rnd(0.4, 0.9)); });
  for (let k = 0; k < 8; k++) later((28 + k * 0.125) * B, () => ledge(k, 1.15, PAL[0]));
  later(28.3 * B, () => skyText('2027'));
  for (let b = 28; b < 59; b++) later(b * B, () => { ledge((b * 3) % 8, 1); if (b % 2) aerial(0.6); uni.uPulse.value = 1; });
  // 第 60 拍（曲中第 88 拍）副歌唱完，重音收尾：全塔齊噴、五人比讚定格
  later(60 * B, () => { for (let k = 0; k < 8; k++) ledge(k, 1.25, PAL[k % 6]); uni.uPulse.value = 1; aerial(1); aerial(0.9); if (!calm) shake = 0.6; });
  later(64 * B, () => { phase = 'free'; endDance(); $('bar').hidden = false; hint('happy'); later(12, () => { if (phase === 'free' && !dance) hint('tryBoard'); }); });
}
function volley() { // 定格瞬間齊放
  for (let i = 0; i < 5; i++) later(i * 0.07, () => { const x = (i - 2) * Math.min(34, 20 + 22 * camera.aspect); flash([x, 74 + (i % 2) * 26, 6], burst([x, 74 + (i % 2) * 26, 6], 0.3, i % 2 ? 'ring' : 'peony', T, 0.6), 0.5); });
  snd.boom(1); for (let t = 0; t < 8; t++) ledge(t, 0.9); if (!calm) shake = 0.8;
}

// ── 操作 ────────────────────────────────────────────────
let az = 0, azV = 0, el = 0, press = null, orbit = null, idle = 0;
const ray = new THREE.Raycaster(), stageBox = new THREE.Box3(new THREE.Vector3(-20, 0, STAGE_Z - 8), new THREE.Vector3(20, 15, STAGE_Z + 8));
const aim = (x, y) => ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
function fire(x, y, pow) {
  aim(x, y);
  if (phase === 'load' || !$('rank').hidden) return;
  if (phase === 'game') { const now = performance.now(); if (now - game.shot < 250) return; game.shot = now; } // 連點上限每秒 4 發
  if (!dance && (phase === 'play' || phase === 'free') && ray.ray.intersectsBox(stageBox)) { startDance('close'); hint(''); return; }
  const n = new THREE.Vector3(Math.sin(az), 0, Math.cos(az)), at = (d) => ray.ray.intersectPlane(new THREE.Plane(n, -d), new THREE.Vector3());
  let p = at(-38); if (!p) return;
  const side = p.dot(new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)));
  if (Math.abs(side) > 45 && Math.random() < 0.5) p = at(20) || p;
  p.y = clamp(p.y, 62, 275); p.x = clamp(p.x, -190, 190);
  shoot(p.toArray(), pow);
}
// 自己放的煙火：輸入框有字就一起帶上去，並傳給線上的其他人
// 彩蛋：只在輸入的這台裝置觸發。字照常飛出去，但收到的人不會聽到咆哮
const isBeast = (s) => /114514|1919810|野[獸獣兽]|yaju/i.test(s.normalize('NFKC').replace(/[\s.,\-_]/g, ''));
function beast() { snd.roar(); if (!calm) shake = 0.7; later(1, () => { danmaku('やりますねぇ！', 0.5, 0.36, '#ffd27a', true); snd.egg('やりますねえ！').then((r) => { window.__egg = r; }); }); }
const ufo = createUfo(scene, camera, {
  spark, burst: (p, pow, kind) => burst(p, pow, kind), flash, rnd, snd, calm, T: () => T, shake: () => { if (!calm) shake = 0.6; },
  down(v) { game.n += v; net.game('gk'); hud(); }, tip() { later(1.5, () => { if (phase === 'free') hint('tryUfo'); }); },
  say(text, p, color) { const v = p && new THREE.Vector3(...p).project(camera); danmaku(text, v ? clamp((v.x + 1) / 2, 0.1, 0.9) : 0.5, v ? clamp((1 - v.y) / 2, 0.2, 0.7) : 0.52, color, true); },
});
function shoot(p, pow) {
  const inGame = phase === 'game', text = inGame ? '' : takeText(), r = launch(p, pow, { text, onBurst: () => {
    if (inGame) { ufo.hit(p, pow); return; } // 挑戰中的煙火不點亮 101
    if (text && isUfo(text) && (phase === 'play' || phase === 'free') && !dance && $('sheet').hidden) { startGame(); return; }
    lightNext(); ufo.hit(p, pow); if (text && isBeast(text)) beast();
  } });
  if (inGame) return; // 只在自己畫面，不洗別人的夜空
  net.fire({ x: Math.round(p[0]), y: Math.round(p[1]), z: Math.round(p[2]), p: +pow.toFixed(2), k: ALL.indexOf(r.kind), c: r.pal, m: text });
}
let far = 0;
const net = join({
  fire(f) { // 別人的煙火：同時太多就只留文字，避免手機卡住
    if (phase === 'load' || document.hidden) return;
    if (phase === 'game') { if (f.m) danmaku(f.m, null, null, PAL_CSS[f.c], false); return; }
    if (far < 6) { far++; launch([f.x, f.y, f.z], f.p, { kind: ALL[f.k], pal: f.c, text: f.m, mine: false, onBurst: () => { far = Math.max(0, far - 1); } }); }
    else if (f.m) danmaku(f.m, null, null, PAL_CSS[f.c], false);
  },
  board(b) { board = b; drawTop(); },
  crown(c) { if (phase !== 'load') danmaku(tr('crown', c.m, c.n), null, 0.3, '#ffd24a', false); },
  result(n) { if (!$('rank').hidden && last60) scored(n); },
  named(r, n, k) { if (!r) { put('rmsg', 'badName'); return; } $('nick').hidden = true; mine = k; posted = n; put('rmsg', 'rank', r, n); drawTop(); },
  count(n) { put('who', n > 1 ? 'who' : '', n); },
});
// ── UFO 挑戰：60 秒內擊落越多越好 ─────────────────────────
const SECS = 60; let game = null, board = [], mine = '', posted = 0, last60 = null;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* 無痕或沙箱 */ } return null; };
const pid = store('ufo-id') || Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');
const left = () => Math.max(0, Math.ceil((game.end - performance.now()) / 1000)), hud = () => hint('hud', left(), game.n);
const idleHint = () => hint(phase !== 'play' ? 'more' : lit ? 'remain' : 'start', TIERS - lit);
function startGame() {
  game = { back: phase, n: 0, end: Infinity, shot: 0, sec: SECS }; phase = 'game'; ufo.game(false); posted = 0; last60 = null;
  $('rank').hidden = $('bar').hidden = $('talk').hidden = true; $('say').blur(); hint('incoming'); snd.ufo('in');
  for (let i = 0; i < 3; i++) later(0.9 + i * 0.9, () => { const el = $('count'); el.textContent = 3 - i; snd.tick(false); el.animate([{ opacity: 0.95, transform: 'scale(1.12)' }, { opacity: 0, transform: 'scale(.92)' }], { duration: 850, easing: 'ease-in' }); });
  later(3.6, () => { $('count').textContent = ''; snd.tick(true); game.end = performance.now() + SECS * 1000; net.game('g0'); ufo.game(true); hud(); });
}
function tickGame() {
  if (game.end === Infinity) return;
  const s = left(); if (s === game.sec) return;
  game.sec = s; hud(); if (s > 0 && s <= 5) snd.tick(false); if (!s) endGame();
}
function endGame() {
  const { n, back } = game; ufo.game(false); phase = back; game = null; snd.tick(true); press = null;
  const best = Math.max(n, +store('ufo-best') || 0); store('ufo-best', best); last60 = { n, best };
  hint('timeUp'); openRank(); if (!net.game('g1')) scored(null);
}
function scored(n) { // n：伺服器數到的台數；null 表示沒連線或中途斷線
  if (n) { $('nick').hidden = false; $('name').value = store('ufo-name') || ''; }
  put('rmsg', n ? 'askName' : n === null && last60.n ? 'offline' : n === 0 ? 'tip' : '');
}
function openRank() {
  posted = 0;
  put('got', last60 ? 'got' : 'boardTitle', last60?.n); $('nick').hidden = true;
  put('best', last60 ? 'best' : 'top10', last60?.best); put('rmsg', ''); put('retry', last60 ? 'retry' : 'begin');
  $('rank').hidden = false; $('bar').hidden = $('talk').hidden = true; drawTop();
}
function drawTop() {
  $('top').replaceChildren(...board.map((e, i) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); s.textContent = `${i + 1}. ${e.m}`; b.textContent = e.n; li.append(s, b); if (mine && e.k === mine) li.className = 'me'; return li; }));
  const at = board.findIndex((e) => e.k === mine) + 1; // 別人上榜時，自己的名次跟著變
  if (posted && at) put('rmsg', 'rank', at, posted);
  if (!board.length) { const li = document.createElement('li'); li.textContent = tr('nobody'); $('top').append(li); }
}
$('rank').onsubmit = (e) => { e.preventDefault(); const m = chars($('name').value.replace(/\s+/g, ' ').trim()).slice(0, 8).join(''); if (!m) { $('name').focus(); return; } $('name').blur(); store('ufo-name', m); store('ufo-id', pid); if (!net.game('gn', { m, id: pid })) put('rmsg', 'lost'); };
$('retry').onclick = () => { snd.unlock(); startGame(); };
$('leave').onclick = () => { $('rank').hidden = true; $('talk').hidden = false; $('bar').hidden = phase !== 'free'; last60 = null; idleHint(); };
$('board').onclick = () => { last60 = null; openRank(); };
const cvs = renderer.domElement, ring = $('ring'), arc = ring.querySelector('circle');
const power = () => clamp((performance.now() - press.t - 180) / 1000, 0, 1);
// 左鍵／單指：瞄準與發射，不動視角。右鍵拖曳／兩指拖曳：轉視角
// 兩指捏合／滾輪：以手指或游標為中心放大場景，介面不動。放大後兩指拖曳改為移動畫面
let zoom = 1, zx = 0, zy = 0, pinch = null;
// 網頁本身被放大時（例如 iPhone 雙點），畫布放行瀏覽器的捏合，否則會縮不回去
const vv = window.visualViewport, paged = () => !!vv && vv.scale > 1.01;
vv?.addEventListener('resize', () => document.documentElement.classList.toggle('paged', paged()));
const zoomable = () => !paged() && !dance && (phase === 'play' || phase === 'free');
function applyZoom() { const w = innerWidth, h = innerHeight; if (zoom > 1) camera.setViewOffset(w, h, zx, zy, w / zoom, h / zoom); else camera.clearViewOffset(); }
function zoomTo(z, from, to = from) { // 讓 from 底下的景物移到 to
  const w = innerWidth, h = innerHeight, px = zx + from.x / zoom, py = zy + from.y / zoom;
  zoom = clamp(z, 1, 4); zx = clamp(px - to.x / zoom, 0, w - w / zoom); zy = clamp(py - to.y / zoom, 0, h - h / zoom); applyZoom();
}
const span = () => { const [a, b] = [...touches.values()]; return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); };
const touches = new Map(), mid = () => { const p = [...touches.values()]; return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; };
cvs.addEventListener('pointerdown', (e) => {
  try { cvs.setPointerCapture(e.pointerId); } catch { /* 指標已離開 */ }
  if (e.pointerType === 'touch') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { press = null; orbit = mid(); pinch = { d: span(), on: zoom > 1 }; } if (touches.size > 1) return; }
  else if (e.button === 2 || (e.button === 0 && e.ctrlKey)) { orbit = { x: e.clientX, y: e.clientY }; return; }
  else if (e.button !== 0) return;
  if (!orbit) press = { x: e.clientX, y: e.clientY, t: performance.now() };
});
cvs.addEventListener('pointermove', (e) => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (orbit) {
    if (e.pointerType === 'touch' && touches.size !== 2) return;
    const q = e.pointerType === 'touch' ? mid() : { x: e.clientX, y: e.clientY };
    if (e.pointerType === 'touch' && pinch && zoomable()) {
      const d = span(); if (!pinch.on && Math.abs(d - pinch.d) > Math.max(24, pinch.d * 0.15)) pinch = { d, on: true }; // 距離明顯改變才算捏合，否則是轉視角
      if (pinch.on) { zoomTo(zoom * (d / pinch.d), orbit, q); pinch.d = d; orbit = q; azV = 0; idle = 0; return; }
    }
    azV = -(q.x - orbit.x) * 0.0045; az += azV; el = clamp(el + (q.y - orbit.y) * 0.0016, -0.10, 0.34); orbit = q; idle = 0;
  } else if (press && e.isPrimary) { press.x = e.clientX; press.y = e.clientY; }
});
const lift = (e, go) => {
  touches.delete(e.pointerId); snd.unlock();
  if (orbit) { if (!touches.size) { orbit = pinch = null; if (zoom < 1.06) zoomTo(1, { x: 0, y: 0 }); } return; }
  if (press && go && e.isPrimary) fire(e.clientX, e.clientY, power());
  press = null;
};
cvs.addEventListener('pointerup', (e) => lift(e, true));
cvs.addEventListener('pointercancel', (e) => lift(e, false));
cvs.addEventListener('wheel', (e) => { e.preventDefault(); if (zoomable()) zoomTo(zoom * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * (e.ctrlKey ? 0.01 : 0.002)), { x: e.clientX, y: e.clientY }); }, { passive: false });
cvs.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); if (!e.repeat) { snd.unlock(); fire(innerWidth * rnd(0.12, 0.88), innerHeight * rnd(0.15, 0.45), rnd(0, 0.8)); } } });
$('mute').onclick = (e) => { const b = e.currentTarget, m = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', m); snd.setMuted(m); };
$('write').onclick = () => { $('sheet').hidden = false; $('bar').hidden = $('talk').hidden = true; $('wish').focus(); };
$('close').onclick = () => { $('sheet').hidden = true; $('bar').hidden = $('talk').hidden = false; put('msg', ''); };
$('again').onclick = begin;
$('back').querySelector('button').onclick = () => { endDance(); idleHint(); };
$('lang').onclick = async () => {
  nextLang(); drawTop(); if (wish) return;
  await loadFont(towerText().join('')); if (!wish && phase !== 'count') setTower(towerText()); // 倒數中塔身是數字，倒數完自然換成新語言
};
const SAY = 20, takeText = () => { const s = chars($('say').value.replace(/\s+/g, ' ').trim()).slice(0, SAY).join(''); $('say').value = ''; $('talk').classList.remove('armed'); return s; };
$('say').addEventListener('input', () => $('talk').classList.toggle('armed', !!$('say').value.trim()));
$('talk').onsubmit = (e) => { // 按發射或 Enter：送到隨機位置
  e.preventDefault(); snd.unlock(); if (!$('say').value.trim() || phase === 'load') { $('say').focus(); return; }
  const w = Math.min(110, 20 + 58 * camera.aspect), s = Math.random() < 0.5 ? -1 : 1, n = [Math.cos(az), -Math.sin(az)], d = s * rnd(24, w); $('say').blur();
  shoot([n[0] * d - Math.sin(az) * 38, rnd(120, 200), n[1] * d - Math.cos(az) * 38], rnd(0.3, 0.7));
};
const readWish = () => chars($('wish').value.trim()).slice(0, TIERS).join('');
let composing = false;
$('wish').addEventListener('compositionstart', () => { composing = true; });
$('wish').addEventListener('compositionend', () => { composing = false; trim(); });
$('wish').addEventListener('input', () => { if (!composing) trim(); });
function trim() { const c = chars($('wish').value); if (c.length > TIERS) $('wish').value = c.slice(0, TIERS).join(''); }
async function apply() {
  const s = readWish(); if (!s) { put('msg', 'empty'); $('wish').focus(); return ''; }
  wish = s; gift = false; await loadFont(s); setTower(spread(s)); try { history.replaceState(null, '', '#' + enc(s)); } catch { /* 沙箱限制時略過 */ }
  return s;
}
$('sheet').onsubmit = async (e) => {
  e.preventDefault(); snd.unlock(); if (!await apply()) return;
  $('wish').blur(); $('close').click(); hint('hung'); if (isBeast(wish)) beast();
  for (let t = 0; t < 8; t++) { tierGoal[t] = 1; later(t * 0.12, () => { ledge(t, 0.9); snd.pluck([57, 60, 62, 64, 67, 69, 72, 76][t]); }); }
};
$('copy').onclick = async () => {
  const p = apply(), s = readWish(); if (!s) return;
  const url = (window.claude ? SHARE_URL : location.href.split('#')[0]) + '#' + enc(s);
  try { await navigator.clipboard.writeText(url); put('msg', 'copied'); } catch { put('msg', ''); $('msg').textContent = url; }
  await p;
};

// ── 每一格 ──────────────────────────────────────────────
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.26, 0.5, 1.0);
// 防護：光暈會把一個無效像素（NaN）擴散到全畫面，先歸零。用比較式而不用 isnan，避免被驅動程式最佳化掉
{ const m = bloom.materialHighPassFilter, a = 'vec4 texel = texture2D( tDiffuse, vUv );'; if (m.fragmentShader.includes(a)) m.fragmentShader = m.fragmentShader.replace(a, a + 'for(int i=0;i<4;i++)texel[i]=(texel[i]>0.&&texel[i]<1000.)?texel[i]:0.;'); else console.warn('光暈防護未套用'); }
composer.addPass(bloom); composer.addPass(new OutputPass());
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  zoomTo(zoom, { x: 0, y: 0 });
}
addEventListener('resize', resize); resize();

const camP = new THREE.Vector3(0, 40, 330), camL = new THREE.Vector3(0, 112, 0), wantP = new THREE.Vector3(), wantL = new THREE.Vector3();
// 舞台分鏡：w、h 為要容納的寬高，up 讓畫面上方留給 101
const CAM = { w: 38, h: 24, x: 0, y: 5.5, ly: 5, up: 0.17, a: 0 };
function shot(b, dt) {
  let to = { w: 38, h: 24, x: 0, y: 5.5, ly: 5, up: 0.17, a: Math.sin(b * 0.11) * 0.2 }, k = 0.07;
  if (b >= 0 && b < 8) { const u = clamp(b / 5, 0, 1); to = { ...to, w: 18 + 20 * u, h: 13 + 11 * u, y: 3 + u * 3, ly: 3 + 2 * u, up: 0.02 + 0.15 * u, a: 0 }; k = b < 0.4 ? 1 : 0.12; }
  else if (b >= 12 && b < 16) to = { ...to, w: 25, h: 17 };
  else if (b >= 24.6 && b < 28) { to = { w: 9, h: 8, x: 0, y: 10, ly: 10.5, up: 0.03, a: 0.45 - (b - 24.6) * 0.16 }; k = b < 25 ? 1 : 0.2; }
  else if (b >= 28 && b < 28.4) k = 1;
  else if (b >= 30 && b < 32.6) to = { ...to, w: 24, h: 16, x: 4 };
  else if (b >= 40 && b < 46) to = { ...to, w: 19, h: 13, y: 8, ly: 7.5, up: 0.05, a: 0 };
  else if (b >= FREEZE[0] && b < FREEZE[1]) { to = { ...to, w: 25 - (b - 52) * 0.9, h: 16, y: 4.5, a: 0.1 }; k = 0.22; }
  for (const n in to) CAM[n] += (to[n] - CAM[n]) * (k === 1 ? (calm ? 0.1 : 1) : 1 - (1 - k) ** (dt * 40));
}
let close = 0, slow = 0, frames = 0;
function step(dt) {
  T += dt;
  const due = queue.filter((q) => q[0] <= T).sort((a, b) => a[0] - b[0]); queue = queue.filter((q) => q[0] > T); due.forEach((q) => q[1]());
  if (phase === 'game') tickGame();
  { const g = T < otEnd ? otGoal : 0, d = g - uni.uOT.value; uni.uOT.value += clamp(d, -dt / 2.4, dt / 2.4); }
  if (zoom > 1 && !paged() && !zoomable()) { const c = { x: innerWidth / 2, y: innerHeight / 2 }, z = 1 + (zoom - 1) * Math.exp(-dt * 6); zoomTo(z < 1.01 ? 1 : z, c); } // 倒數、跳舞、挑戰時回到全景
  let b = -1;
  snd.pump();
  if (dance) {
    const abs = Math.max(0, dance.beat()), n = Math.floor(abs / LOOP); b = abs >= dance.end ? 8 : abs % LOOP; // 收尾定格在比讚蹲姿
    if (dance.froze !== n && b >= FREEZE[0] && b < FREEZE[1]) { dance.froze = n; volley(); }
  }
  crew.update(b, dt, T);
  document.body.classList.toggle('show', !!dance); // 表演中收起標題與按鈕
  // 鏡頭：平時看全塔，跳舞時俯衝到舞台前
  const near = dance && (dance.mode === 'close' || (b > 45 && b < 56));
  close += ((near ? 1 : 0) - close) * (1 - Math.exp(-dt * (calm ? 20 : 4.2)));
  if (!orbit) { // 放手後滑行一小段，再緩緩回到正中間
    az += azV; azV *= Math.exp(-dt * 5); idle += dt;
    const back = Math.exp(-dt * 0.55 * clamp((idle - 0.8) / 1.5, 0, 1)); az *= back; el *= back;
  }
  if ((phase === 'count' || phase === 'finale') && !orbit) az *= Math.exp(-dt * 1.6); // 倒數時轉回正面
  az = clamp(az, -0.95, 0.95);
  const a = az + (calm ? 0 : Math.sin(T * 0.16) * 0.05), D = 345, e = 0.09 + el;
  wantP.set(Math.sin(a) * D * Math.cos(e), 22 + D * Math.sin(e), Math.cos(a) * D * Math.cos(e)); wantL.set(0, 99, 0);
  shot(b, dt); const fit = Math.tan(0.436) * 2 * Math.max(camera.aspect, 0.3), cd = Math.max(CAM.h / 0.93, CAM.w / fit), ca = CAM.a;
  camP.lerpVectors(wantP, new THREE.Vector3(CAM.x + Math.sin(ca) * cd, CAM.y, STAGE_Z + 1 + Math.cos(ca) * cd), close);
  camL.lerpVectors(wantL, new THREE.Vector3(CAM.x, CAM.ly + cd * CAM.up, STAGE_Z), close);
  shake *= Math.exp(-dt * 3.5);
  camera.position.copy(camP).add(new THREE.Vector3(Math.sin(T * 61) * shake * 1.6, Math.sin(T * 47) * shake * 1.6, 0).multiplyScalar(1 - close * 0.8)); camera.lookAt(camL);
  camera.updateMatrixWorld(); ufo.update(dt, az, (phase === 'free' || phase === 'game' || (phase === 'play' && ufo.info.st)) && !dance && $('sheet').hidden && $('rank').hidden);
  sky.position.copy(camera.position); sky.material.uniforms.t.value = T; pm.uniforms.t.value = T;
  clouds.position.x = Math.sin(T * 0.012) * 40;
  taxis.forEach((t, i) => { const d = i % 2 ? -1 : 1; t.position.x = (((T * (17 + (i % 4) * 3) + i * 137) % 1000) - 500) * d; t.visible = close < 0.5; });
  for (let i = 0; i < 9; i++) uni.uTier.value[i] += (tierGoal[i] - uni.uTier.value[i]) * (1 - Math.exp(-dt * 7));
  uni.uPulse.value *= Math.exp(-dt * 5);
  glows.forEach((s) => { s.material.opacity *= Math.exp(-dt * 4.5); }); uni.uFP.value.forEach((f) => { f.w *= Math.exp(-dt * 2.6); });
  if (press) { const p = power(); ring.style.opacity = p > 0 ? 1 : 0; ring.style.transform = `translate(${press.x}px,${press.y}px)`; arc.style.strokeDashoffset = 264 * (1 - p); } else ring.style.opacity = 0;
  flushSparks(); composer.render(dt);
}
let last = 0;
function loop(now) {
  const raw = (now - last) / 1000; last = now;
  if (!window.__manual) step(Math.min(raw, 0.1));
  // 跑不動就逐級降解析度
  if (raw < 0.5 && ++frames > 60 && !window.__manual) { slow = slow * 0.97 + raw * 0.03; if (slow > 0.027 && ratio > 0.8) { ratio *= 0.82; resize(); slow = 0.016; frames = 0; } }
  requestAnimationFrame(loop);
}
applyLang();
await loadFont(towerText().join('') + '0123456789' + wish);
$('wish').value = wish;
begin();
const saved = window.claude?.hot?.data; if (saved?.free) { lit = TIERS; tierGoal.fill(1); phase = 'free'; $('bar').hidden = false; if (saved.draft) $('wish').value = saved.draft; hint('more'); }
window.claude?.hot?.snapshot?.(() => ({ free: phase === 'free', draft: $('wish').value }));
addEventListener('hashchange', async () => { const w = dec(location.hash); if (w && w !== wish) { wish = w; gift = true; await loadFont(w); begin(); } });
window.__ready = true; try { sessionStorage.removeItem('retry'); } catch { /* 無法使用儲存空間 */ } window.app = { step, fire, look(a, e) { az = a; el = e; azV = 0; idle = 0; }, get tris() { let n = 0; scene.traverse((o) => { if (o.isMesh && o !== parts) n += (o.geometry.index?.count || 0) / 3 * (o.isInstancedMesh ? o.count : 1); }); return n; }, get phase() { return phase; }, get lit() { return lit; }, get shown() { return shown.join(''); }, info: renderer.info, startDance, endDance, net, isBeast, ufo, startGame, get game() { return game; }, get ot() { return uni.uOT.value; }, ufoAt() { const v = new THREE.Vector3(...ufo.info.pos).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, get view() { return [az, el]; }, get zoom() { return zoom; }, get beat() { return dance ? dance.beat() : -1; }, enc, dec };
last = performance.now(); requestAnimationFrame(loop);
