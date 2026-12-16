// SECOND LOOK — per-scene ambient soundscapes.
//
// audio.js owns the UI voice: clicks, found-chimes, the combo ladder.
// This module owns the ROOM each scene happens in — harbour water
// against pilings, wind chimes over snow, desert wind through dry
// grass, a Kyoto alley's distant temple bell, muffled underwater
// pressure, a calliope warming up three streets away. Everything is
// synthesised with WebAudio: filtered noise beds, slow LFO swells and
// sparse scheduled notes. No samples, no network, nothing to license.
//
// Safety contract: constructing or starting a soundscape without a
// user gesture, without an AudioContext (Node tests, ancient
// browsers), or while muted must never throw. Every entry point is
// guarded; failure degrades to silence, which is the correct failure
// mode for ambience.

// ---------------------------------------------------------------------
// Configuration table. Each scene: a noise bed (filter type, centre
// frequency, swell rate/depth), sparse note events (scale, waveform,
// interval range), and a master level kept deliberately low — ambience
// you notice is ambience that is too loud.
// ---------------------------------------------------------------------

export const SOUNDSCAPES = {
  harbor: {
    name: 'water against pilings',
    bed: { type: 'lowpass', freq: 420, q: 0.6, swellHz: 0.09, swellDepth: 0.55, gain: 0.16 },
    notes: { scale: [220.0, 261.63, 329.63, 392.0], wave: 'sine', everySec: [4.5, 9], gain: 0.035, decay: 2.8 },
    bell: null,
  },
  alpine: {
    name: 'wind chimes over snow',
    bed: { type: 'bandpass', freq: 900, q: 0.4, swellHz: 0.05, swellDepth: 0.4, gain: 0.05 },
    notes: { scale: [1046.5, 1174.7, 1318.5, 1568.0, 1760.0], wave: 'sine', everySec: [2.2, 5.5], gain: 0.028, decay: 3.6 },
    bell: null,
  },
  desert: {
    name: 'wind through dry grass',
    bed: { type: 'bandpass', freq: 620, q: 0.8, swellHz: 0.07, swellDepth: 0.7, gain: 0.10 },
    notes: { scale: [196.0, 220.0, 261.63, 293.66], wave: 'triangle', everySec: [6, 12], gain: 0.022, decay: 3.2 },
    bell: null,
  },
  kyoto: {
    name: 'alley rain and a far bell',
    bed: { type: 'lowpass', freq: 1400, q: 0.3, swellHz: 0.13, swellDepth: 0.25, gain: 0.045 },
    notes: { scale: [523.25, 587.33, 659.25, 783.99], wave: 'sine', everySec: [5, 10], gain: 0.026, decay: 3.0 },
    bell: { freq: 174.61, everySec: [14, 22], gain: 0.05, decay: 7 },
  },
  temple: {
    name: 'muffled pressure and bubbles',
    bed: { type: 'lowpass', freq: 180, q: 1.1, swellHz: 0.06, swellDepth: 0.5, gain: 0.20 },
    notes: { scale: [130.81, 164.81, 196.0, 246.94], wave: 'sine', everySec: [3.5, 8], gain: 0.04, decay: 4.2 },
    bell: null,
  },
  carnival: {
    name: 'calliope three streets away',
    bed: { type: 'lowpass', freq: 800, q: 0.4, swellHz: 0.11, swellDepth: 0.3, gain: 0.035 },
    notes: { scale: [392.0, 440.0, 523.25, 587.33, 659.25, 783.99], wave: 'triangle', everySec: [0.9, 2.0], gain: 0.020, decay: 1.1 },
    bell: null,
  },
};

export const SOUNDSCAPE_IDS = Object.keys(SOUNDSCAPES);

export function soundscapeFor(levelId) {
  return SOUNDSCAPES[levelId] ?? SOUNDSCAPES.harbor;
}

export function validateSoundscapes() {
  const problems = [];
  for (const [id, cfg] of Object.entries(SOUNDSCAPES)) {
    if (!cfg.name) problems.push(`${id}: missing name`);
    if (!(cfg.bed.freq >= 40 && cfg.bed.freq <= 8000)) problems.push(`${id}: bed freq out of range`);
    if (!(cfg.bed.gain > 0 && cfg.bed.gain <= 0.3)) problems.push(`${id}: bed gain too hot`);
    if (!(cfg.bed.swellHz > 0 && cfg.bed.swellHz < 2)) problems.push(`${id}: swell too fast`);
    if (!cfg.notes.scale.length) problems.push(`${id}: empty note scale`);
    for (const f of cfg.notes.scale) {
      if (!(f >= 50 && f <= 4000)) problems.push(`${id}: note ${f}Hz out of range`);
    }
    const [lo, hi] = cfg.notes.everySec;
    if (!(lo > 0 && hi > lo)) problems.push(`${id}: note interval inverted`);
    if (cfg.bell && !(cfg.bell.freq >= 50 && cfg.bell.freq <= 1000)) {
      problems.push(`${id}: bell freq out of range`);
    }
  }
  return problems;
}

// Deterministic pseudo-random for scheduling decisions that tests can
// pin; the live scheduler seeds it from the clock so evenings differ.
export function makeScheduler(seed = 1) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function nextInterval(range, rand) {
  const [lo, hi] = range;
  return lo + rand() * (hi - lo);
}

export function pickNote(scale, rand) {
  return scale[Math.floor(rand() * scale.length) % scale.length];
}

