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

// ---------- Pisão da abertura ----------
// Camadas feitas de ruído filtrado (soam como madeira e corpo, não como bumbo eletrônico),
// passando por uma sala curta gerada em código.

let stompRoom = null;
let longNoise = null;

function getLongNoise(ctx) {
  if (longNoise && longNoise.sampleRate === ctx.sampleRate) return longNoise;
  const length = Math.floor(ctx.sampleRate * 2.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // ruído "marrom": mais grave e encorpado que o branco
  let last = 0;
  for (let i = 0; i < length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  longNoise = buffer;
  return buffer;
}

function getStompRoom(ctx) {
  if (stompRoom && stompRoom.context === ctx) return stompRoom;
  const make = (seconds, decay) => {
    const length = Math.floor(ctx.sampleRate * seconds);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
    return ir;
  };
  const build = (seconds, decay, wet) => {
    const conv = ctx.createConvolver();
    conv.buffer = make(seconds, decay);
    const gain = ctx.createGain();
    gain.gain.value = wet;
    conv.connect(gain);
    gain.connect(sfxCompressor);
    return conv;
  };
  stompRoom = { context: ctx, room: build(0.7, 3.2, 0.35), hall: build(2.2, 2.4, 0.45) };
  return stompRoom;
}

// Ruído filtrado com envelope; o filtro pode descer de `freq` até `endFreq` (dá o "peso" do baque).
function stompNoise(ctx, out, { start = 0, dur = 0.2, gain = 0.3, type = 'lowpass', freq = 400, endFreq = null, q = 0.8, brown = false, attack = 0.003 }) {
  const now = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = brown ? getLongNoise(ctx) : getNoiseBuffer(ctx);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, now);
  if (endFreq) filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
  filter.Q.setValueAtTime(q, now);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gain, now + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter);
  filter.connect(env);
  for (const node of out) env.connect(node);
  src.start(now, Math.random() * 1.5);
  src.stop(now + dur + 0.05);
}

// Tom curto com corpo (sem a varredura longa de bumbo).
function stompTone(ctx, out, { start = 0, freq = 120, endFreq = null, dur = 0.2, gain = 0.3, type = 'sine' }) {
  const now = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur * 0.6);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gain, now + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(env);
  for (const node of out) env.connect(node);
  osc.start(now);
  osc.stop(now + dur + 0.05);
}

// Rangido de tábua: dente-de-serra lento num filtro estreito.
function stompCreak(ctx, out, { start = 0, dur = 0.5, gain = 0.05, freq = 340 }) {
  const now = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(38, now);
  osc.frequency.linearRampToValueAtTime(22, now + dur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, now);
  filter.frequency.linearRampToValueAtTime(freq * 1.35, now + dur);
  filter.Q.setValueAtTime(9, now);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gain, now + dur * 0.25);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(filter);
  filter.connect(env);
  for (const node of out) env.connect(node);
  osc.start(now);
  osc.stop(now + dur + 0.05);
}

export const STOMP_VARIANTS = {
  madeira: 'Bota pesada no assoalho de madeira, com sala',
  trovao: 'Estrondo de cinema: baque enorme com eco longo',
  quadrinho: 'Seco e curto, estilo desenho animado',
  rangido: 'Madeira com tábua rangendo e coisas tremendo',
};
const STOMP_STORAGE_KEY = 'brejo.stomp.v1';
export let stompVariant = (() => {
  try { const v = localStorage.getItem(STOMP_STORAGE_KEY); if (v && STOMP_VARIANTS[v]) return v; } catch {}
  return 'madeira';
})();
// Escolhida na página /art/abertura/pisao-teste.html e lembrada neste navegador.
export function setStompVariant(name) {
  if (STOMP_VARIANTS[name]) {
    stompVariant = name;
    try { localStorage.setItem(STOMP_STORAGE_KEY, name); } catch {}
  }
  return stompVariant;
}

/**
 * Pisão de bota no chão, tocado no quadro exato do impacto na abertura.
 * @param {keyof STOMP_VARIANTS} [variant]
 */
