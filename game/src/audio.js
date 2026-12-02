// All sound is synthesized with Web Audio at run time: no audio files, no
// network, nothing to download. The context is created lazily on the first
// user gesture, so the page stays silent (and error-free) until played.
let ctx = null;
let master = null;
let droneNodes = null;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

/** Call from any real user gesture (key, click) so audio is allowed. */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
  startDrone();
}

function startDrone() {
  if (!ctx || droneNodes) return;
  // A soft two-oscillator drone under the game: the ember humming.
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  gain.connect(master);
  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.value = 55;
  const o2 = ctx.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = 82.5;
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.4;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.015;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  o1.connect(gain);
  o2.connect(gain);
  o1.start();
  o2.start();
  lfo.start();
  droneNodes = { o1, o2, lfo, gain };
}

function tone({ type = 'sine', from = 440, to = null, seconds = 0.12, volume = 0.2, delay = 0 }) {
  const c = ensureContext();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noise({ seconds = 0.2, volume = 0.25, lowpass = 1200, delay = 0 }) {
  const c = ensureContext();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * seconds));
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export const sfx = {
  shoot() { tone({ type: 'square', from: 880, to: 440, seconds: 0.07, volume: 0.08 }); },
  kill() { noise({ seconds: 0.16, volume: 0.22, lowpass: 2400 }); tone({ type: 'triangle', from: 320, to: 90, seconds: 0.16, volume: 0.18 }); },
  spark() { tone({ type: 'sine', from: 1046, to: 1568, seconds: 0.09, volume: 0.14 }); },
  hurt() { noise({ seconds: 0.35, volume: 0.3, lowpass: 700 }); tone({ type: 'sawtooth', from: 160, to: 40, seconds: 0.35, volume: 0.22 }); },
  waveClear() { tone({ type: 'triangle', from: 523, seconds: 0.12, volume: 0.16 }); tone({ type: 'triangle', from: 784, seconds: 0.18, volume: 0.16, delay: 0.1 }); },
  gameOver() { tone({ type: 'triangle', from: 392, to: 196, seconds: 0.5, volume: 0.2 }); tone({ type: 'triangle', from: 262, to: 131, seconds: 0.7, volume: 0.2, delay: 0.35 }); },
  ring() { tone({ type: 'sine', from: 660, to: 990, seconds: 0.08, volume: 0.1 }); },
};
