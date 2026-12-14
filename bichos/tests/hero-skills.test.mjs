import test from 'node:test';
import assert from 'node:assert/strict';
import { Combat } from '../dist/combat.js';
import { HERO_SKILLS, SKILL_BY_ID } from '../dist/hero-skills.js';

const ALL = { rabbit: HERO_SKILLS.rabbit.map((s) => s.id), rat: ['dente'], raccoon: HERO_SKILLS.raccoon.map((s) => s.id) };

function arena({ enemies, random = () => 0.5, unlockedSkills = ALL, props = [], blocked = [] } = {}) {
  const tiles = Array.from({ length: 49 }, (_, i) => ({ col: i % 7, row: Math.floor(i / 7), blocked: blocked.includes(`${i % 7},${Math.floor(i / 7)}`) }));
  const c = new Combat({
    tiles, random, props, unlockedSkills,
    heroes: [
      { id: 'rabbit', name: 'Farrapo', maxHp: 18, cell: { col: 1, row: 3 } },
      { id: 'rat', name: 'Fusível', maxHp: 14, cell: { col: 0, row: 0 } },
      { id: 'raccoon', name: 'Graxinin', maxHp: 24, cell: { col: 0, row: 6 } },
    ],
    enemies: enemies ?? [{ id: 'alvo', name: 'Alvo', maxHp: 30, initiative: 5, damage: 6, range: 1, move: 2, skill: 'Tapa', cell: { col: 2, row: 3 } }],
  });
  return c;
}
const turnOf = (c, id) => { c.cursor = c.order.findIndex((a) => a.id === id); c.resetTurnResources(); return c.current; };

test('farrapo and graxinin start with only their signature skill', () => {
  const c = arena({ unlockedSkills: null });
  assert.deepEqual(c.heroSkills('rabbit').map((s) => s.id), ['metralhadora']);
  assert.deepEqual(c.heroSkills('raccoon').map((s) => s.id), ['garrafada']);
  assert.equal(c.heroSkills('rat').length, 1);
  turnOf(c, 'rabbit');
  assert.match(c.skillGuard('mula'), /não liberada/);
});

test('legacy signature skills keep the old special behaviour', () => {
  const c = arena();
  turnOf(c, 'raccoon');
  const enemy = c.enemies[0];
  c.heroes[2].cell = { col: 2, row: 5 };
  const result = c.useSkill('garrafada', enemy);
  assert.equal(result.ok, true);
  assert.equal(result.hits[0].damage, 12);
  assert.ok(enemy.bleeding);
  turnOf(c, 'rabbit');
  const barrage = c.useSkill('metralhadora', enemy);
  assert.equal(barrage.ok, true);
  assert.equal(barrage.hits.length, 10);
});

test('coice de mula pushes two cells, or slams for extra damage and contusão', () => {
  const free = arena();
  turnOf(free, 'rabbit');
  const r1 = free.useSkill('mula', free.enemies[0]);
  assert.equal(r1.ok, true);
  assert.deepEqual([free.enemies[0].cell.col, free.enemies[0].cell.row], [4, 3]);
  assert.equal(r1.hits[0].slammed, false);
  assert.equal(free.enemies[0].hp, 22);
  assert.equal(free.heroes[0].mana, 6);

  const walled = arena({ blocked: ['4,3'] });
  turnOf(walled, 'rabbit');
  const r2 = walled.useSkill('mula', walled.enemies[0]);
  assert.deepEqual([walled.enemies[0].cell.col, walled.enemies[0].cell.row], [3, 3]);
  assert.equal(r2.hits[0].slammed, true);
  assert.equal(r2.hits[0].wallDamage, 3);
  assert.equal(walled.enemies[0].hp, 30 - 8 - 3);
  assert.equal(walled.enemies[0].contusao.stacks, 1);

  const edge = arena({ enemies: [{ id: 'alvo', name: 'Alvo', maxHp: 30, cell: { col: 6, row: 3 } }] });
  turnOf(edge, 'rabbit');
  edge.heroes[0].cell = { col: 5, row: 3 };
  assert.equal(edge.useSkill('mula', edge.enemies[0]).hits[0].stopReason, 'wall');
});

