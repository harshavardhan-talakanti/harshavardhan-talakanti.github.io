// Tiny sound-effects engine built on the Web Audio API.
// Every sound is synthesised from oscillators/noise, so there are no audio files.
// Sound is OFF by default and the AudioContext is only created after the visitor
// clicks the Sound button (browsers require a click anyway), so nothing autoplays.

let ctx = null;
let enabled = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// One short note: frequency (Hz), start delay, length, wave shape, loudness, optional glide target
function tone(freq, delay, dur, type = 'sine', vol = 0.06, glideTo = null) {
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);   // quick fade-in avoids clicks
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);  // fade-out
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Filtered noise that sweeps up and down: the base of the glitch sound used for transitions
function whoosh() {
  const dur = 1.1;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(300, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(2200, ctx.currentTime + dur * 0.5);
  filter.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + dur * 0.4);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
}

// The named effects the site uses
const effects = {
  ui:     () => { tone(880, 0, 0.07, 'sine', 0.05); tone(1320, 0.05, 0.08, 'sine', 0.04); },
  enter:  () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.18, 'triangle', 0.06)),
  glitch: () => { whoosh(); [0, 0.12, 0.31, 0.5].forEach((d, i) => tone(200 + i * 330, d, 0.06, 'square', 0.03, 90)); },
  collect: () => { tone(880, 0, 0.09, 'triangle', 0.06); tone(1320, 0.07, 0.14, 'triangle', 0.06); },
  tick:   () => tone(1500, 0, 0.025, 'square', 0.02),
  label:  () => tone(660, 0, 0.16, 'triangle', 0.045, 990),
  hop:    () => tone(300, 0, 0.18, 'square', 0.04, 760),
  toggle: () => tone(740, 0, 0.1, 'sine', 0.05),
  swish:  () => whoosh()
};

// A soft synthesized pad (a slow major-seventh chord with a gentle wobble) so the scene is not silent when sound is on.
let pad = null;
function startPad() {
  if (!ctx || pad) return;
  const master = ctx.createGain(); master.gain.setValueAtTime(0.0001, ctx.currentTime); master.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 3);
  const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.12; lfoG.gain.value = 0.02; lfo.connect(lfoG).connect(master.gain); lfo.start();
  const oscs = [174.61, 220, 261.63, 329.63, 440].map((f, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f * (1 + (i - 2) * 0.0015); const g = ctx.createGain(); g.gain.value = 0.18; o.connect(g).connect(master); o.start(); return o; });
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; master.disconnect?.(); master.connect(lp).connect(ctx.destination);
  pad = { master, oscs, lfo, lp };
}
function stopPad() {
  if (!pad || !ctx) return;
  const p = pad; pad = null; p.master.gain.cancelScheduledValues(ctx.currentTime); p.master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
  setTimeout(() => { p.oscs.forEach((o) => o.stop()); p.lfo.stop(); }, 1500);
}

export function isOn() { return enabled; }

// Turn sound on/off. Returns the new state.
export function setEnabled(on) {
  enabled = on;
  if (on) { if (ensureContext()) { effects.toggle(); startPad(); } } else stopPad();
  return enabled;
}

// Play an effect only if sound is on
export function play(name) {
  if (!enabled || !ctx) return;
  const fx = effects[name];
  if (fx) fx();
}