export function playStompSfx(variant = stompVariant) {
  if (!soundEnabled) return false;
  const ctx = ensureContext();
  if (!ctx) return false;
  try {
    const { room, hall } = getStompRoom(ctx);
    const dry = [sfxCompressor];
    const wet = [sfxCompressor, room];
    if (variant === 'trovao') {
      const big = [sfxCompressor, hall];
      stompNoise(ctx, big, { dur: 0.05, gain: 0.7, type: 'bandpass', freq: 2200, q: 0.9 });
      stompNoise(ctx, big, { dur: 0.5, gain: 1.2, type: 'lowpass', freq: 900, endFreq: 90, q: 1.2 });
      stompNoise(ctx, big, { dur: 1.8, gain: 1.4, type: 'lowpass', freq: 160, endFreq: 50, brown: true, attack: 0.01 });
      stompTone(ctx, big, { freq: 72, endFreq: 46, dur: 0.9, gain: 0.8 });
      stompNoise(ctx, big, { start: 0.08, dur: 1.2, gain: 0.12, type: 'bandpass', freq: 600, q: 4 });
    } else if (variant === 'quadrinho') {
      stompNoise(ctx, dry, { dur: 0.04, gain: 0.9, type: 'highpass', freq: 1500, q: 0.7 });
      stompTone(ctx, dry, { freq: 180, endFreq: 70, dur: 0.16, gain: 0.9, type: 'triangle' });
      stompNoise(ctx, dry, { dur: 0.18, gain: 1, type: 'lowpass', freq: 700, endFreq: 120, q: 1.5 });
    } else {
      // madeira (e base do rangido): estalo da sola, "toc" oco das tábuas, corpo grave, sala
      stompNoise(ctx, wet, { dur: 0.035, gain: 0.8, type: 'bandpass', freq: 2600, q: 1.2 });
      stompNoise(ctx, wet, { dur: 0.22, gain: 0.9, type: 'bandpass', freq: 240, endFreq: 150, q: 5 });
      stompNoise(ctx, wet, { dur: 0.35, gain: 1.1, type: 'lowpass', freq: 600, endFreq: 80, q: 1.4 });
      stompTone(ctx, wet, { freq: 110, endFreq: 62, dur: 0.3, gain: 0.55 });
      stompNoise(ctx, wet, { start: 0.01, dur: 0.6, gain: 0.5, type: 'lowpass', freq: 140, brown: true, attack: 0.008 });
      if (variant === 'rangido') {
        stompCreak(ctx, wet, { start: 0.05, dur: 0.55, gain: 0.07, freq: 320 });
        // pratos e garrafas tremendo na prateleira
        for (let i = 0; i < 6; i++) {
          stompNoise(ctx, wet, { start: 0.06 + i * 0.045 + Math.random() * 0.02, dur: 0.05, gain: 0.05 * (1 - i / 7), type: 'bandpass', freq: 3200 + Math.random() * 1800, q: 8 });
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

// ---------- Trilha da abertura (piano e percussão leve) ----------
let musicBus = null;

function getMusicBus(ctx) {
  if (musicBus && musicBus.context === ctx) return musicBus;
  const gain = ctx.createGain();
  gain.gain.value = 0.8;
  gain.connect(sfxCompressor);
  // um pouco de sala para o piano não soar seco
  gain.connect(getStompRoom(ctx).room);
  musicBus = gain;
  return gain;
}

function musicPiano(ctx, bus, now, f, d, g) {
  const ring = Math.max(0.6, d + 0.5);
  const parts = [
    { type: 'triangle', mul: 1, gain: g, dur: ring },
    { type: 'sine', mul: 1.003, gain: g * 0.5, dur: ring },
    { type: 'sine', mul: 2, gain: g * 0.25, dur: ring * 0.4 },
    { type: 'sine', mul: 3, gain: g * 0.07, dur: ring * 0.2 },
  ];
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(9000, 900 + f * 3 + g * 9000), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), now + ring);
  filter.connect(bus);
  for (const part of parts) {
    const osc = ctx.createOscillator();
    osc.type = part.type;
    osc.frequency.setValueAtTime(f * part.mul, now);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(part.gain, now + 0.006);
    env.gain.exponentialRampToValueAtTime(part.gain * 0.35, now + Math.min(0.25, part.dur * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, now + part.dur);
    osc.connect(env);
    env.connect(filter);
    osc.start(now);
    osc.stop(now + part.dur + 0.05);
  }
}


/** Toca um evento da partitura da abertura (dist/intro-music.js). */
export function playIntroMusicEvent(ev) {
  if (!soundEnabled) return false;
  const ctx = ensureContext();
  if (!ctx) return false;
  try {
    const bus = getMusicBus(ctx);
    const now = ctx.currentTime + 0.02;
    if (ev.inst === 'piano') musicPiano(ctx, bus, now, ev.f, ev.d, ev.g);
    else if (ev.inst === 'kick') {
      stompTone(ctx, [bus], { start: 0.02, freq: 120, endFreq: 48, dur: 0.28, gain: ev.g });
    } else if (ev.inst === 'timp') {
      stompTone(ctx, [bus], { start: 0.02, freq: ev.f * 1.6, endFreq: ev.f, dur: ev.d, gain: ev.g });
      stompNoise(ctx, [bus], { start: 0.02, dur: Math.min(0.3, ev.d), gain: ev.g * 0.5, type: 'lowpass', freq: 260, q: 1 });
    }
    return true;
  } catch {
    return false;
  }
}

/** true quando o navegador já deixa tocar som (houve clique/tecla, ou o site já é confiável). */
export function audioUnlocked() {
  const ctx = ensureContext();
  return Boolean(ctx && ctx.state === 'running');
}
