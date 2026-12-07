// Monsoon Cup — audio: every sound is synthesized with WebAudio.
// One job: whistle, kicks, crowd and rain, with no audio files at all.

export function createAudio() {
  let ctx = null;
  let rainGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    startRain(ctx);
    return ctx;
  }

  function noiseBuffer(c, seconds) {
    const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startRain(c) {
    // The monsoon never stops: soft filtered noise, low and constant.
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 2);
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    rainGain = c.createGain();
    rainGain.gain.value = 0.045;
    src.connect(filter).connect(rainGain).connect(c.destination);
    src.start();
  }

  function blip(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  }

  function noiseBurst(dur, filterFreq, gain) {
    const c = ensure();
    if (!c || muted) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur + 0.1);
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start();
    src.stop(c.currentTime + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    kick() { blip(140, 0.12, 'sine', 0.5, 55); noiseBurst(0.06, 700, 0.25); },
    pass() { blip(220, 0.07, 'triangle', 0.3, 140); },
    tackle() { noiseBurst(0.12, 400, 0.35); },
    bounce() { blip(90, 0.06, 'sine', 0.18, 60); },
    whistle(long) {
      // Two-peep referee whistle: a short blast, then a long one.
      blip(2350, 0.22, 'square', 0.12);
      setTimeout(() => blip(2350, long ? 0.9 : 0.4, 'square', 0.12), 260);
    },
    crowdCheer() {
      // The stands erupt: a swell of filtered noise, then a slow fade.
      const c = ensure();
      if (!c || muted) return;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer(c, 2.2);
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      const g = c.createGain();
      g.gain.setValueAtTime(0.001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 2.1);
      src.connect(filter).connect(g).connect(c.destination);
      src.start();
      src.stop(c.currentTime + 2.2);
      if (rainGain) rainGain.gain.setValueAtTime(0.02, c.currentTime);
    },
  };
}