// ---------------------------------------------------------------------
// The live engine. One instance, reused across scenes: start(levelId)
// crossfades the bed and reschedules the sparse notes; stop() fades
// to silence and tears the graph down. All WebAudio access is inside
// try/catch — a blocked or missing context simply stays silent.
// ---------------------------------------------------------------------

function audioContextCtor() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

export function createSoundscapeEngine() {
  let ctx = null;
  let master = null;
  let bedNodes = null;
  let noteTimer = null;
  let bellTimer = null;
  let currentId = null;
  let muted = false;
  const rand = makeScheduler(Date.now() % 100000);

  function ensureContext() {
    if (ctx) return ctx;
    const Ctor = audioContextCtor();
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      master = null;
    }
    return ctx;
  }

  function noiseBuffer() {
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Pinkish noise: white noise through a one-pole lowpass reads
      // as water/wind instead of television static.
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  function startBed(cfg) {
    stopBed(0.4);
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer();
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = cfg.bed.type;
    filter.frequency.value = cfg.bed.freq;
    filter.Q.value = cfg.bed.q;
    const bedGain = ctx.createGain();
    bedGain.gain.value = 0;
    bedGain.gain.linearRampToValueAtTime(cfg.bed.gain, ctx.currentTime + 1.6);
    // Slow swell: an LFO breathing on the bed gain, depth as a
    // fraction of the base level so it never pumps to silence.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = cfg.bed.swellHz;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = cfg.bed.gain * cfg.bed.swellDepth;
    lfo.connect(lfoDepth);
    lfoDepth.connect(bedGain.gain);
    source.connect(filter);
    filter.connect(bedGain);
    bedGain.connect(master);
    source.start();
    lfo.start();
    bedNodes = { source, filter, bedGain, lfo, lfoDepth };
  }

  function stopBed(fadeSec = 0.8) {
    if (!bedNodes || !ctx) {
      bedNodes = null;
      return;
    }
    const nodes = bedNodes;
    bedNodes = null;
    try {
      const now = ctx.currentTime;
      nodes.bedGain.gain.cancelScheduledValues(now);
      nodes.bedGain.gain.setValueAtTime(nodes.bedGain.gain.value, now);
      nodes.bedGain.gain.linearRampToValueAtTime(0, now + fadeSec);
      window.setTimeout(() => {
        try {
          nodes.source.stop();
          nodes.lfo.stop();
          nodes.source.disconnect();
          nodes.lfo.disconnect();
        } catch { /* already gone */ }
      }, fadeSec * 1000 + 120);
    } catch { /* graph already torn down */ }
  }

  function pluck(freq, wave, gain, decay) {
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.value = freq;
      const env = ctx.createGain();
      const now = ctx.currentTime;
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(gain, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      // A whisper of the octave above sells "chime" over "beep".
      const shimmer = ctx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.value = freq * 2.01;
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = gain * 0.28;
      shimmer.connect(shimmerGain);
      shimmerGain.connect(master);
      osc.connect(env);
      env.connect(master);
      osc.start(now);
      shimmer.start(now);
      osc.stop(now + decay + 0.1);
      shimmer.stop(now + decay * 0.6);
    } catch { /* a dropped note is inaudible */ }
  }

  function scheduleNotes(cfg) {
    window.clearTimeout(noteTimer);
    const tick = () => {
      pluck(pickNote(cfg.notes.scale, rand), cfg.notes.wave,
        cfg.notes.gain, cfg.notes.decay);
      noteTimer = window.setTimeout(tick,
        nextInterval(cfg.notes.everySec, rand) * 1000);
    };
    noteTimer = window.setTimeout(tick,
      nextInterval(cfg.notes.everySec, rand) * 1000);
  }

  function scheduleBell(cfg) {
    window.clearTimeout(bellTimer);
    if (!cfg.bell) return;
    const ring = () => {
      pluck(cfg.bell.freq, 'sine', cfg.bell.gain, cfg.bell.decay);
      pluck(cfg.bell.freq * 2.76, 'sine', cfg.bell.gain * 0.4, cfg.bell.decay * 0.5);
      bellTimer = window.setTimeout(ring,
        nextInterval(cfg.bell.everySec, rand) * 1000);
    };
    bellTimer = window.setTimeout(ring,
      nextInterval(cfg.bell.everySec, rand) * 1000);
  }

  return {
    start(levelId) {
      try {
        if (!ensureContext()) return false;
        if (ctx.state === 'suspended') {
          // Browsers gate audio behind a gesture; resume() returns a
          // promise that may reject — swallow it, stay silent.
          const p = ctx.resume();
          if (p && p.catch) p.catch(() => {});
        }
        const cfg = soundscapeFor(levelId);
        currentId = levelId;
        startBed(cfg);
        scheduleNotes(cfg);
        scheduleBell(cfg);
        return true;
      } catch {
        return false;
      }
    },
    stop() {
      try {
        currentId = null;
        if (typeof window !== 'undefined') {
          window.clearTimeout(noteTimer);
          window.clearTimeout(bellTimer);
        }
        stopBed(0.7);
      } catch { /* silence is a fine outcome */ }
    },
    setMuted(m) {
      muted = Boolean(m);
      try {
        if (master && ctx) {
          master.gain.linearRampToValueAtTime(
            muted ? 0 : 1, ctx.currentTime + 0.25);
        }
      } catch { /* ignore */ }
    },
    current() {
      return currentId;
    },
    isMuted() {
      return muted;
    },
  };
}

// Shared singleton the game uses; tests build their own instances.
export const soundscape = createSoundscapeEngine();
