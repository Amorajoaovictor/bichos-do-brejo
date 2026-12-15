/**
 * mapa-audio.js
 * Módulo de trilha procedural por momento/bioma (Web Audio API pura, zero dependências)
 * para o mapa exploratório de "Bichos do Brejo" (Cuphead + Mewgenics).
 *
 * Escopo atual: foco nos loops musicais/atmosféricos por bioma
 * ('campfire', 'clareira', 'brejo', 'beco', 'casa').
 * Os hooks de SFX permanecem como stubs no-op para manter compatibilidade com mapa-exploratorio.html.
 */

const MASTER_VOLUME = 0.8;
const AMBIENCE_VOLUME = 0.2;
const TRACK_VOLUME = 0.55;

// Faixas reais em ./audio/ (as duas iniciais usam a faixa da floresta; o restante usa synth)
const BIOME_TRACKS = {
  campfire: 'mapa', // se existir audio/mapa.mp3, toca no lugar do piano procedural
  clareira: 'floresta',
  brejo: 'floresta',
  beco: 'beco',
};
const AUDIO_EXTS = ['mp3', 'ogg', 'wav', 'm4a'];

let ctx = null;
let masterGain = null;
let ambienceGain = null;
let noiseBuffer = null;

let muted = false;
let currentBiome = null;
let activeAmbience = null;
let activeTrack = null;
let trackRequestId = 0;

function bindUnlockListeners() {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  const opts = { once: true, passive: true };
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
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      ambienceGain = ctx.createGain();

      masterGain.gain.value = muted ? 0 : MASTER_VOLUME;
      ambienceGain.gain.value = AMBIENCE_VOLUME;

      ambienceGain.connect(masterGain);
      masterGain.connect(ctx.destination);
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(audioCtx) {
  if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(audioCtx.sampleRate * 1.5);
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(audioCtx, dest, {
  type = 'triangle',
  freq = 440,
  endFreq = null,
  startTime = audioCtx.currentTime,
  duration = 0.25,
  attack = 0.015,
  gain = 0.2,
  filterFreq = null,
  filterQ = 1,
}) {
  const osc = audioCtx.createOscillator();
  const env = audioCtx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  }

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gain, startTime + Math.min(attack, duration * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  if (filterFreq) {
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(filterQ, startTime);
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }

  env.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
  return osc;
}

function playNoiseBurst(audioCtx, dest, {
  startTime = audioCtx.currentTime,
  duration = 0.04,
  gain = 0.16,
  filterType = 'bandpass',
  filterFreq = 1600,
  filterQ = 2,
}) {
  const src = audioCtx.createBufferSource();
  src.buffer = getNoiseBuffer(audioCtx);

  const filter = audioCtx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, startTime);
  filter.Q.setValueAtTime(filterQ, startTime);

  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gain, startTime + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);

  src.start(startTime, Math.random() * 0.5, duration + 0.02);
  src.stop(startTime + duration + 0.03);
  return src;
}

// --- SFX do Mapa (estilo retrô brilhante) ---
export function playStickerClick() {}
export function playNodeEnter(_type) {}
export function playBuff() {
  if (muted) return false;
  const audioCtx = ensureContext();
  if (!audioCtx) return false;
  const now = audioCtx.currentTime;
  // Clássico "ba-DING!" estilo moeda do Mario: B5 -> E6 com harmônico brilhante
  playTone(audioCtx, masterGain, {
    type: 'triangle',
    freq: 987.77,
    startTime: now,
    duration: 0.072,
    attack: 0.003,
    gain: 0.16,
  });
  playTone(audioCtx, masterGain, {
    type: 'square',
    freq: 987.77,
    startTime: now,
    duration: 0.065,
    attack: 0.003,
    gain: 0.045,
    filterFreq: 3800,
  });
  playTone(audioCtx, masterGain, {
    type: 'triangle',
    freq: 1318.51,
    startTime: now + 0.068,
    duration: 0.43,
    attack: 0.003,
    gain: 0.18,
  });
  playTone(audioCtx, masterGain, {
    type: 'square',
    freq: 1318.51,
    startTime: now + 0.068,
    duration: 0.26,
    attack: 0.003,
    gain: 0.048,
    filterFreq: 4400,
  });
  playTone(audioCtx, masterGain, {
    type: 'sine',
    freq: 2637.02,
    startTime: now + 0.068,
    duration: 0.29,
    attack: 0.003,
    gain: 0.065,
  });
  return true;
}
export function playNerf() {
  if (muted) return false;
  const audioCtx = ensureContext();
  if (!audioCtx) return false;
  const now = audioCtx.currentTime;
  playTone(audioCtx, masterGain, {
    type: 'triangle',
    freq: 311.13,
    endFreq: 207.65,
    startTime: now,
    duration: 0.18,
    attack: 0.005,
    gain: 0.14,
  });
  return true;
}

