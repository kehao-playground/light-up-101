// 彩蛋：亂入的 UFO。煙火爆開掃到就算命中，按越久傷害越高
import * as THREE from 'three';
import { t as tr } from './i18n.js';
import { Mesher, blockMat, rgb, hash } from './voxel.js';

export const isUfo = (s) => /ufo|飛碟|飞碟|幽浮|円盤/i.test(s.normalize('NFKC'));

function build() {
  const shell = (gold) => { const M = new Mesher(), tone = (h, v) => rgb(gold ? v : h), LAMP = [[1.5, 0.2, 0.16], [0.16, 1.2, 0.9], [1.3, 0.85, 0.16]];
  M.add([-8, 0, -8], [8, 8, 8], (x, y, z) => {
    const r = Math.hypot(x + 0.5, z + 0.5);
    if (y === 0) return r < 3.2 ? { c: rgb(0xbfffe8), e: gold ? [1.5, 0.95, 0.25] : [0.35, 1.2, 0.85] } : null; // 底部發光口
    if (y === 1) return r < 5.6 ? { c: tone(0x4c5470, 0xd9942a), e: gold ? [0.75, 0.42, 0.06] : null } : null;
    if (y === 2) return r < 8 ? (r > 6.9 ? { c: [1, 1, 1], e: gold ? [1.6, 1.0, 0.25] : LAMP[Math.floor((Math.atan2(z + 0.5, x + 0.5) / 6.2832 + 0.5) * 11.99) % 3] } : { c: tone(0x7d88a6, 0xe0a02c), e: gold ? [0.8, 0.46, 0.07] : null }) : null;
    if (y === 3) return r < 6.6 ? { c: tone(0x98a3c0, 0xffcf5a), e: gold ? [0.95, 0.58, 0.1] : null } : null;
    const d = Math.hypot(r, (y - 4) * 1.15); // 玻璃罩，裡面有個綠色駕駛
    if (d >= 4) return null;
    return { c: rgb(0x79e0c0), e: Math.abs(x + 0.5) < 2 && y < 6 ? [0.35, 1.1, 0.35] : [0.10, 0.30, 0.34].map((v) => v * (0.7 + hash(x, y, z) * 0.6)) };
  }, { s: 1.9, o: [0, -7, 0], back: true, jitter: 0.06 });
    return new THREE.Mesh(M.geometry(), blockMat); };
  const bodies = [shell(false), shell(true)], g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(5, 17, 62, 12, 1, true).translate(0, -38, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 0 }, col: { value: new THREE.Color(0.16, 0.62, 0.46) } },
    vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t,a;uniform vec3 col;varying float y;void main(){float s=.65+.35*step(.5,fract(y*9.+t*1.6));gl_FragColor=vec4(col*floor(y*9.)/9.*s*a,1.);}',
  }));
  g.add(...bodies, beam); g.visible = false;
  return { g, bodies, beam };
}

