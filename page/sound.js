// 全部以 WebAudio 即時合成，不使用任何取樣
import { BPM, FREEZE, LOOP } from './crew.js';
import { SCORE } from './score.js';

// ★ 彩蛋音檔：把檔案放到專案的 public/ 資料夾，這裡填 '/檔名.mp3'。留空則用裝置的日語語音
const EGG_SOUND = '/yarimasune.mp3';

let eggBuf = null;
let ctx, master, wet, noise, muted = false, groove = null;
const now = () => ctx.currentTime;

let primed = false;
export function unlock() {
  if (!primed && window.speechSynthesis) { primed = true; try { speechSynthesis.getVoices(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* 沒有語音功能 */ } } // iOS 要先在點擊當下用過一次
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.2, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3; }
    const rev = ctx.createConvolver(); rev.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.32; wet.connect(rev).connect(master);
  }
  if (EGG_SOUND && !eggBuf) eggBuf = fetch(EGG_SOUND).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((a) => ctx.decodeAudioData(a)).catch((e) => { console.warn('彩蛋音檔載入失敗，改用語音', e); return null; });
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, now(), 0.02); }

function env(t, peak, a, dec, out = master, send = 0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  g.connect(out); if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(wet); }
  return g;
}
function osc(type, f0, f1, t, dur, g) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(g); o.start(t); o.stop(t + dur + 0.1);
}
function hiss(t, dur, type, f, q, g) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true;
  b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g); s.start(t, Math.random()); s.stop(t + dur + 0.1);
}
const ok = () => ctx && ctx.state === 'running';
export function whistle(dur) { if (!ok()) return; const t = now(); osc('sine', 500, 1900, t, dur, env(t, 0.035, dur * 0.7, dur * 0.3, master, 0.5)); hiss(t, 0.3, 'bandpass', 900, 1, env(t, 0.1, 0.01, 0.28)); }
export function boom(p) {
  if (!ok()) return; const t = now();
  osc('sine', 120 + p * 20, 32, t, 0.5 + p * 0.4, env(t, 0.4 + p * 0.35, 0.004, 0.5 + p * 0.5, master, 0.5));
  hiss(t, 0.7, 'lowpass', 900, 0.4, env(t, 0.22 + p * 0.2, 0.004, 0.45 + p * 0.3, master, 0.7));
  for (let i = 0; i < 8 + p * 16; i++) { const q = t + 0.35 + Math.random() * 1.1; hiss(q, 0.03, 'highpass', 4500, 0.5, env(q, 0.03 + Math.random() * 0.05, 0.001, 0.03)); }
}
// 彩蛋台詞：有音檔就播音檔，否則用語音
export async function egg(text) {
  const b = await eggBuf;
  if (!b || !ok()) return say(text);
  const n = ctx.createBufferSource(); n.buffer = b; n.connect(master); n.start(); return 'file';
}
// 用裝置內建的日語語音唸台詞；沒有日語語音就不唸。優先挑男聲，其餘降低音高
export function say(text) {
  if (muted || !window.speechSynthesis) return false;
  const ja = speechSynthesis.getVoices().filter((v) => /^ja/i.test(v.lang)), man = ja.find((v) => /otoya|hattori|ichiro|keita|daichi|naoki|eddy|reed|rocko/i.test(v.name)), v = man || ja[0];
  if (!v) return false;
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.pitch = man ? 0.9 : 0.55; u.rate = 0.95; u.volume = 1;
  speechSynthesis.cancel(); speechSynthesis.speak(u); return v.name;
}
// 彩蛋：8-bit 野獸咆哮。低頻方波快速抖動加雜訊，經共振峰做出「嘎——嗚」
export function roar() {
  if (!ok()) return;
  const t = now(), D = 1.15, f = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
  f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(320, t); f.frequency.exponentialRampToValueAtTime(980, t + 0.22); f.frequency.exponentialRampToValueAtTime(260, t + D);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.1, t + 0.09); g.gain.setValueAtTime(1.1, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + D);
  am.gain.value = 0.6; lfo.type = 'square'; lfo.frequency.setValueAtTime(34, t); lfo.frequency.linearRampToValueAtTime(19, t + D); depth.gain.value = 0.4; lfo.connect(depth).connect(am.gain); lfo.start(t); lfo.stop(t + D);
  f.connect(am).connect(g); g.connect(master); g.connect(wet);
  for (const [d, k] of [[0.25, 1], [0.5, 0.503]]) { // 階梯式音高，保留 8-bit 味
    const o = ctx.createOscillator(); o.setPeriodicWave(duty(d));
    for (let i = 0; i < 24; i++) { const u = i / 23; o.frequency.setValueAtTime(k * (u < 0.2 ? 95 + u * 425 : 180 * 0.36 ** ((u - 0.2) / 0.8)), t + u * D); }
    o.connect(f); o.start(t); o.stop(t + D);
  }
  drum(t, D * 0.8, 0.28, 0.5, f);
}
const N = (m) => 440 * 2 ** ((m - 69) / 12);
export function pluck(m, t = ok() ? now() : 0, v = 0.16) { if (!ok()) return; const g = env(t, v, 0.004, 0.7, master, 0.8); osc('triangle', N(m), N(m), t, 0.8, g); osc('sine', N(m + 12), N(m + 12), t, 0.5, g); }
export function tick(last) { if (!ok()) return; const t = now(); osc('square', last ? 1320 : 880, last ? 1320 : 880, t, 0.12, env(t, 0.07, 0.003, last ? 0.5 : 0.14, master, 0.4)); }