/**
 * Para qualquer trilha/ambiência procedural ativa.
 */
export function stopAmbience() {
  trackRequestId++;
  if (activeTrack) {
    try {
      activeTrack.audio.pause();
      activeTrack.audio.currentTime = 0;
    } catch {
      // Ignora erro ao pausar áudio
    }
    activeTrack = null;
  }
  if (!activeAmbience) return;
  const prev = activeAmbience;
  activeAmbience = null;

  if (prev.timerId) {
    clearInterval(prev.timerId);
  }
  prev.nodes.forEach((node) => {
    try {
      if (typeof node.stop === 'function') node.stop();
    } catch {
      // Ignora nós já encerrados
    }
    try {
      node.disconnect();
    } catch {
      // Ignora desconexões redundantes
    }
  });
}

async function resolveTrackUrl(baseName) {
  if (typeof fetch !== 'function') return null;
  for (const ext of AUDIO_EXTS) {
    const url = new URL(`./audio/${baseName}.${ext}`, import.meta.url).href;
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (res.ok) return url;
    } catch {
      // Tenta próxima extensão
    }
  }
  return null;
}

async function startTrackOrSynth(biomeId) {
  const reqId = ++trackRequestId;
  const trackName = BIOME_TRACKS[biomeId];
  if (trackName && typeof Audio !== 'undefined') {
    const url = await resolveTrackUrl(trackName);
    if (reqId !== trackRequestId || muted || currentBiome !== biomeId) return;
    if (url) {
      if (activeTrack && activeTrack.trackName === trackName) {
        activeTrack.biomeId = biomeId;
        return;
      }
      stopAmbience();
      trackRequestId = reqId;
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = TRACK_VOLUME;
      activeTrack = { biomeId, trackName, audio };
      audio.play().catch(() => {});
      return;
    }
  }
  if (reqId === trackRequestId && !muted && currentBiome === biomeId) {
    startBiomeLoop(biomeId);
  }
}

