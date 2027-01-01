// ===== SOUND =====
// Retro sound effects, made in the browser like an old games console: every sound is a few
// short beeps (oscillators) or bursts of noise. There are no sound files to download.
// To change a sound, change its notes (frequencies in Hz), lengths (seconds) or volume below.

const SAVE_KEY = 'creatureBattle.sound';
const VOLUME = 0.25;    // overall volume, 0 to 1
const MAX_VOICES = 14;  // more sounds than this at once are skipped, so fast rounds don't get noisy

let ctx = null, master = null, noiseBuffer = null, voices = 0;
// Some browsers block saving (private mode, strict settings): then the game still
// plays and simply doesn't remember the choice.
function readChoice() {
  try { return localStorage.getItem(SAVE_KEY) !== 'off'; } catch { return true; }
}
let on = readChoice();

export const soundOn = () => on;
export function setSound(value) {
  on = value;
  try { localStorage.setItem(SAVE_KEY, on ? 'on' : 'off'); } catch { /* not saved, still works */ }
  // Muting also silences sounds already playing or waiting to play (like the win jingle)
  if (master) master.gain.value = on ? VOLUME : 0;
  if (on) click();
}

// Browsers only allow sound after the player has clicked something, so the audio is
// started on first use (Start, Spin and the sound button are all clicks).
function audio() {
  if (!on) return null;
  if (!ctx) {
    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = VOLUME;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Volume shape of one sound: a very quick start, then fading away
function envelope(at, length, volume) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(master);
  return gain;
}
function track(source) {
  voices++;
  source.onended = () => voices--;
}

// A beep that slides from one note to another. wave: 'square', 'triangle', 'sawtooth' or 'sine'
function tone({wave = 'square', from, to = from, length = 0.1, volume = 0.4, delay = 0}) {
  if (!audio() || voices >= MAX_VOICES) return;
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(from, at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + length);
  osc.connect(envelope(at, length, volume));
  track(osc);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

// A burst of noise (crackle, whoosh, thud). filter: 'lowpass' sounds dull, 'highpass' hissy.
function noise({length = 0.1, volume = 0.4, filter = 'lowpass', freq = 1500, delay = 0}) {
  if (!audio() || voices >= MAX_VOICES) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const at = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const shape = ctx.createBiquadFilter();
  shape.type = filter;
  shape.frequency.value = freq;
  source.connect(shape).connect(envelope(at, length, volume));
  track(source);
  source.start(at, Math.random() * 0.5);
  source.stop(at + length + 0.02);
}

// Plays notes one after another: [[frequency, length], ...]
function tune(notes, wave = 'square', volume = 0.3, delay = 0) {
  for (const [freq, length] of notes) {
    tone({wave, from: freq, length: length * 1.3, volume, delay});
    delay += length;
  }
}

// ----- the game's sounds -----
export const click = () => tone({from: 880, length: 0.04, volume: 0.2});

// An attack lands. Bigger hits (and slams, pounces...) get a heavier thud.
export function hit(dealt, special) {
  const heavy = special || dealt >= 30;
  tone({from: heavy ? 180 : 260, to: 70, length: heavy ? 0.18 : 0.1, volume: 0.45});
  noise({length: heavy ? 0.16 : 0.07, volume: heavy ? 0.6 : 0.35, freq: heavy ? 900 : 1800});
  if (heavy) tone({wave: 'sine', from: 110, to: 40, length: 0.3, volume: 0.7});
}
export const miss = () => noise({length: 0.18, volume: 0.25, filter: 'bandpass', freq: 2500});

// Damage at the start of a round from Burning, Blizzard or Venom
export function tick(kind) {
  if (kind === 'burn') { noise({length: 0.12, volume: 0.3, filter: 'highpass', freq: 2500}); noise({length: 0.1, volume: 0.25, filter: 'highpass', freq: 3500, delay: 0.07}); }
  else if (kind === 'ice') tone({wave: 'triangle', from: 2100, to: 1600, length: 0.12, volume: 0.25});
  else tone({from: 160, to: 120, length: 0.15, volume: 0.25});
}

// An effect lands on a creature (it starts working next round)
export function effect(kind) {
  if (kind === 'burn') noise({length: 0.35, volume: 0.35, filter: 'lowpass', freq: 700});
  else if (kind === 'freeze' || kind === 'blizzard') tune([[1319, 0.05], [1760, 0.05], [2637, 0.1]], 'triangle', 0.22);
  else if (kind === 'venom') tune([[220, 0.07], [196, 0.07], [175, 0.1]], 'square', 0.18);
  else if (kind === 'blind') noise({length: 0.25, volume: 0.5, filter: 'highpass', freq: 1200});
}

export const defeat = () => tone({from: 440, to: 90, length: 0.45, volume: 0.35});
export const rebirth = () => tune([[523, 0.07], [659, 0.07], [784, 0.07], [1047, 0.18]], 'square', 0.28);

// End of a battle. delay lets the last hits of the round finish first.
export const win = (delay = 0.7) => tune([[523, 0.11], [659, 0.11], [784, 0.11], [1047, 0.38]], 'square', 0.3, delay);
export const lose = (delay = 0.7) => tune([[392, 0.18], [330, 0.18], [262, 0.18], [196, 0.45]], 'triangle', 0.4, delay);
export const draw = (delay = 0.7) => tune([[440, 0.15], [440, 0.3]], 'triangle', 0.35, delay);

// Ticks while a wheel spins, slowing down like the wheel (it eases out over `seconds`)
export function spinTicks(seconds) {
  const ticks = 32;
  for (let i = 1; i <= ticks; i++) {
    const delay = seconds * (1 - Math.cbrt(1 - i / ticks));
    // started when it's due, so the ticks don't all count towards MAX_VOICES at once
    setTimeout(() => tone({from: 1500, length: 0.025, volume: 0.12}), delay * 1000);
  }
}
// The spin result: a chime for a new creature, a buzz for an empty slice
export const gotCreature = () => tune([[784, 0.08], [1175, 0.2]], 'square', 0.28);
// A Legendary or rarer creature gets a fanfare. tier 1 to 4: each rarer find goes on
// longer and ends higher, and the rarest two also get a sparkle.
export function rareFind(tier) {
  const notes = [523, 659, 784, 1047, 1319, 1568, 2093].slice(0, tier + 3);
  tune(notes.map((freq, i) => [freq, i === notes.length - 1 ? 0.5 : 0.1]), 'square', 0.3);
  tone({wave: 'triangle', from: 262, to: 523, length: 0.5, volume: 0.4});
  if (tier >= 3) tune([[2637, 0.06], [3136, 0.06], [3520, 0.06], [4186, 0.25]], 'triangle', 0.2, 0.9);
}
export const nothing = () => tone({from: 150, to: 110, length: 0.3, volume: 0.3});
