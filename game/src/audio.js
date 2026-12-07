// MIDNIGHT DERBY — generated WebAudio sound: referee whistle, boot thump, tackle scuff,
// goal roar, and a soft rain bed. Everything is synthesized; no audio files are loaded.
// The context starts on the first user gesture so the browser never blocks it.

export function createAudio() {
  let ctx = null;
  let rainGain = null;
  let unlocked = false;

  function ensureContext() {
    if (!unlocked) return false;
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    startRainAmbience();
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startRainAmbience() {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(2);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.018;
    source.connect(filter).connect(rainGain).connect(ctx.destination);
    source.start();
  }

  function whistleBlast(duration = 0.22, when = 0) {
    if (!ensureContext()) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 2350;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.06, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function kickThump(power = 0.5) {
    if (!ensureContext()) return;
    const start = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, start);
    osc.frequency.exponentialRampToValueAtTime(55, start + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12 + power * 0.16, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.2);
  }

  function tackleScuff() {
    if (!ensureContext()) return;
    const start = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(0.18);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(start);
  }

  function goalRoar() {
    if (!ensureContext()) return;
    const start = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(1.6);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(500, start);
    filter.frequency.linearRampToValueAtTime(1100, start + 0.35);
    filter.frequency.linearRampToValueAtTime(650, start + 1.5);
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.6);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(start);
    whistleBlast(0.18, 0.05);
  }

  return {
    unlock: () => { unlocked = true; return ensureContext(); },
    kickoffWhistle: () => whistleBlast(0.25),
    halftimeWhistle: () => { whistleBlast(0.2); whistleBlast(0.3, 0.28); },
    fulltimeWhistle: () => { whistleBlast(0.2); whistleBlast(0.2, 0.28); whistleBlast(0.55, 0.56); },
    passKick: () => kickThump(0.3),
    shotKick: (power) => kickThump(0.5 + power * 0.5),
    tackle: tackleScuff,
    goal: goalRoar,
  };
}