// 舞台音樂：INMU KING 的 8-bit 版（出處見 score.js），用紅白機的四個聲道即時合成，56 拍循環
const B = 60 / BPM;
const waves = {};
function duty(d) { // 指定工作週期的方波，紅白機的聲音來源
  if (!waves[d]) { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * d); waves[d] = ctx.createPeriodicWave(re, im, { disableNormalization: true }); }
  return waves[d];
}
function chip(m, t, len, v, d, bus, { echo = 0, vib = 0, slide = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.setPeriodicWave(duty(d)); o.frequency.setValueAtTime(N(m), t);
  if (slide) o.frequency.linearRampToValueAtTime(N(m + slide), t + len);
  if (vib) for (let q = 0.12; q < len; q += 0.045) o.frequency.setValueAtTime(N(m + (Math.round(q / 0.045) % 2 ? vib : -vib)), t + q);
  for (let k = 0; k < 6; k++) g.gain.setValueAtTime(v * (1 - k * 0.13), t + (len * k) / 6); // 階梯式音量
  g.gain.setValueAtTime(0, t + len); o.connect(g); g.connect(bus);
  if (echo) { const w = ctx.createDelay(1), e = ctx.createGain(); w.delayTime.value = B * 0.75; e.gain.value = echo; g.connect(w).connect(e).connect(bus); }
  o.start(t); o.stop(t + len + 0.02);
}
let crush;
function drum(t, len, rate, v, bus) { // 低取樣率雜訊
  if (!crush) { crush = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = crush.getChannelData(0); let h = 0; for (let i = 0; i < d.length; i++) { if (i % 6 === 0) h = Math.random() < 0.5 ? -1 : 1; d[i] = h; } }
  const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = crush; n.loop = true; n.playbackRate.value = rate;
  for (let k = 0; k < 5; k++) g.gain.setValueAtTime(v * (1 - k * 0.2), t + (len * k) / 5); g.gain.setValueAtTime(0, t + len); n.connect(g).connect(bus); n.start(t, Math.random() * 0.5); n.stop(t + len + 0.02);
}
const DRUM = {
  36: (t, v, bus) => osc('triangle', 210, 45, t, 0.13, env(t, 0.75 * v, 0.002, 0.14, bus)),
  40: (t, v, bus) => { drum(t, 0.13, 0.62, 0.26 * v, bus); osc('triangle', 240, 120, t, 0.06, env(t, 0.3 * v, 0.002, 0.07, bus)); },
  42: (t, v, bus) => drum(t, 0.035, 2, 0.12 * v, bus), 44: (t, v, bus) => drum(t, 0.05, 1.7, 0.12 * v, bus), 49: (t, v, bus) => drum(t, 0.5, 1.1, 0.2 * v, bus),
};
const at = (n) => (e) => Math.floor(e[0]) === n;
function beatAt(b, t, bus) {
  const u = (e) => t + (e[0] - b) * B, len = (e) => Math.max(0.03, e[1] * B * 0.94);
  SCORE.Square1.filter(at(b)).forEach((e) => chip(e[2], u(e), len(e), 0.115 * e[3], 0.25, bus, { echo: 0.22, vib: e[1] >= 0.7 ? 0.12 : 0 }));
  SCORE.Square2.filter(at(b)).forEach((e) => chip(e[2], u(e), len(e), 0.085 * e[3], 0.5, bus));
  SCORE.Triangle.filter(at(b)).forEach((e) => osc('triangle', N(e[2]), N(e[2]), u(e), len(e), env(u(e), 0.5, 0.003, len(e), bus)));
  SCORE.Noise.filter(at(b)).forEach((e) => DRUM[e[2]]?.(u(e), e[3], bus));
}
// 收尾：回到主音 F 的一記重音，自然衰減
function cadence(t, bus) {
  for (const [m, v, d] of [[65, 0.10, 0.5], [68, 0.07, 0.5], [72, 0.07, 0.25], [77, 0.12, 0.25]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.setPeriodicWave(duty(d)); o.frequency.value = N(m); for (let k = 0; k < 12; k++) g.gain.setValueAtTime(v * (1 - k / 12) ** 1.5, t + k * 0.11); g.gain.setValueAtTime(0, t + 1.32); o.connect(g).connect(bus); g.connect(wet); o.start(t); o.stop(t + 1.35); }
  osc('triangle', N(41), N(41), t, 1.1, env(t, 0.6, 0.003, 1.1, bus)); DRUM[36](t, 1, bus); DRUM[49](t, 1, bus);
}
// 從第 from 拍開始，到第 end 拍以重音收尾（不給就一直循環）；回傳目前拍數（不取餘數），沒有聲音時回傳 null
export function startGroove(from = 0, end = Infinity) {
  if (!ok()) return null;
  stopGroove();
  const bus = ctx.createGain(); bus.gain.value = 0.85; bus.connect(master);
  const g = groove = { bus, t0: now() + 0.06 - from * B, next: from, end };
  return () => (ctx.state === 'running' && groove === g ? (now() - g.t0) / B : null);
}
export function pump() {
  if (!groove || !ok()) return;
  const cur = (now() - groove.t0) / B; if (groove.next < cur - 1 && cur < groove.end) groove.next = Math.ceil(cur); // 分頁切回來時跳過已錯過的拍
  while (groove.next < cur + 1.5 && groove.next <= groove.end) { if (groove.next === groove.end) { cadence(Math.max(now(), groove.t0 + groove.end * B), groove.bus); groove.next = Infinity; break; } beatAt(groove.next % LOOP, Math.max(now(), groove.t0 + groove.next * B), groove.bus); groove.next++; }
}
export function stopGroove() { if (groove) { groove.bus.gain.setTargetAtTime(0, now(), 0.05); const g = groove.bus; setTimeout(() => g.disconnect(), 400); groove = null; } }
// 彩蛋 UFO：進場的顫音、命中的金屬聲、墜落的下滑音、逃走的上滑音
export function ufo(kind) {
  if (!ok()) return; const t = now();
  if (kind === 'in') { for (let i = 0; i < 9; i++) osc('triangle', i % 2 ? 620 : 830, i % 2 ? 830 : 620, t + i * 0.16, 0.16, env(t + i * 0.16, 0.10, 0.01, 0.16, master, 0.5)); }
  else if (kind === 'hit') { osc('square', 1500, 240, t, 0.16, env(t, 0.09, 0.002, 0.18, master, 0.4)); hiss(t, 0.12, 'bandpass', 3200, 4, env(t, 0.3, 0.002, 0.12)); }
  else if (kind === 'fall') osc('sawtooth', 900, 70, t, 1.5, env(t, 0.09, 0.02, 1.5, master, 0.5));
  else osc('triangle', 500, 2400, t, 0.7, env(t, 0.09, 0.02, 0.7, master, 0.6));
}
