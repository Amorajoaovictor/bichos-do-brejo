const SOUND_STORAGE_KEY = 'brejo.sound.v1';

let sfxCtx = null;
let sfxCompressor = null;
let sfxMaster = null;
let noiseBuffer = null;
let soundEnabled = loadInitialSound();
const soundListeners = new Set();

function loadInitialSound() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved === '0' || saved === 'false') return false;
      if (saved === '1' || saved === 'true') return true;
    }
  } catch {}
  return true;
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function setSoundEnabled(enabled) {
  const next = Boolean(enabled);
  soundEnabled = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SOUND_STORAGE_KEY, next ? '1' : '0');
    }
  } catch {}
  if (sfxMaster && sfxCtx) {
    try {
      sfxMaster.gain.setTargetAtTime(next ? 0.9 : 0, sfxCtx.currentTime, 0.015);
    } catch {
      sfxMaster.gain.value = next ? 0.9 : 0;
    }
  }
  for (const listener of soundListeners) {
    try {
      listener(next);
    } catch {}
  }
  return next;
}

export function onSoundChange(listener) {
  soundListeners.add(listener);
  return () => soundListeners.delete(listener);
}

function bindUnlockListeners() {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    if (sfxCtx && sfxCtx.state === 'suspended') {
      sfxCtx.resume().catch(() => {});
    }
  };
  const opts = { passive: true };
  window.addEventListener('pointerdown', unlock, opts);
  window.addEventListener('keydown', unlock, opts);
  window.addEventListener('touchstart', unlock, opts);
}

bindUnlockListeners();

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!sfxCtx) {
      sfxCtx = new AudioCtx();
      sfxCompressor = sfxCtx.createDynamicsCompressor();
      sfxCompressor.threshold.value = -16;
      sfxCompressor.knee.value = 12;
      sfxCompressor.ratio.value = 4;
      sfxCompressor.attack.value = 0.002;
      sfxCompressor.release.value = 0.12;

      sfxMaster = sfxCtx.createGain();
      sfxMaster.gain.value = soundEnabled ? 0.9 : 0;

      sfxCompressor.connect(sfxMaster);
      sfxMaster.connect(sfxCtx.destination);
    }
    if (sfxCtx.state === 'suspended') {
      sfxCtx.resume().catch(() => {});
    }
    return sfxCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

function playVoice(ctx, {
  type = 'triangle',
  freq = 440,
  endFreq = null,
  start = 0,
  dur = 0.2,
  attack = 0.003,
  gain = 0.12,
  filterFreq = null,
}) {
  const now = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
  }

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gain, now + Math.min(attack, dur * 0.35));
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  if (filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(0.9, now);
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }

  env.connect(sfxCompressor);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function playSparkCrackle(ctx, start = 0, gain = 0.035) {
  const now = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(3800, now);
  filter.Q.setValueAtTime(2.6, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gain, now + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

  src.connect(filter);
  filter.connect(env);
  env.connect(sfxCompressor);
  src.start(now, 0, 0.035);
  src.stop(now + 0.04);
}

/**
 * Toca o clássico efeito brilhante estilo moeda do Mario (B5 -> E6 com harmônico)
 * adaptado para os buffs do jogo.
 * @param {'electrified'|'overcharge'|'map-buff'|'buff'} kind
 */
export function playBuffSfx(kind = 'buff') {
  if (!soundEnabled) return false;
  const ctx = ensureContext();
  if (!ctx) return false;

  try {
    if (kind === 'overcharge') {
      // Bateria carregando -> moeda brilhante (G5 -> B5 -> E6 + E7 shimmer)
      playVoice(ctx, { type: 'triangle', freq: 783.99, start: 0, dur: 0.058, gain: 0.14 });
      playVoice(ctx, { type: 'square', freq: 783.99, start: 0, dur: 0.052, gain: 0.035, filterFreq: 3400 });

      playVoice(ctx, { type: 'triangle', freq: 987.77, start: 0.052, dur: 0.065, gain: 0.15 });
      playVoice(ctx, { type: 'square', freq: 987.77, start: 0.052, dur: 0.058, gain: 0.04, filterFreq: 3800 });

      playVoice(ctx, { type: 'triangle', freq: 1318.51, start: 0.112, dur: 0.44, gain: 0.18 });
      playVoice(ctx, { type: 'square', freq: 1318.51, start: 0.112, dur: 0.25, gain: 0.045, filterFreq: 4400 });
      playVoice(ctx, { type: 'sine', freq: 2637.02, start: 0.112, dur: 0.30, gain: 0.065 });
      playVoice(ctx, { type: 'sine', freq: 3951.07, start: 0.125, dur: 0.14, gain: 0.018 });
      return true;
    }

    const offset = kind === 'electrified' ? 0.022 : 0;
    if (kind === 'electrified') {
      // Breve estalo elétrico antes do "ba-DING!" da moeda
      playSparkCrackle(ctx, 0, 0.036);
      playVoice(ctx, { type: 'triangle', freq: 659.25, endFreq: 987.77, start: 0, dur: 0.026, gain: 0.06 });
    }

    // Nota 1: B5 (987.77 Hz) curta e estalada
    playVoice(ctx, { type: 'triangle', freq: 987.77, start: offset, dur: 0.072, gain: 0.16 });
    playVoice(ctx, { type: 'square', freq: 987.77, start: offset, dur: 0.065, gain: 0.042, filterFreq: 3800 });
    playVoice(ctx, { type: 'sine', freq: 1975.53, start: offset, dur: 0.055, gain: 0.05 });

    // Nota 2: E6 (1318.51 Hz) aberta, brilhante e ressonante
    const dingAt = offset + 0.068;
    playVoice(ctx, { type: 'triangle', freq: 1318.51, start: dingAt, dur: 0.43, gain: 0.18 });
    playVoice(ctx, { type: 'square', freq: 1318.51, start: dingAt, dur: 0.26, gain: 0.045, filterFreq: 4400 });
    playVoice(ctx, { type: 'sine', freq: 2637.02, start: dingAt, dur: 0.29, gain: 0.065 });
    playVoice(ctx, { type: 'sine', freq: 3951.07, start: dingAt + 0.012, dur: 0.13, gain: 0.018 });

    if (kind === 'electrified') {
      // Cintilação final de faísca
      playVoice(ctx, { type: 'sine', freq: 3322.44, start: dingAt + 0.075, dur: 0.12, gain: 0.022 });
    }
    return true;
  } catch {
    return false;
  }
}

export function playLevelUpSfx(kind) {
  if (!soundEnabled) return false;
  const ctx = ensureContext();
  if (!ctx) return false;
  try {
    if (kind === 'tick') {
      playVoice(ctx, { type: 'square', freq: 680, start: 0, dur: 0.035, gain: 0.025, filterFreq: 3000 });
    } else if (kind === 'lock') {
      playVoice(ctx, { type: 'triangle', freq: 587.33, start: 0, dur: 0.08, gain: 0.09 });
      playVoice(ctx, { type: 'triangle', freq: 880, start: 0.05, dur: 0.14, gain: 0.09 });
    } else if (kind === 'fanfare') {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
      const times = [0, 0.08, 0.16, 0.25, 0.36, 0.46];
      const durs = [0.09, 0.09, 0.09, 0.12, 0.1, 0.34];
      notes.forEach((freq, i) => {
        playVoice(ctx, { type: 'square', freq, start: times[i], dur: durs[i], gain: 0.05, filterFreq: 3800 });
        playVoice(ctx, { type: 'triangle', freq, start: times[i], dur: durs[i], gain: 0.07 });
      });
    }
    return true;
  } catch {
    return false;
  }
}
