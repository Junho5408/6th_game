// 음원 파일 없이 연주하는 배경 음악: 가야금(현 뜯는 소리), 대금(바람 소리 섞인 관악), 북, 깔리는 현. 지역마다 음계와 빠르기가 다르고 싸움이 나면 북이 붙는다
import { bus, audio } from './audio.js';
const SC = { pyeong: [0, 2, 5, 7, 9], gyemyeon: [0, 3, 5, 7, 10], dark: [0, 1, 5, 7, 8], bright: [0, 2, 4, 7, 9] };
const MOOD = { danpung: [57, 'gyemyeon', 74], cheongjuk: [62, 'pyeong', 70], seolsan: [59, 'gyemyeon', 60], jeoksa: [55, 'dark', 82], yeonhwa: [60, 'bright', 78], heukcheon: [50, 'dark', 66], title: [57, 'pyeong', 62] };
let mg = null, m = MOOD.title, name = 'title', layer = 'calm', step = 0, next = 0, bufs = {}, mel = 2, seed = 7, timer = 0, plan = [];
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, hz = n => 440 * Math.pow(2, (n - 69) / 12);
const note = d => { const s = SC[m[1]], o = Math.floor(d / 5); return m[0] + o * 12 + s[((d % 5) + 5) % 5]; };
function string(n) { // 뜯은 줄: 잡음을 줄 길이만큼 되먹여 삭인다
  if (bufs[n]) return bufs[n]; const { ac } = bus(), sr = ac.sampleRate, N = Math.max(2, Math.round(sr / hz(n))), L = (sr * 2.2) | 0, b = ac.createBuffer(1, L, sr), d = b.getChannelData(0); let p = 0; for (let i = 0; i < N; i++) { p = p * .45 + (Math.random() * 2 - 1) * .55; d[i] = p; }
  const k = n > 72 ? .4985 : .4992; for (let i = N; i < L; i++) d[i] = (d[i - N] + d[i - N + 1]) * k; for (let i = 0; i < L; i++) d[i] *= Math.min(1, (L - i) / (sr * .3)); return bufs[n] = b;
}
function pluck(n, t, v, bend = 0) { const { ac } = bus(), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = string(n); if (bend) { s.playbackRate.setValueAtTime(1, t + .1); s.playbackRate.linearRampToValueAtTime(1 + bend, t + .22); s.playbackRate.linearRampToValueAtTime(1, t + .4); } g.gain.setValueAtTime(v, t); s.connect(g).connect(mg); s.start(t); s.stop(t + 2.2); }
function flute(n, t, d, v) { const { ac, nb } = bus(), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), w = ac.createBufferSource(), f = ac.createBiquadFilter(), wg = ac.createGain(), F = hz(n);
  o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(F * .965, t); o.frequency.exponentialRampToValueAtTime(F, t + .12); o2.frequency.value = F * 2; l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(F * .012, t + d * .7); l.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .14); g.gain.setValueAtTime(v, t + d * .7); g.gain.linearRampToValueAtTime(.0001, t + d); w.buffer = nb; w.loop = true; f.type = 'bandpass'; f.frequency.value = F * 2; f.Q.value = 3; wg.gain.value = .22; const g2 = ac.createGain(); g2.gain.value = .12;
  o.connect(g); o2.connect(g2).connect(g); w.connect(f).connect(wg).connect(g); g.connect(mg); for (const x of [o, o2, l, w]) { x.start(t); x.stop(t + d + .05); } }
function pad(n, t, d, v) { const { ac } = bus(), g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + d * .4); g.gain.linearRampToValueAtTime(.0001, t + d); for (const k of [1, 1.004, .5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n) * k; o.connect(f); o.start(t); o.stop(t + d + .05); } f.connect(g).connect(mg); }
function drum(t, f, v, d = .35) { const { ac, nb } = bus(), o = ac.createOscillator(), g = ac.createGain(), w = ac.createBufferSource(), q = ac.createBiquadFilter(), wg = ac.createGain(); o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + .07); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(mg); w.buffer = nb; q.type = 'lowpass'; q.frequency.value = 1500; wg.gain.setValueAtTime(v * .5, t); wg.gain.exponentialRampToValueAtTime(.0001, t + .05); w.connect(q).connect(wg).connect(mg); o.start(t); o.stop(t + d); w.start(t, Math.random()); w.stop(t + .06); }
function beat(i, t, b) { // 한 마디 = 12박(굿거리처럼 셋씩 넷)
  const k = i % 12, bar = Math.floor(i / 12), hot = layer === 'battle' || layer === 'boss', phrase = bar % 8;
  if (k === 0) { plan = Array.from({ length: 12 }, (_, q) => R() < (q % 3 === 0 ? .8 : hot ? .5 : .28)); const root = [0, 0, 3, 2, 0, 1, 3, 0][phrase]; pad(note(root) - 12, t, b * 12.5, hot ? .034 : .026); if (layer !== 'calm' || bar % 2 === 0) pluck(note(root) - 12, t, .5); }
  if (plan[k] && !(layer === 'calm' && phrase % 4 === 3)) { mel += [-2, -1, -1, 1, 1, 2, 0][(R() * 7) | 0]; mel = Math.max(0, Math.min(9, mel)); if (phrase === 7 && k > 6) mel = mel > 5 ? mel - 1 : 5; pluck(note(mel), t + R() * .012, (hot ? .34 : .28) * (k % 3 ? .75 : 1), R() < .25 ? .04 : 0); }
  if (k === 0 && phrase % 4 === 2 && layer !== 'boss') { flute(note(5 + ((R() * 4) | 0)), t, b * 5.5, .05); flute(note(4 + ((R() * 4) | 0)), t + b * 6, b * 5, .045); }
  if (hot) { if (k % 6 === 0) drum(t, 52, .75, .5); if (k % 6 === 4 || k % 12 === 9) drum(t, 88, .4, .22); if (k % 3 === 2 && R() < .7) drum(t, 170, .16, .09); }
  if (layer === 'boss') { if (k % 3 === 0) pluck(note(k % 6 ? 1 : 0) - 24, t, .55); if (k === 0 && phrase % 2 === 0) { flute(note(7 - (phrase % 5)), t, b * 7, .055); pad(note(2), t, b * 12, .03); } }
}
function run() { const c = bus(); if (!c) return; const { ac, out } = c; if (!mg) { mg = ac.createGain(); const d = ac.createDelay(1), f = ac.createGain(), lp = ac.createBiquadFilter(); d.delayTime.value = .31; f.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 2400; mg.connect(out); mg.connect(lp).connect(d).connect(f).connect(out); f.connect(d); next = ac.currentTime + .2; }
  mg.gain.value = audio.music; if (ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .05; const bpm = m[2] * (layer === 'boss' ? 1.5 : layer === 'battle' ? 1.36 : 1), b = 60 / bpm / 1.5; while (next < ac.currentTime + .35) { beat(step++, next, b); next += b; } }
export const music = {
  start() { if (!timer) timer = setInterval(run, 90); }, area(id) { if (id === name) return; name = id; m = MOOD[id] || MOOD.danpung; seed = 7 + id.length * 31 + id.charCodeAt(0); step = 0; mel = 3; },
  mood(l) { if (l !== layer) { layer = l; if (l !== 'calm') step = Math.ceil(step / 12) * 12; } }, get layer() { return layer; },
};
