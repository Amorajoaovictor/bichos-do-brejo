import test from 'node:test';
import assert from 'node:assert/strict';
import { Combat, HERO_STATS } from '../dist/combat.js';
import {
  createRunState, runRandom, pickWeighted, addRunMod, changeRunHp, heroHp, heroMaxHp,
  applyRunToHero, recordBattleResult, setHeroBaseMaxHp, VICTORY_RECOVERY,
  levelUpRandomHero, chooseRunSkill, unlockedSkillsOf,
} from '../dist/run-state.js';

const tiles = [];
for (let col = 0; col < 9; col++) for (let row = 0; row < 7; row++) tiles.push({ col, row, x: col, z: row });
const tile = (col, row) => tiles.find((t) => t.col === col && t.row === row);

function makeCombat(run) {
  const heroes = [
    { id: 'rabbit', name: 'Farrapo', maxHp: 18, cell: tile(0, 3) },
    { id: 'rat', name: 'Fusível', maxHp: 14, cell: tile(0, 4) },
    { id: 'raccoon', name: 'Graxinin', maxHp: 20, cell: tile(0, 5) },
  ].map((hero, index) => applyRunToHero(run, { ...HERO_STATS[index], ...hero }));
  return new Combat({ tiles, heroes, enemies: [{ id: 'z', name: 'Zebra', maxHp: 18, cell: tile(8, 3) }], random: () => 0.5, unlockedRatSkills: ['dente'] });
}

test('same seed gives the same rolls', () => {
  const a = createRunState({ seed: 42 }), b = createRunState({ seed: 42 });
  const rollsA = [1, 2, 3, 4].map(() => runRandom(a));
  const rollsB = [1, 2, 3, 4].map(() => runRandom(b));
  assert.deepEqual(rollsA, rollsB);
  assert.ok(rollsA.every((r) => r >= 0 && r < 1));
  assert.notDeepEqual(rollsA, [1, 2, 3, 4].map(() => runRandom(createRunState({ seed: 43 }))));
});

test('weighted pick respects weights', () => {
  const run = createRunState({ seed: 7 });
  const counts = { good: 0, bad: 0 };
  for (let i = 0; i < 2000; i++) counts[pickWeighted(run, [{ id: 'good', weight: 70 }, { id: 'bad', weight: 30 }]).id]++;
  assert.ok(counts.good > 1250 && counts.good < 1550, `good=${counts.good}`);
});

test('event damage never knocks a hero out and healing caps at max', () => {
  const run = createRunState({ seed: 1 });
  changeRunHp(run, 'all', -100);
  assert.equal(heroHp(run, 'rabbit'), 1);
  changeRunHp(run, 'rabbit', 5);
  assert.equal(heroHp(run, 'rabbit'), 6);
  changeRunHp(run, 'all', 100);
  assert.equal(heroHp(run, 'raccoon'), heroMaxHp(run, 'raccoon'));
});

test('max HP bonus also raises current HP; level-up keeps missing HP', () => {
  const run = createRunState({ seed: 1 });
  changeRunHp(run, 'rat', -4);
  addRunMod(run, 'all', { text: 'Amuleto', stat: 'maxHp', amount: 2 });
  assert.equal(heroMaxHp(run, 'rat'), 16);
  assert.equal(heroHp(run, 'rat'), 12);
  setHeroBaseMaxHp(run, 'rat', 16);
  assert.equal(heroHp(run, 'rat'), 14);
});

