// Emberlantern Duels — synthesized sound: every effect is a few WebAudio
// oscillators shaped live, so the game ships no audio files at all.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.15, gain = 0.1, delay = 0, freq = 900 } = {}) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, { type: 'triangle', dur: 0.08, gain: 0.05 }); },
  play() { tone(392, { type: 'triangle', dur: 0.16, gain: 0.1 }); tone(587, { type: 'triangle', dur: 0.2, gain: 0.08, delay: 0.07 }); noiseBurst({ dur: 0.08, gain: 0.04, freq: 1800 }); },
  spell() { tone(880, { type: 'sine', dur: 0.3, gain: 0.09, slide: 660 }); tone(1320, { dur: 0.24, gain: 0.05, delay: 0.09 }); },
  attack() { noiseBurst({ dur: 0.16, gain: 0.14, freq: 500 }); tone(160, { type: 'square', dur: 0.14, gain: 0.06, slide: -70 }); },
  hurt() { tone(220, { type: 'sawtooth', dur: 0.16, gain: 0.07, slide: -90 }); },
  death() { tone(330, { type: 'triangle', dur: 0.32, gain: 0.1, slide: -210 }); noiseBurst({ dur: 0.22, gain: 0.07, freq: 350 }); },
  heal() { tone(523, { dur: 0.22, gain: 0.07 }); tone(784, { dur: 0.28, gain: 0.07, delay: 0.1 }); },
  resonance() { [523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.26, gain: 0.08, delay: i * 0.07 })); },
  turn() { tone(440, { type: 'triangle', dur: 0.14, gain: 0.07 }); tone(554, { type: 'triangle', dur: 0.18, gain: 0.06, delay: 0.08 }); },
  error() { tone(185, { type: 'square', dur: 0.12, gain: 0.05 }); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.42, gain: 0.1, delay: i * 0.13 })); },
  lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.45, gain: 0.09, delay: i * 0.17 })); },
};
