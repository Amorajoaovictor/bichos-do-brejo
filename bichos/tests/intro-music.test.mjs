import test from 'node:test';
import assert from 'node:assert/strict';
import { INTRO_SCORE, INTRO_MUSIC_SECTIONS, scoreBetween, noteHz } from '../dist/intro-music.js';
import { INTRO_DURATION } from '../dist/intro-frames.js';

test('notas viram frequências corretas', () => {
  assert.equal(Math.round(noteHz('A4')), 440);
  assert.equal(Math.round(noteHz('A2')), 110);
  assert.equal(Math.round(noteHz('C4')), 262);
});

test('a trilha cabe na abertura e termina no título', () => {
  for (const ev of INTRO_SCORE) {
    assert.ok(ev.t >= 0 && ev.t < INTRO_DURATION, `nota fora da abertura em ${ev.t}`);
    assert.ok(Number.isFinite(ev.f) && ev.f > 20);
  }
  assert.ok(INTRO_SCORE.at(-1).t >= INTRO_MUSIC_SECTIONS.final);
});

test('a música evolui: começo só piano e calmo, final com percussão e mais forte', () => {
  const sad = INTRO_SCORE.filter(e => e.t < INTRO_MUSIC_SECTIONS.tensao);
  const action = INTRO_SCORE.filter(e => e.t >= INTRO_MUSIC_SECTIONS.acao);
  assert.ok(sad.every(e => e.inst === 'piano'));
  assert.ok(action.some(e => e.inst === 'kick'));
  const avg = list => { const p = list.filter(e => e.inst === 'piano'); return p.reduce((s, e) => s + e.g, 0) / p.length; };
  const density = (list, span) => list.length / span;
  assert.ok(density(action, INTRO_DURATION - INTRO_MUSIC_SECTIONS.acao) > density(sad, 15) * 3);
  assert.ok(avg(action) > avg(sad));
});

test('virada: silêncio antes do "Sobreviveram ao brejo."', () => {
  const gap = INTRO_SCORE.filter(e => e.t > INTRO_MUSIC_SECTIONS.virada && e.t < INTRO_MUSIC_SECTIONS.acao);
  assert.equal(gap.length, 0);
});

test('pausa e pulo não despejam notas', () => {
  assert.deepEqual(scoreBetween(5, 5), []);
  assert.deepEqual(scoreBetween(0, INTRO_DURATION), []);
  assert.ok(scoreBetween(-0.01, 0.01).length > 0);
});

test('só piano e percussão leve: nada de cordas', () => {
  const insts = new Set(INTRO_SCORE.map(e => e.inst));
  assert.deepEqual([...insts].sort(), ['kick', 'piano', 'timp']);
});
