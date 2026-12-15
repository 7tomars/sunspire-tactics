// Tiny synthesized sound effects (WebAudio, no assets). Everything is optional and mutable.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(320, 0.12, 'sine', 0.04, 420),
  swing: () => tone(900, 0.14, 'sawtooth', 0.03, 240),
  shoot: () => tone(1200, 0.16, 'square', 0.025, 500),
  boom: () => { tone(140, 0.35, 'sawtooth', 0.09, 50); tone(70, 0.4, 'sine', 0.1, 40); },
  hit: () => tone(200, 0.12, 'square', 0.06, 120),
  miss: () => tone(500, 0.18, 'sine', 0.04, 900),
  heal: () => { tone(523, 0.16, 'sine', 0.05); tone(784, 0.22, 'sine', 0.05, null, 0.1); },
  death: () => tone(300, 0.4, 'triangle', 0.07, 70),
  turn: () => { tone(440, 0.12, 'triangle', 0.05); tone(587, 0.16, 'triangle', 0.05, null, 0.1); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.07, null, i * 0.14)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.34, 'triangle', 0.07, null, i * 0.18)),
};