test('bomba de cocô hits only enemies in the 3x3 and applies contusão', () => {
  const c = arena({ enemies: [
    { id: 'a', name: 'A', maxHp: 20, cell: { col: 4, row: 3 } },
    { id: 'b', name: 'B', maxHp: 20, cell: { col: 5, row: 4 } },
    { id: 'c', name: 'C', maxHp: 20, cell: { col: 6, row: 0 } },
  ] });
  turnOf(c, 'rabbit');
  c.heroes[2].cell = { col: 4, row: 4 };
  const result = c.useSkill('bomba', { col: 4, row: 3 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.hits.map((h) => h.target).sort(), ['a', 'b']);
  assert.equal(c.enemies[0].hp, 15);
  assert.equal(c.enemies[2].hp, 20);
  assert.equal(c.heroes[2].hp, 24, 'no friendly fire');
  assert.equal(c.enemies[1].contusao.stacks, 1);
});

test('orelha em pé kicks the first enemy acting next to farrapo, once, and expires on his turn', () => {
  const c = arena();
  turnOf(c, 'rabbit');
  assert.equal(c.useSkill('orelha').ok, true);
  turnOf(c, 'alvo');
  const plan = c.planVigil();
  assert.equal(plan.source.id, 'rabbit');
  assert.equal(c.planVigil(), null, 'checked once per enemy turn');
  const result = c.resolveVigil(plan);
  assert.equal(result.hits[0].damage, 6);
  assert.equal(c.heroes[0].vigil, null);

  const far = arena({ enemies: [{ id: 'alvo', name: 'Alvo', maxHp: 30, cell: { col: 5, row: 3 } }] });
  turnOf(far, 'rabbit');
  far.useSkill('orelha');
  turnOf(far, 'alvo');
  assert.equal(far.planVigil(), null);
  far.cursor = far.order.findIndex((a) => a.id === 'rabbit') - 1;
  if (far.cursor < 0) far.cursor = far.order.length - 1;
  while (far.order[(far.cursor + 1) % far.order.length].id !== 'rabbit') far.cursor = (far.cursor + 1) % far.order.length;
  far.advance();
  assert.equal(far.current.id, 'rabbit');
  assert.equal(far.heroes[0].vigil, null);
});

test('tampa de lixo shields self or an adjacent ally', () => {
  const c = arena();
  turnOf(c, 'raccoon');
  c.heroes[2].cell = { col: 1, row: 4 };
  assert.equal(c.useSkill('tampa', c.heroes[0]).ok, true);
  assert.equal(c.heroes[0].shield.hp, 6);
  const hit = c.applyDamage(c.heroes[0], 8, { dodgeable: false });
  assert.equal(hit.shieldAbsorbed, 6);
  assert.equal(c.heroes[0].hp, 16);
  assert.match(c.canUseSkill('tampa', c.heroes[1]).reason, /Fora de alcance/);
});

test('fuçar o lixo gives an object only with empty hands; a scavenged bottle bleeds', () => {
  const c = arena({ random: () => 0.99 });
  const raccoon = turnOf(c, 'raccoon');
  assert.match(c.skillGuard('fucar'), /já carrega/);
  raccoon.carried = null;
  const result = c.useSkill('fucar');
  assert.equal(result.ok, true);
  assert.equal(raccoon.carried.kind, 'bottle');
  raccoon.cell = { col: 2, row: 5 };
  const hit = c.attack(false, c.enemies[0]);
  assert.equal(hit.hits[0].bleeding, true);
});

test('lata quicante bounces to up to two nearby enemies', () => {
  const c = arena({ enemies: [
    { id: 'a', name: 'A', maxHp: 20, cell: { col: 3, row: 5 } },
    { id: 'b', name: 'B', maxHp: 20, cell: { col: 4, row: 5 } },
    { id: 'c', name: 'C', maxHp: 20, cell: { col: 3, row: 4 } },
    { id: 'd', name: 'D', maxHp: 20, cell: { col: 6, row: 0 } },
  ] });
  turnOf(c, 'raccoon');
  const result = c.useSkill('quicante', c.enemies[0]);
  assert.deepEqual(result.hits.map((h) => [h.target, h.damage]), [['a', 7], ['b', 4], ['c', 4]]);
  assert.equal(c.enemies[3].hp, 20);
});

test('barricada places a log that blocks paths and can be rolled; restart removes it', () => {
  const c = arena();
  turnOf(c, 'raccoon');
  assert.equal(c.canUseSkill('barricada', { col: 0, row: 3 }).ok, false, 'out of range');
  const result = c.useSkill('barricada', { col: 1, row: 5 });
  assert.equal(result.ok, true);
  const log = c.props.find((p) => p.id === result.placedProp);
  assert.equal(log.kind, 'log');
  assert.ok(c.occupied().has('1,5'));
  assert.equal(c.useSkill('barricada', { col: 1, row: 5 }).ok, false);
  c.reset();
  assert.equal(c.props.some((p) => p.spawned), false);
});

test('every new skill has data the cards need', () => {
  for (const skill of [...HERO_SKILLS.rabbit, ...HERO_SKILLS.raccoon]) {
    for (const key of ['id', 'name', 'icon', 'target', 'manaCost', 'range', 'stats', 'note', 'description']) assert.ok(skill[key] !== undefined, `${skill.id}.${key}`);
    assert.equal(SKILL_BY_ID[skill.id], skill);
  }
});