// api：spark、burst、flash、rnd、T()、snd、say(text, 位置, 顏色)、shake()、calm
export function createUfo(scene, camera, api) {
  const { g, bodies, beam } = build(), P = g.position, ray = new THREE.Ray();
  // 難度：血量（傷害依蓄力 1／2／3）、飛行速度、停留秒數、第一次與之後的間隔秒數
  const HP = 6, SPEED = 34, STAY = 24, FIRST = 25, GAP = [90, 150];
  scene.add(g);
  let st = '', t = 0, hp = 0, side = 1, wait = FIRST, downs = 0, hurt = 0, from = null, vel = null, told = false, puff = 0, yaw = 0;
  let gold = false, body = bodies[0], gm = false, wave = 0; // 挑戰模式：一台接一台，越來越硬、越來越快
  const maxHp = () => (gm ? Math.min(HP, 3 + Math.floor(wave / 3)) : HP), pace = () => (gm ? Math.min(1.7, 0.6 + wave * 0.1) * (gold ? 1.35 : 1) : 1);
  let ph = 0;
  const RED = rgb(0xff8a4c), GREY = rgb(0x6a6480), GREEN = rgb(0x7dffd0);
  const go = (s) => { st = s; t = 0; from = P.clone(); };
  function summon() {
    if (st) return false;
    gold = gm && wave % 5 === 4; body = bodies[+gold]; bodies.forEach((m) => { m.visible = m === body; }); // 每第 5 台是金色，算 2 台（伺服器照同樣規則數）
    beam.material.uniforms.col.value.setRGB(...(gold ? [0.8, 0.5, 0.1] : [0.16, 0.62, 0.46]));
    if (gold) api.say(tr('gold'), null, '#ffd27a');
    side = Math.random() < 0.5 ? -1 : 1; hp = maxHp(); hurt = 0; ph = 0; go('in'); g.visible = true; g.rotation.set(0, 0, 0); api.snd.ufo('in');
    if (!told && !gm) { told = true; api.say(tr('intrude'), null, '#a6ffd6'); }
    return true;
  }
  const bits = (n, v, c, size) => { for (let i = 0; i < n; i++) api.spark(api.T(), P.toArray(), [api.rnd(-v, v), api.rnd(-v * 0.5, v), api.rnd(-v, v)], api.rnd(0.7, 1.5), size, c[i % c.length], RED, { k: 1.4, g: 30, flick: 0.5 }); };
  return {
    summon,
    reset() { gm = false; st = ''; g.visible = false; wait = FIRST; },
    game(on) { gm = on; wave = 0; st = ''; g.visible = false; wait = FIRST; },
    get info() { return { st, gold, wave, hp, downs, pos: P.toArray() }; },
    // 煙火在 p 爆開。以視線判斷：畫面上看起來有掃到就算中，不管前後距離
    hit(p, pow) {
      if (st !== 'in' && st !== 'hover') return false;
      ray.origin.copy(camera.position); ray.direction.set(...p).sub(camera.position).normalize();
      if (ray.distanceToPoint(P) > 9 + (24 + pow * 26) * 0.35) return false;
      const d = pow > 0.8 ? 3 : pow > 0.35 ? 2 : 1; hp -= d; hurt = 1; bits(22, 46, [RED, GREEN, GREY], 1.8); api.snd.ufo('hit');
      if (hp <= 0) { go('fall'); if (gm) { wave++; api.down(gold ? 2 : 1); } else downs++; const v = side * Math.min(20, 14 * camera.aspect); vel = [Math.cos(yaw) * v, 16, -Math.sin(yaw) * v]; api.snd.ufo('fall'); }
      return true;
    },
    // open：目前能不能亂入（自由放煙火、沒在跳舞、沒開面板）
    update(dt, az, open) {
      if (!st && gm) { summon(); return; }
      if (!st) { if (open && (wait -= dt) <= 0) summon(); return; }
      t += dt; yaw = az; hurt *= Math.exp(-dt * 4); const T = api.T();
      const half = Math.min(105, 85 * camera.aspect), at = (s, y) => [Math.cos(az) * s + Math.sin(az) * 30, y, -Math.sin(az) * s + Math.cos(az) * 30];
      if (st === 'fall') {
        vel[1] -= 70 * dt; P.x += vel[0] * dt; P.y += vel[1] * dt; P.z += vel[2] * dt; g.rotation.z += dt * 3.2 * side; body.rotation.y += dt * 9;
        if ((puff += dt) > 0.03) { puff = 0; api.spark(T, P.toArray(), [api.rnd(-6, 6), 8, api.rnd(-6, 6)], 1.3, 4, RED, GREY, { k: 1, g: -6, flick: 0.4 }); }
        if (P.y < 26 || (gm && t > 0.4)) { // 挑戰模式在空中就炸，讓下一台快點來
          const p = P.toArray(); api.flash(p, api.burst(p, 0.8, 'peony'), 1); api.burst(p, 0.4, 'ring'); bits(40, 70, [GREY, GREEN, RED], 2.6); api.snd.boom(1); api.shake();
          if (gm) api.say(gold ? tr('goldHit') : tr('nth', wave), p, '#ffd27a'); else { api.say(tr('down', downs), p, '#ffd27a'); api.tip(); } st = ''; g.visible = false; wait = api.rnd(...GAP);
        }
      } else {
        if (!open && st !== 'out') go('out');
        if (!gm && t > STAY && st === 'hover') { go('out'); api.snd.ufo('out'); }
        if (st === 'hover') ph += dt * Math.min(0.7, SPEED / half) * pace();
        const w = ph, goal = new THREE.Vector3(...at(side * half * Math.cos(w), 156 + Math.sin(T * 1.3) * 16));
        if (st === 'in') { const u = Math.min(1, t / (gm ? 1.2 : 2.2)), e = 1 - (1 - u) ** 3; P.set(...at(side * (half + 170 * (1 - e)), goal.y + 50 * (1 - e))); if (u === 1) go('hover'); }
        else if (st === 'hover') P.lerp(goal, 1 - Math.exp(-dt * 6));
        else { P.set(from.x + Math.cos(az) * side * t * t * 170, from.y + t * t * 120, from.z - Math.sin(az) * side * t * t * 170); if (t > 1.6) { st = ''; g.visible = false; wait = api.rnd(...GAP); } }
        body.rotation.y += dt * 1.6; g.rotation.z = Math.sin(T * 1.7) * 0.08 + Math.sin(T * 47) * hurt * (api.calm ? 0.05 : 0.3);
        if (hp < maxHp() && (puff += dt) > 0.05 * hp) { puff = 0; api.spark(T, P.toArray(), [api.rnd(-5, 5), 10, api.rnd(-5, 5)], 1.4, 3, hp <= 2 ? RED : GREY, GREY, { k: 1, g: -8 }); } // 受傷冒煙
      }
      beam.material.uniforms.t.value = T; const a = beam.material.uniforms.a; a.value += ((st === 'hover' && hurt < 0.3 ? 0.8 : 0) - a.value) * (1 - Math.exp(-dt * 5));
    },
  };
}
