// 음원 파일 없이 WebAudio로 만든 효과음
let ac, out, nb; export const audio = { mute: false };
export function startAudio() {
  if (ac) return ac.resume(); try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const w = src(), f = filt('bandpass', 380, .6), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); w.loop = true; g.gain.value = .05; l.frequency.value = .13; lg.gain.value = .03; l.connect(lg).connect(g.gain); w.connect(f).connect(g).connect(out); w.start(); l.start();
}
export function toggleMute() { audio.mute = !audio.mute; if (out) out.gain.value = audio.mute ? 0 : .5; return audio.mute; }
const src = () => { const s = ac.createBufferSource(); s.buffer = nb; return s; }, filt = (t, f, q) => { const b = ac.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; };
const env = (v, d, at = .005) => { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + d); g.connect(out); return g; };
const whoosh = (f0, f1, d, v, q = 1.4) => { const s = src(), f = filt('bandpass', f0, q), t = ac.currentTime; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); s.connect(f).connect(env(v, d, d * .3)); s.start(t, Math.random()); s.stop(t + d + .05); };
const tone = (f0, f1, d, v, type = 'sine') => { const o = ac.createOscillator(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(v, d)); o.start(); o.stop(t + d + .05); };
const S = {
  swing: () => whoosh(900 + Math.random() * 500, 3200, .2, .5), heavy: () => { whoosh(400, 2600, .32, .7); tone(180, 60, .3, .3); },
  hit: () => { whoosh(3500, 500, .12, .8, .7); tone(190, 55, .14, .6, 'triangle'); tone(2600 + Math.random() * 700, 1900, .16, .07); }, crit: () => { S.hit(); tone(3400, 3100, .5, .12); tone(5100, 4900, .4, .05); },
  dash: () => whoosh(500, 2200, .3, .55, .8), jump: () => whoosh(300, 900, .2, .3), skill: () => { whoosh(300, 4200, .6, .9, .9); tone(620, 1500, .5, .12); }, warn: () => tone(1250, 1150, .22, .07, 'triangle'), hurt: () => { tone(150, 60, .22, .7, 'square'); whoosh(1200, 300, .2, .5); },
  charge: () => { whoosh(200, 2600, 1.3, .5, 3); tone(110, 440, 1.3, .16); tone(660, 1320, 1.3, .06); }, boom: () => { whoosh(1400, 90, 1.1, 1.3, .5); tone(120, 32, .9, 1); }, blade: () => tone(1800 + Math.random() * 1400, 900, .18, .06, 'triangle'), equip: () => { tone(2100, 2000, .5, .12); tone(3150, 3100, .6, .06); whoosh(2500, 5000, .18, .25); }, dodge: () => { tone(900, 1800, .5, .15); whoosh(4000, 400, .6, .4); },
};
export const sfx = n => { if (ac && !audio.mute) S[n]?.(); };
