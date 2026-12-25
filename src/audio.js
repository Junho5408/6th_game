// 음원 파일 없이 WebAudio로 만든 효과음
let ac, out, nb; export const audio = { mute: false, vol: .8, music: .7 };
export const bus = () => ac && { ac, out, nb };
export function setVol() { if (out) out.gain.value = audio.mute ? 0 : audio.vol * .65; }
export function startAudio() {
  if (ac) return ac.resume(); try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); setVol(); out.connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const w = src(), f = filt('bandpass', 380, .6), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); w.loop = true; g.gain.value = .05; l.frequency.value = .13; lg.gain.value = .03; l.connect(lg).connect(g.gain); w.connect(f).connect(g).connect(out); w.start(); l.start();
}
export function toggleMute() { audio.mute = !audio.mute; setVol(); return audio.mute; }
const src = () => { const s = ac.createBufferSource(); s.buffer = nb; return s; }, filt = (t, f, q) => { const b = ac.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; };
const env = (v, d, at = .005) => { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + d); g.connect(out); return g; };
const whoosh = (f0, f1, d, v, q = 1.4) => { const s = src(), f = filt('bandpass', f0, q), t = ac.currentTime; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); s.connect(f).connect(env(v, d, d * .3)); s.start(t, Math.random()); s.stop(t + d + .05); };
const tone = (f0, f1, d, v, type = 'sine') => { const o = ac.createOscillator(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(v, d)); o.start(); o.stop(t + d + .05); };
const S = {
  swing: () => whoosh(900 + Math.random() * 500, 3200, .2, .5), heavy: () => { whoosh(400, 2600, .32, .7); tone(180, 60, .3, .3); },
  hit: () => { whoosh(3500, 500, .12, .8, .7); tone(190, 55, .14, .6, 'triangle'); tone(2600 + Math.random() * 700, 1900, .16, .07); }, crit: () => { S.hit(); tone(3400, 3100, .5, .12); tone(5100, 4900, .4, .05); },
  draw: () => { whoosh(1800, 7000, .22, .7, 2); tone(3800, 5200, .45, .07); tone(240, 70, .22, .35); }, sheath: () => { tone(2900, 2600, .09, .16, 'square'); tone(5200, 5000, .5, .07); whoosh(5200, 2400, .07, .5, 3); }, sprout: () => { whoosh(160, 2400, .8, .9, .8); tone(70, 190, .7, .5); tone(1320, 1980, .8, .07); },
  cut: () => { whoosh(5200, 300, .3, 1.1, .6); tone(150, 38, .4, .85); tone(3100, 2900, .5, .08); }, ...Object.fromEntries([0, 1, 2, 3, 4].map(i => ['pass' + i, () => tone(980 * 1.122 ** i, 1000 * 1.122 ** i, .32, .08, 'triangle')])),
  glass: () => { whoosh(7000, 2600, .7, .7, .7); for (let i = 0; i < 6; i++) tone(2200 + Math.random() * 3800, 1800 + Math.random() * 2600, .3 + Math.random() * .6, .05, 'triangle'); },
  dash: () => whoosh(500, 2200, .3, .55, .8), jump: () => whoosh(300, 900, .2, .3), skill: () => { whoosh(300, 4200, .6, .9, .9); tone(620, 1500, .5, .12); }, warn: () => tone(1250, 1150, .22, .07, 'triangle'), hurt: () => { tone(150, 60, .22, .7, 'square'); whoosh(1200, 300, .2, .5); },
  talk: () => tone(520 + Math.random() * 60, 480, .05, .035, 'triangle'), open: () => { whoosh(1200, 3000, .16, .18); tone(740, 880, .2, .06); }, chest: () => { [0, 1, 2, 3].forEach(i => setTimeout(() => tone(587 * [1, 1.189, 1.498, 2][i], 587 * [1, 1.189, 1.498, 2][i], .7, .11, 'triangle'), i * 90)); whoosh(400, 3000, .5, .2); },
  level: () => { [0, 1, 2, 3, 4].forEach(i => setTimeout(() => tone(440 * [1, 1.122, 1.335, 1.498, 2][i], 440 * [1, 1.122, 1.335, 1.498, 2][i], 1.1, .12, 'triangle'), i * 75)); }, pill: () => { tone(420, 840, .35, .16); tone(630, 1260, .5, .08); }, brk: () => { S.glass(); tone(95, 40, .6, .9); tone(1900, 700, .4, .16, 'triangle'); }, swap: () => { whoosh(700, 3600, .22, .5); tone(780, 1170, .25, .1); }, block: () => { tone(1700, 1500, .16, .22, 'square'); whoosh(4200, 1800, .1, .5); }, bow: () => { whoosh(2400, 600, .16, .5, 2); tone(260, 140, .12, .3, 'triangle'); },
  roar: () => { tone(140, 52, 1.2, .8, 'sawtooth'); whoosh(700, 160, 1.3, 1, .6); }, ice: () => { tone(2900, 2500, .5, .1); whoosh(6000, 2500, .35, .5, 1.6); }, bell: () => { for (const [f, v] of [[880, .16], [2210, .07], [3520, .04]]) tone(f, f * .995, 1.6, v); }, thunder: () => { whoosh(2600, 70, 1.4, 1.2, .4); tone(70, 30, 1.2, .9); }, drum: () => { tone(120, 45, .5, .9); whoosh(900, 200, .08, .4); },
  charge: () => { whoosh(200, 2600, 1.3, .5, 3); tone(110, 440, 1.3, .16); tone(660, 1320, 1.3, .06); }, boom: () => { whoosh(1400, 90, 1.1, 1.3, .5); tone(120, 32, .9, 1); }, blade: () => tone(1800 + Math.random() * 1400, 900, .18, .06, 'triangle'), equip: () => { tone(2100, 2000, .5, .12); tone(3150, 3100, .6, .06); whoosh(2500, 5000, .18, .25); }, dodge: () => { tone(900, 1800, .5, .15); whoosh(4000, 400, .6, .4); },
};
export const sfx = n => { if (ac && !audio.mute) S[n]?.(); };
