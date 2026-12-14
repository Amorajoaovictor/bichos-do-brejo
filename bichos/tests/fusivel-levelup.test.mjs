import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FUSIVEL_BASE_STATS,
  FUSIVEL_ROULETTE_OPTIONS,
  createDefaultFusivelProgression,
  awardFusivelXp,
  getFusivelEffectiveStats,
  applyProgressionToRatHero,
  victoryXpForEncounter,
} from '../dist/fusivel-levelup.js';
import { Combat } from '../dist/combat.js';

function makeTiles() {
  const tiles = [];
  for (let col = 0; col < 6; col += 1) {
    for (let row = 0; row < 6; row += 1) {
      tiles.push({ col, row, x: col, z: row, blocked: false });
    }
  }
  return tiles;
}

test('Fusível starts at level 1 with base stats and levels up on victory XP', () => {
  const prog = createDefaultFusivelProgression();
  assert.equal(prog.level, 1);
  assert.equal(prog.xp, 0);
  assert.equal(prog.xpToNext, 100);

  // Pick deterministic roulette indices: 0 (maxHp +2), 1 (damage +1), 4 (critChance +10%)
  const picks = [0 / 8, 1 / 8, 4 / 8];
  let idx = 0;
  const result = awardFusivelXp(prog, victoryXpForEncounter(0), {
    random: () => picks[idx++],
  });

  assert.equal(result.leveledUp, true);
  assert.equal(result.previousLevel, 1);
  assert.equal(result.newLevel, 2);
  assert.equal(result.rolledSlots.length, 3);
  assert.equal(result.rolledSlots[0].id, 'maxHp');
  assert.equal(result.rolledSlots[1].id, 'damage');
  assert.equal(result.rolledSlots[2].id, 'critChance');

  const stats = getFusivelEffectiveStats(result.progression);
  assert.equal(stats.maxHp, FUSIVEL_BASE_STATS.maxHp + 2);
  assert.equal(stats.damage, FUSIVEL_BASE_STATS.damage + 1);
  assert.equal(stats.critChance, 0.1);
  assert.equal(result.statChanges.length, 3);
});

test('Duplicate roulette slots in the same level up stack cleanly', () => {
  const prog = createDefaultFusivelProgression();
  const result = awardFusivelXp(prog, 100, {
    random: () => 1 / FUSIVEL_ROULETTE_OPTIONS.length, // always 'damage' (+1)
  });

  assert.equal(result.newLevel, 2);
  assert.equal(result.statChanges.length, 1);
  assert.equal(result.statChanges[0].stat, 'damage');
  assert.equal(result.statChanges[0].deltaText, '+3');
  assert.equal(result.statChanges[0].before, String(FUSIVEL_BASE_STATS.damage));
  assert.equal(result.statChanges[0].after, String(FUSIVEL_BASE_STATS.damage + 3));
});

test('applyProgressionToRatHero applies bonuses only to Fusível and boosts Combat', () => {
  const prog = createDefaultFusivelProgression();
  // 0: maxHp (+2), 1: damage (+1), 6: move (+1)
  const picks = [0 / 8, 1 / 8, 6 / 8];
  let idx = 0;
  const { progression } = awardFusivelXp(prog, 100, { random: () => picks[idx++] });

  const rabbit = applyProgressionToRatHero({ id: 'rabbit', maxHp: 18, cell: { col: 0, row: 0 } }, progression);
  assert.equal(rabbit.maxHp, 18);
  assert.equal(rabbit.damageBonus, undefined);

  const rat = applyProgressionToRatHero({ id: 'rat', maxHp: 14, cell: { col: 1, row: 1 } }, progression);
  assert.equal(rat.maxHp, 16);
  assert.equal(rat.damage, FUSIVEL_BASE_STATS.damage + 1);
  assert.equal(rat.damageBonus, 1);
  assert.equal(rat.move, FUSIVEL_BASE_STATS.move + 1);

  const tiles = makeTiles();
  const combat = new Combat({
    tiles,
    heroes: [
      { id: 'rabbit', name: 'Farrapo', maxHp: 18, cell: tiles[0] },
      rat,
      { id: 'raccoon', name: 'Graxinin', maxHp: 20, cell: tiles[2] },
    ],
    enemies: [{ id: 'sq1', name: 'Esquilo', maxHp: 30, initiative: 1, cell: tiles[8] }],
    unlockedRatSkills: ['dente'],
  });

  const fusivel = combat.heroes[1];
  assert.equal(fusivel.maxHp, 16);
  assert.equal(combat.damage(fusivel), FUSIVEL_BASE_STATS.damage + 1);
  assert.equal(combat.moveLimit(fusivel), FUSIVEL_BASE_STATS.move + 1);
});
