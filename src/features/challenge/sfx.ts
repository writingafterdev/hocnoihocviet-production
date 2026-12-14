/** Small sounds for the gift box, made with the Web Audio API (no files). Start it from a click so the browser lets it play. */
let ctx: AudioContext | null = null;
const KEY = 'ch-mute';
/** Whether the student turned the gift's sounds off (kept in this browser). */
export const isMuted = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setMuted = (m: boolean) => { try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* ignore */ } };
const audio = () => {
  if (isMuted()) return null;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
};
function tone(c: AudioContext, freq: number, at: number, dur: number, type: OscillatorType, vol: number, to?: number) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(c.destination); o.start(at); o.stop(at + dur + 0.02);
}
function noise(c: AudioContext, at: number, dur: number, vol: number, from: number, to: number) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
  f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f).connect(g).connect(c.destination); s.start(at); s.stop(at + dur);
}

/** The box starts to shake: a short rattle. */
export function sfxShake() { const c = audio(); if (!c) return; const t = c.currentTime; for (let i = 0; i < 5; i++) noise(c, t + i * 0.06, 0.05, 0.12, 900, 2400); }
/** One tick of the number rolling; `p` (0..1) is how far the roll is, so the pitch climbs as it slows down. */
export function sfxTick(p: number) { const c = audio(); if (!c) return; tone(c, 520 + p * 420, c.currentTime, 0.05, 'triangle', 0.1); }
/** The number lands: a pop, a rising whoosh and a bright chord. */
export function sfxLand() {
  const c = audio(); if (!c) return; const t = c.currentTime;
  tone(c, 220, t, 0.18, 'sine', 0.35, 70);
  noise(c, t, 0.35, 0.18, 400, 5000);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(c, f, t + 0.08 + i * 0.07, 0.7, 'triangle', 0.16); tone(c, f * 2, t + 0.08 + i * 0.07, 0.5, 'sine', 0.05); });
}
/** The confetti: a burst of sparkles. */
export function sfxConfetti() {
  const c = audio(); if (!c) return; const t = c.currentTime;
  noise(c, t, 0.25, 0.22, 1500, 7000);
  for (let i = 0; i < 9; i++) tone(c, 1400 + Math.random() * 2200, t + 0.05 + i * 0.07 + Math.random() * 0.03, 0.12, 'sine', 0.05);
  [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => tone(c, f, t + 0.15 + i * 0.09, 0.9, 'triangle', 0.1));
}
