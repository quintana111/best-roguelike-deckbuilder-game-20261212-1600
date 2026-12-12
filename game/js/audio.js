// audio.js — WebAudio synth sounds. No audio files, no network.
// All effects are short oscillator / noise bursts built on first use.

let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch (e) {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, low) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low || 1200;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol || 0.15, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(t0);
}

export function sfx(name) {
  if (muted) return;
  switch (name) {
    case 'play':
      noise(0.12, 0.1, 3000);
      tone(520, 0.09, 'triangle', 0.08, 760);
      break;
    case 'hit':
      noise(0.16, 0.22, 700);
      tone(110, 0.18, 'sawtooth', 0.14, 55);
      break;
    case 'block':
      tone(880, 0.07, 'square', 0.05);
      tone(1320, 0.06, 'square', 0.04);
      break;
    case 'heal':
      tone(660, 0.14, 'sine', 0.1, 990);
      break;
    case 'deny':
      tone(180, 0.12, 'square', 0.08, 140);
      break;
    case 'debuff':
      tone(220, 0.25, 'sawtooth', 0.07, 110);
      break;
    case 'buff':
      tone(330, 0.12, 'triangle', 0.09, 495);
      break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.1), i * 110));
      break;
    case 'boss':
      tone(70, 0.7, 'sawtooth', 0.16, 45);
      noise(0.5, 0.12, 400);
      break;
    case 'gameover':
      tone(220, 1.1, 'sine', 0.12, 55);
      break;
    case 'click':
      tone(700, 0.05, 'triangle', 0.06);
      break;
    case 'reward':
      tone(784, 0.12, 'triangle', 0.09);
      setTimeout(() => tone(1046, 0.16, 'triangle', 0.09), 100);
      break;
    default:
      break;
  }
}