test('map modifiers reach combat stats and HP', () => {
  const run = createRunState({ seed: 1 });
  addRunMod(run, 'all', { text: '+2 Dano', stat: 'damage', amount: 2 });
  addRunMod(run, 'all', { text: '-1 Mov', kind: 'nerf', stat: 'move', amount: -1, duration: 'battle' });
  addRunMod(run, 'raccoon', { text: '+1 Alcance', stat: 'range', amount: 1 });
  addRunMod(run, 'rabbit', { text: 'Pelo Arrepiado', stat: 'carapaca', amount: 1 });
  changeRunHp(run, 'rabbit', -5);
  const combat = makeCombat(run);
  const [rabbit, rat, raccoon] = combat.heroes;
  assert.equal(rabbit.hp, 13);
  assert.equal(rabbit.damage, HERO_STATS[0].damage + 2);
  assert.equal(rat.damageBonus, 2);
  assert.equal(raccoon.specialDamage, HERO_STATS[2].specialDamage + 2);
  assert.equal(raccoon.range, HERO_STATS[2].range + 1);
  assert.equal(combat.moveLimit(rabbit), 2);
  assert.equal(rabbit.carapaca, 1);
  combat.heroes[0].hp = 2;
  combat.reset();
  assert.equal(combat.heroes[0].hp, 13, 'restart restores HP the battle started with');
  assert.equal(combat.heroes[0].carapaca, 1);
});

test('victory keeps HP, recovers some, revives fallen and drops one-battle mods', () => {
  const run = createRunState({ seed: 1 });
  addRunMod(run, 'all', { text: '+1 Mov', stat: 'move', amount: 1, duration: 'battle' });
  addRunMod(run, 'all', { text: '+1 Dano', stat: 'damage', amount: 1 });
  const combat = makeCombat(run);
  combat.heroes[0].hp = 4;
  combat.heroes[1].hp = 0;
  recordBattleResult(run, combat.heroes, { victory: true });
  assert.equal(heroHp(run, 'rabbit'), 4 + Math.ceil(18 * VICTORY_RECOVERY));
  assert.equal(heroHp(run, 'rat'), 1 + Math.ceil(14 * VICTORY_RECOVERY));
  assert.equal(heroHp(run, 'raccoon'), 20);
  assert.equal(run.battlesWon, 1);
  assert.deepEqual(run.heroes.rabbit.mods.map((m) => m.text), ['+1 Dano']);
  assert.deepEqual(run.heroes.raccoon.mods.map((m) => m.text), ['Lata', '+1 Dano']);
});

test('heroes start at level 1 with their starting skills', () => {
  const run = createRunState({ seed: 3 });
  assert.deepEqual(run.heroes.rabbit.skills, ['metralhadora']);
  assert.deepEqual(run.heroes.raccoon.skills, ['garrafada']);
  assert.equal(run.heroes.rat.skills.length, 1);
  assert.equal(run.heroes.rabbit.level, 1);
});

test('level-up picks only a standing hero, rolls 3 stats and offers 2 new skills', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const run = createRunState({ seed });
    const result = levelUpRandomHero(run, ['raccoon']);
    assert.equal(result.heroId, 'raccoon');
    assert.equal(run.heroes.raccoon.level, 2);
    assert.equal(result.rolledSlots.length, 3);
    assert.equal(result.skillChoices.length, 2);
    assert.ok(result.skillChoices.every((id) => id !== 'garrafada'));
    assert.notEqual(result.skillChoices[0], result.skillChoices[1]);
  }
  assert.equal(levelUpRandomHero(createRunState({ seed: 1 }), []), null, 'nobody standing, nobody levels');
});

test('level bonuses reach combat and the chosen skill is unlocked', () => {
  const run = createRunState({ seed: 11 });
  const result = levelUpRandomHero(run, ['rabbit']);
  const gained = Object.fromEntries(result.statChanges.map((c) => [c.stat, c]));
  assert.equal(chooseRunSkill(run, 'rabbit', 'bogus'), false);
  assert.equal(chooseRunSkill(run, 'rabbit', result.skillChoices[0]), true);
  assert.deepEqual(unlockedSkillsOf(run).rabbit, ['metralhadora', result.skillChoices[0]]);
  const rabbit = applyRunToHero(run, { ...HERO_STATS[0], id: 'rabbit', name: 'Farrapo', maxHp: 18 });
  if (gained.damage) assert.equal(rabbit.damage, HERO_STATS[0].damage + gained.damage.delta);
  if (gained.maxHp) assert.equal(rabbit.maxHp, 18 + gained.maxHp.delta);
  if (gained.move) assert.equal(rabbit.move, 3 + gained.move.delta);
  assert.equal(rabbit.level, 2);
});
