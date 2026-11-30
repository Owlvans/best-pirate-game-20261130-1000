// audio.js — sound from nothing but the WebAudio API: sea, wind and powder.
// No audio files ship with the game; every sound is synthesised. One clear job: noise.

let ctx = null, windGain = null, seaGain = null, master = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    // Looping filtered noise: the sea's hush.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const mkLoop = (freq, q, gain) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = gain;
      src.connect(f); f.connect(g); g.connect(master); src.start();
      return { src, f, g };
    };
    seaGain = mkLoop(220, 0.6, 0.05);
    windGain = mkLoop(700, 0.4, 0.0);
    // Slow swell LFO on the sea's gain.
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.025;
    lfo.connect(lfoG); lfoG.connect(seaGain.g); lfo.start();
  } catch (e) { ctx = null; }
}

// Wind strength 0..1 drives the wind loop's loudness and pitch.
export function setWindAudio(strength, speed) {
  if (!ctx || !windGain) return;
  windGain.g.gain.setTargetAtTime(0.02 + strength * 0.10, ctx.currentTime, 0.4);
  windGain.f.frequency.setTargetAtTime(500 + strength * 500 + speed * 2, ctx.currentTime, 0.4);
}

function noiseBurst(dur, freq, gainVal) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gainVal;
  src.connect(f); f.connect(g); g.connect(master); src.start();
}

function tone(freq, dur, gainVal, type = 'sine', slideTo = null) {
  if (!ctx) return;
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gainVal, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + dur);
}

export function sfx(name) {
  if (!ctx) return;
  if (name === 'cannon') { noiseBurst(0.5, 420, 0.9); tone(70, 0.45, 0.7, 'sine', 38); }
  else if (name === 'splash') { noiseBurst(0.3, 900, 0.25); }
  else if (name === 'hit') { noiseBurst(0.2, 300, 0.5); tone(120, 0.15, 0.3, 'square', 60); }
  else if (name === 'coin') { tone(880, 0.12, 0.25); setTimeout(() => tone(1320, 0.15, 0.2), 70); }
  else if (name === 'sink') { noiseBurst(0.9, 300, 0.4); tone(90, 0.9, 0.3, 'sine', 40); }
  else if (name === 'creak') { tone(160 + Math.random() * 60, 0.4, 0.06, 'sawtooth', 120); }
}
