// SECOND LOOK — WebAudio sound, no assets. A soft ambient pad per scene,
// a rising chime per combo step, a low thud for a wrong click, a paper
// whoosh between levels. Audio only starts after the first interaction.
let ctx = null, master = null, padNodes = [], muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.8;
}
function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
export function sfxFound(combo) {
  const base = 523.25 * Math.pow(2, (combo - 1) * 2 / 12);
  tone(base, 0.34, 'sine', 0.18);
  tone(base * 1.5, 0.4, 'sine', 0.13, 0.07);
  tone(base * 2, 0.5, 'triangle', 0.1, 0.14);
  // paper-sparkle: quick pentatonic glints as the word flies home
  [2, 2.5, 3, 4].forEach((m, i) => tone(base * m, 0.22, 'sine', 0.045, 0.2 + i * 0.09));
  if (combo >= 3) tone(base * 3, 0.6, 'triangle', 0.07, 0.1, base * 4);
}
export function sfxWrong() { tone(140, 0.22, 'triangle', 0.16, 0, 82); }
export function sfxHint() { tone(880, 0.3, 'sine', 0.1); tone(1174.7, 0.42, 'sine', 0.09, 0.12); }
export function sfxClick() { tone(660, 0.07, 'triangle', 0.07); }
export function sfxClear() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.55, 'sine', 0.15, i * 0.11));
}
export function sfxWhoosh() {
  if (!ctx) return;
  const dur = 0.5, buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = 1.1;
  filt.frequency.setValueAtTime(420, ctx.currentTime);
  filt.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime + dur);
  const g = ctx.createGain(); g.gain.value = 0.1;
  src.connect(filt); filt.connect(g); g.connect(master);
  src.start();
}
const PADS = {
  harbor: [196, 293.66], alpine: [174.61, 261.63], desert: [220, 329.63],
  kyoto: [185, 277.18], temple: [146.83, 220], carnival: [164.81, 246.94],
};
export function startPad(levelId) {
  if (!ctx) return;
  stopPad();
  const [f1, f2] = PADS[levelId] || PADS.harbor;
  for (const [freq, vol] of [[f1, 0.028], [f2, 0.02], [f1 * 2.003, 0.01]]) {
    const osc = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lfoG = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    g.gain.value = vol;
    lfo.frequency.value = 0.07 + Math.random() * 0.05;
    lfoG.gain.value = vol * 0.55;
    lfo.connect(lfoG); lfoG.connect(g.gain);
    osc.connect(g); g.connect(master);
    osc.start(); lfo.start();
    padNodes.push(osc, lfo);
  }
}
export function stopPad() {
  for (const n of padNodes) { try { n.stop(); } catch { /* already stopped */ } }
  padNodes = [];
}