function startBiomeLoop(biomeId) {
  const audioCtx = ensureContext();
  if (!audioCtx || audioCtx.state === 'suspended') return;

  stopAmbience();

  const nodes = [];
  let timerId = null;

  if (biomeId === 'campfire') {
    // Mapa / acampamento: piano triste e lento em Lá menor (provisório até chegar a faixa gravada mapa.mp3).
    // Am – F – C – E, arpejo na mão esquerda e uma frase curta na direita a cada dois compassos.
    const chords = [
      [110.0, 164.81, 220.0, 261.63],  // Am
      [87.31, 130.81, 174.61, 220.0],  // F
      [130.81, 196.0, 261.63, 329.63], // C
      [82.41, 123.47, 164.81, 207.65], // E
    ];
    const melody = [
      [659.25, 587.33, 523.25, null],
      [523.25, 493.88, 440.0, null],
      [392.0, 440.0, 523.25, 493.88],
      [493.88, null, 415.3, null],
    ];
    const piano = (freq, t, gain, dur) => {
      playTone(ctx, ambienceGain, { type: 'triangle', freq, startTime: t, duration: dur, attack: 0.006, gain, filterFreq: 1400 });
      playTone(ctx, ambienceGain, { type: 'sine', freq: freq * 2, startTime: t, duration: dur * 0.45, attack: 0.004, gain: gain * 0.28 });
    };
    const beat = 0.92; // ~65 BPM
    let bar = 0;
    const playBar = () => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + 0.05;
      const idx = bar % chords.length;
      const chord = chords[idx];
      [0, 1, 2, 3, 2, 1].forEach((note, i) => piano(chord[note], t + i * beat * 0.66, i === 0 ? 0.2 : 0.11, 2.6));
      if (bar % 8 >= 4) {
        melody[idx].forEach((note, i) => { if (note) piano(note, t + i * beat, 0.1, 2.2); });
      }
      bar++;
    };
    playBar();
    timerId = setInterval(playBar, beat * 4 * 1000);
  } else if (biomeId === 'clareira') {
    // Clareira das Listras: percussão jungle estilo Donkey Kong Country (congas, bongôs, marimba e pad)
    const padSrc = audioCtx.createBufferSource();
    padSrc.buffer = getNoiseBuffer(audioCtx);
    padSrc.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 460;
    filter.Q.value = 1.6;

    const padGain = audioCtx.createGain();
    padGain.gain.value = 0.1;

    padSrc.connect(filter);
    filter.connect(padGain);
    padGain.connect(ambienceGain);
    padSrc.start();
    nodes.push(padSrc, filter, padGain);

    // Padrão sincopado de 8 passos: conga grave, bongô agudo, chocalho e marimba Dórica
    const congaPattern = [1, 0, 2, 1, 0, 2, 1, 2]; // 1 = conga grave, 2 = bongô agudo
    const marimbaNotes = [293.66, 349.23, 392.0, 440.0, 523.25, 440.0]; // D4, F4, G4, A4, C5, A4
    let step = 0;

    timerId = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const hit = congaPattern[step % congaPattern.length];

      if (hit === 1) {
        // Conga / tambor de tronco grave
        playTone(ctx, ambienceGain, {
          type: 'sine',
          freq: 165,
          endFreq: 98,
          startTime: t,
          duration: 0.14,
          attack: 0.005,
          gain: 0.34,
        });
      } else if (hit === 2) {
        // Bongô / tapa seco agudo
        playTone(ctx, ambienceGain, {
          type: 'triangle',
          freq: 310,
          endFreq: 210,
          startTime: t,
          duration: 0.09,
          attack: 0.004,
          gain: 0.24,
        });
      }

      // Chocalho de semente nos contratempos
      if (step % 2 === 1) {
        playNoiseBurst(ctx, ambienceGain, {
          startTime: t,
          duration: 0.032,
          gain: 0.12,
          filterType: 'highpass',
          filterFreq: 3200,
          filterQ: 1.5,
        });
      }

      // Marimba / kalimba amadeirada
      if (step % 2 === 0) {
        const freq = marimbaNotes[(step / 2) % marimbaNotes.length];
        playTone(ctx, ambienceGain, {
          type: 'sine',
          freq,
          startTime: t,
          duration: 0.22,
          attack: 0.006,
          gain: 0.16,
        });
      }
      step++;
    }, 265);
  } else if (biomeId === 'brejo') {
    // Brejo Fundo: selva úmida e nebulosa (tambores graves espaçados + pad atmosférico + kalimba)
    const pad = audioCtx.createOscillator();
    pad.type = 'triangle';
    pad.frequency.value = 73.42; // D2

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 185;

    const padGain = audioCtx.createGain();
    padGain.gain.value = 0.2;

    pad.connect(filter);
    filter.connect(padGain);
    padGain.connect(ambienceGain);
    pad.start();
    nodes.push(pad, filter, padGain);

    const drumPattern = [1, 0, 0, 2, 1, 0, 2, 0]; // 1 = surdo/log drum grave, 2 = conga abafada
    const kalimbaNotes = [293.66, 329.63, 349.23, 440.0, 392.0];
    let step = 0;

    timerId = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const hit = drumPattern[step % drumPattern.length];

      if (hit === 1) {
        playTone(ctx, ambienceGain, {
          type: 'sine',
          freq: 128,
          endFreq: 72,
          startTime: t,
          duration: 0.22,
          attack: 0.008,
          gain: 0.36,
        });
      } else if (hit === 2) {
        playTone(ctx, ambienceGain, {
          type: 'triangle',
          freq: 225,
          endFreq: 145,
          startTime: t,
          duration: 0.13,
          attack: 0.006,
          gain: 0.22,
          filterFreq: 600,
        });
      }

      if (step % 4 === 2) {
        const freq = kalimbaNotes[Math.floor(step / 4) % kalimbaNotes.length];
        playTone(ctx, ambienceGain, {
          type: 'sine',
          freq,
          endFreq: freq * 0.992,
          startTime: t + 0.06,
          duration: 0.36,
          attack: 0.015,
          gain: 0.15,
        });
      }
      step++;
    }, 325);
  } else if (biomeId === 'beco') {
    // Beco do Barril Furado: blues/jazz noir lento e melancólico (~74 BPM)
    const hum = audioCtx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 55; // A1

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 130;

    const humGain = audioCtx.createGain();
    humGain.gain.value = 0.16;

    hum.connect(filter);
    filter.connect(humGain);
    humGain.connect(ambienceGain);
    hum.start();
    nodes.push(hum, filter, humGain);

    // Progressão blues menor lenta: A2 -> C3 -> D3 -> Eb3 -> D3 -> C3
    const noirBass = [110.0, 130.81, 146.83, 155.56, 146.83, 130.81];
    const noirMelody = [440.0, 392.0, 349.23, 329.63]; // A4, G4, F4, E4
    let step = 0;
    timerId = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const bass = noirBass[step % noirBass.length];

      playTone(ctx, ambienceGain, {
        type: 'triangle',
        freq: bass,
        endFreq: bass * 0.98,
        startTime: t,
        duration: 0.56,
        attack: 0.025,
        gain: 0.22,
        filterFreq: 420,
      });

      if (step % 2 === 1) {
        const mel = noirMelody[Math.floor(step / 2) % noirMelody.length];
        playTone(ctx, ambienceGain, {
          type: 'sine',
          freq: mel,
          endFreq: mel * 0.975,
          startTime: t + 0.18,
          duration: 0.62,
          attack: 0.05,
          gain: 0.11,
        });
      }
      step++;
    }, 810);
  } else if (biomeId === 'casa') {
    // Casa do Dono: relógio de pêndulo sinistro + caixinha de música dissonante
    const boxNotes = [329.63, 349.23, 415.3, 493.88, 440.0, 311.13]; // E4, F4, Ab4, B4, A4, Eb4
    let step = 0;
    timerId = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const tick = step % 2 === 0;

      playNoiseBurst(ctx, ambienceGain, {
        startTime: t,
        duration: 0.025,
        gain: 0.24,
        filterType: 'bandpass',
        filterFreq: tick ? 1950 : 1450,
        filterQ: 4.2,
      });

      if (step % 2 === 0) {
        const freq = boxNotes[Math.floor(step / 2) % boxNotes.length];
        playTone(ctx, ambienceGain, {
          type: 'triangle',
          freq,
          endFreq: freq * 0.988,
          startTime: t + 0.16,
          duration: 0.52,
          attack: 0.025,
          gain: 0.15,
        });
      }
      step++;
    }, 780);
  } else {
    // Fallback genérico seguro
    timerId = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      playTone(ctx, ambienceGain, {
        type: 'sine',
        freq: 220,
        startTime: ctx.currentTime,
        duration: 0.3,
        gain: 0.1,
      });
    }, 1500);
  }

  activeAmbience = { biomeId, nodes, timerId };
}

/**
 * Inicia ou troca o loop musical/atmosférico leve do bioma atual.
 * @param {'campfire'|'clareira'|'brejo'|'beco'|'casa'} biomeId
 */
export function setBiomeAmbience(biomeId) {
  currentBiome = biomeId || null;
  if (!currentBiome) {
    stopAmbience();
    return;
  }
  const trackName = BIOME_TRACKS[currentBiome];
  if (activeTrack && activeTrack.trackName === trackName && trackName) {
    activeTrack.biomeId = currentBiome;
    return;
  }
  if (activeAmbience && activeAmbience.biomeId === currentBiome && !trackName) {
    return;
  }
  if (muted) {
    stopAmbience();
    return;
  }
  startTrackOrSynth(currentBiome);
}

/**
 * Silencia ou reativa o áudio do mapa.
 * @param {boolean} isMuted
 */
export function setMuted(isMuted) {
  muted = Boolean(isMuted);
  if (ctx && masterGain) {
    try {
      masterGain.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, ctx.currentTime, 0.03);
    } catch {
      masterGain.gain.value = muted ? 0 : MASTER_VOLUME;
    }
  }
  if (muted) {
    stopAmbience();
  } else if (currentBiome) {
    startTrackOrSynth(currentBiome);
  }
}
