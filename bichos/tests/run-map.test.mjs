import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRunMap, rollEncounter, pickSpawns, createRng, WORLDS, LAYERS_PER_WORLD } from '../dist/run-map.js';

const reachable = (nodes) => {
  const seen = new Set([0]), queue = [0];
  while (queue.length) for (const next of nodes[queue.shift()].next) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  return seen;
};

test('same seed builds the same map, different seeds differ', () => {
  assert.deepEqual(generateRunMap(123), generateRunMap(123));
  const shapes = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => JSON.stringify(generateRunMap(s).map((n) => [n.type, n.next]))));
  assert.ok(shapes.size >= 6, `only ${shapes.size} distinct maps`);
});

test('every node is reachable and every path reaches the final node', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const nodes = generateRunMap(seed);
    assert.equal(reachable(nodes).size, nodes.length, `seed ${seed}: unreachable node`);
    const final = nodes.find((n) => n.final);
    for (const node of nodes) if (node !== final) assert.ok(node.next.length > 0, `seed ${seed}: dead end at ${node.id}`);
    assert.equal(final.next.length, 0);
  }
});

test('paths between layers never cross', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const nodes = generateRunMap(seed);
    const edges = nodes.flatMap((a) => a.next.map((b) => [a, nodes[b]]));
    for (const [a, b] of edges) for (const [c, d] of edges) {
      if (a.column !== c.column || a === c || b === d) continue;
      assert.ok(!((a.y < c.y && b.y > d.y) || (a.y > c.y && b.y < d.y)), `seed ${seed}: crossing ${a.id}->${b.id} / ${c.id}->${d.id}`);
    }
  }
});

test('each world opens with battles and ends in its boss', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const nodes = generateRunMap(seed);
    for (const world of WORLDS) {
      const inWorld = nodes.filter((n) => n.biome === world.biome);
      const bosses = inWorld.filter((n) => n.type === 'boss');
      assert.equal(bosses.length, 1);
      assert.ok(bosses[0].encounter.boss);
      const firstColumn = Math.min(...inWorld.map((n) => n.column));
      for (const n of inWorld.filter((n) => n.column === firstColumn)) assert.equal(n.type, 'battle');
      assert.ok(inWorld.length >= LAYERS_PER_WORLD * 2 + 1);
    }
    assert.equal(nodes.find((n) => n.biome === 'brejo' && n.type === 'boss').encounter.enemies[0], 'rosnaldo');
  }
});

test('encounters use known enemies, number squirrels and grow with depth', () => {
  const rng = createRng(9);
  const known = /^(squirrel-[123]|zebra-1|mosquito-1|pavio|brutus|gole-seco|rosnaldo)$/;
  let shallow = 0, deep = 0;
  for (let i = 0; i < 300; i++) {
    for (const biome of ['clareira', 'brejo', 'beco']) {
      const enc = rollEncounter(rng, biome, { depth: i % 2 });
      assert.ok(enc.enemies.every((id) => known.test(id)), enc.enemies.join());
      assert.equal(new Set(enc.enemies).size, enc.enemies.length);
      if (i % 2) deep += enc.enemies.length; else shallow += enc.enemies.length;
      assert.equal(enc.arena, biome === 'beco' ? 2 : 0);
    }
  }
  assert.ok(deep > shallow);
  assert.equal(rollEncounter(rng, 'brejo', { boss: true }).arena, 1);
});

test('spawns stay away from heroes, are unique and repeatable', () => {
  const cells = [];
  for (let col = 0; col < 9; col++) for (let row = 0; row < 7; row++) cells.push({ col, row });
  const heroes = [{ col: 5, row: 4 }, { col: 6, row: 4 }, { col: 6, row: 5 }];
  const spawns = pickSpawns(77, cells, 4, heroes);
  assert.deepEqual(spawns, pickSpawns(77, cells, 4, heroes));
  assert.equal(new Set(spawns.map((c) => `${c.col},${c.row}`)).size, 4);
  for (const s of spawns) for (const h of heroes) assert.ok(Math.abs(s.col - h.col) + Math.abs(s.row - h.row) >= 4);
});
