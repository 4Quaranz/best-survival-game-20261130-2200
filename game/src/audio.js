// Emberwild — synthesized sound effects (WebAudio, no audio files).
// Everything is an oscillator or filtered noise burst, created on demand.
let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function blip(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  } catch { /* audio is decoration; never break the game */ }
}

function noiseBurst(dur, vol, lowpass) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass || 900;
    const g = c.createGain();
    g.gain.value = vol || 0.15;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  } catch { /* ignore */ }
}

export const sfx = {
  chop() { noiseBurst(0.07, 0.2, 1400); blip(180, 0.06, 'triangle', 0.1, 90); },
  pickup() { blip(620, 0.09, 'sine', 0.12, 940); },
  eat() { blip(300, 0.12, 'sine', 0.12, 180); blip(420, 0.1, 'sine', 0.08, 240); },
  hurt() { blip(140, 0.25, 'sawtooth', 0.14, 60); },
  wolfHit() { noiseBurst(0.12, 0.22, 700); },
  wolfDie() { blip(220, 0.4, 'sawtooth', 0.12, 50); },
  howl() { blip(520, 0.9, 'sine', 0.05, 760); blip(760, 0.7, 'sine', 0.04, 540); },
  build() { noiseBurst(0.12, 0.22, 500); blip(120, 0.15, 'triangle', 0.14, 70); },
  denied() { blip(160, 0.15, 'square', 0.07, 120); },
  cook() { blip(500, 0.1, 'sine', 0.1, 700); noiseBurst(0.2, 0.08, 2400); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'sine', 0.12), i * 140)); },
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.4, 'triangle', 0.1), i * 180)); },
  toggleMute() { muted = !muted; return muted; },
  isMuted() { return muted; },
};
