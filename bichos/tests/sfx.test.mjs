import test from 'node:test';
import assert from 'node:assert/strict';
import { isSoundEnabled, setSoundEnabled, onSoundChange, playBuffSfx, playLevelUpSfx } from '../dist/sfx.js';
import { playBuff, playNerf, setMuted } from '../art/cenario/mapa-audio.js';

function createMockAudioContext() {
  const createdOscillators = [];
  class MockParam {
    constructor(initial = 0) {
      this.value = initial;
      this.events = [];
    }
    setValueAtTime(v, t) { this.events.push(['set', v, t]); this.value = v; }
    linearRampToValueAtTime(v, t) { this.events.push(['lin', v, t]); }
    exponentialRampToValueAtTime(v, t) { this.events.push(['exp', v, t]); }
    setTargetAtTime(v, t) { this.events.push(['target', v, t]); this.value = v; }
  }
  class MockNode {
    connect() { return this; }
    disconnect() {}
  }
  class MockAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 1.0;
      this.sampleRate = 44100;
      this.destination = new MockNode();
    }
    resume() { return Promise.resolve(); }
    createGain() {
      return Object.assign(new MockNode(), { gain: new MockParam(1) });
    }
    createDynamicsCompressor() {
      return Object.assign(new MockNode(), {
        threshold: new MockParam(-16),
        knee: new MockParam(12),
        ratio: new MockParam(4),
        attack: new MockParam(0.002),
        release: new MockParam(0.12),
      });
    }
    createBiquadFilter() {
      return Object.assign(new MockNode(), {
        type: 'lowpass',
        frequency: new MockParam(1000),
        Q: new MockParam(1),
      });
    }
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return { sampleRate, getChannelData: () => data };
    }
    createBufferSource() {
      return Object.assign(new MockNode(), { buffer: null, start() {}, stop() {} });
    }
    createOscillator() {
      const osc = Object.assign(new MockNode(), {
        type: 'sine',
        frequency: new MockParam(440),
        startedAt: null,
        stoppedAt: null,
        start(t) { this.startedAt = t; },
        stop(t) { this.stoppedAt = t; },
      });
      createdOscillators.push(osc);
      return osc;
    }
  }
  return { MockAudioContext, createdOscillators };
}

test('sfx helpers are safe in Node without window and notify sound listeners', () => {
  const seen = [];
  const off = onSoundChange((enabled) => seen.push(enabled));
  assert.equal(setSoundEnabled(false), false);
  assert.equal(isSoundEnabled(), false);
  assert.equal(playBuffSfx('electrified'), false);
  assert.equal(playLevelUpSfx('fanfare'), false);
  assert.equal(setSoundEnabled(true), true);
  assert.equal(isSoundEnabled(), true);
  assert.deepEqual(seen, [false, true]);
  off();
});

test('playBuffSfx synthesizes Mario-coin chime (B5 -> E6) for buffs and respects mute', () => {
  const { MockAudioContext, createdOscillators } = createMockAudioContext();
  const prevWindow = globalThis.window;
  globalThis.window = {
    AudioContext: MockAudioContext,
    addEventListener() {},
  };
  try {
    setSoundEnabled(true);
    assert.equal(playBuffSfx('electrified'), true);
    const freqsAfterElectric = createdOscillators.map((o) => o.frequency.value);
    assert.ok(freqsAfterElectric.some((f) => Math.abs(f - 987.77) < 0.5), 'expected B5 pickup note');
    assert.ok(freqsAfterElectric.some((f) => Math.abs(f - 1318.51) < 0.5), 'expected E6 coin note');

    const countBeforeOvercharge = createdOscillators.length;
    assert.equal(playBuffSfx('overcharge'), true);
    const overchargeFreqs = createdOscillators.slice(countBeforeOvercharge).map((o) => o.frequency.value);
    assert.ok(overchargeFreqs.some((f) => Math.abs(f - 783.99) < 0.5), 'expected G5 lead-in note');
    assert.ok(overchargeFreqs.some((f) => Math.abs(f - 987.77) < 0.5), 'expected B5 note');
    assert.ok(overchargeFreqs.some((f) => Math.abs(f - 1318.51) < 0.5), 'expected E6 coin note');

    const countBeforeMuted = createdOscillators.length;
    setSoundEnabled(false);
    assert.equal(playBuffSfx('map-buff'), false);
    assert.equal(createdOscillators.length, countBeforeMuted);
  } finally {
    setSoundEnabled(true);
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test('mapa-audio playBuff synthesizes coin chime and respects setMuted', () => {
  const { MockAudioContext, createdOscillators } = createMockAudioContext();
  const prevWindow = globalThis.window;
  globalThis.window = {
    AudioContext: MockAudioContext,
    addEventListener() {},
  };
  try {
    setMuted(false);
    assert.equal(playBuff(), true);
    const freqs = createdOscillators.map((o) => o.frequency.value);
    assert.ok(freqs.some((f) => Math.abs(f - 987.77) < 0.5));
    assert.ok(freqs.some((f) => Math.abs(f - 1318.51) < 0.5));
    assert.equal(playNerf(), true);

    setMuted(true);
    assert.equal(playBuff(), false);
  } finally {
    setMuted(false);
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});
