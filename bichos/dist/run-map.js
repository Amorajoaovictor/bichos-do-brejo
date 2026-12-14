// Geração procedural da trilha e dos encontros de uma run.
// Puro (sem DOM): tudo sai da semente da run, então a mesma semente gera o mesmo mapa.

export function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const between = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

function pickWeightedKey(rng, weights) {
  const entries = Object.entries(weights);
  let roll = rng() * entries.reduce((sum, [, w]) => sum + w, 0);
  for (const [key, w] of entries) {
    roll -= w;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1][0];
}

// Ids das figuras já carregadas pela cena. Esquilos são numerados na hora.
const S = 'squirrel', Z = 'zebra-1', M = 'mosquito-1';

// Composições por mundo, da mais leve para a mais pesada.
export const ENCOUNTER_POOLS = {
  clareira: {
    arena: 0,
    battles: [[S, S], [S, Z], [S, S, S], [S, S, Z]],
    boss: { title: 'Bando da Clareira', enemies: [S, S, S, Z] },
  },
  brejo: {
    arena: 0,
    battles: [[S, M], [Z, M], [S, S, M], [S, Z, M]],
    boss: { title: 'Brejo fundo', enemies: ['rosnaldo'], arena: 1, fixedSpawns: true },
  },
  beco: {
    arena: 2,
    battles: [['pavio', 'brutus'], ['gole-seco', 'brutus'], ['pavio', 'gole-seco', M], ['pavio', 'brutus', 'gole-seco']],
    boss: { title: 'Gangue do Barril Furado', enemies: ['pavio', 'brutus', 'gole-seco', M] },
  },
};

export const WORLDS = [
  { biome: 'clareira', name: 'Clareira das Listras', bossLabel: 'Bando', xStart: 270, xEnd: 470 },
  { biome: 'brejo', name: 'Brejo Fundo', bossLabel: 'Rosnaldo', xStart: 535, xEnd: 735 },
  { biome: 'beco', name: 'Beco do Barril Furado', bossLabel: 'Gangue', xStart: 800, xEnd: 1000 },
];

// Camadas de cada mundo antes do chefe.
export const LAYERS_PER_WORLD = 3;
const MIDDLE_WEIGHTS = { battle: 46, event: 30, item: 12, rest: 12 };

function numberSquirrels(enemies) {
  let n = 0;
  return enemies.map((id) => (id === S ? `squirrel-${++n}` : id));
}

// depth: 0..1 dentro do mundo. Batalhas mais fundas puxam composições mais pesadas.
export function rollEncounter(rng, biome, { boss = false, depth = 0 } = {}) {
  const pool = ENCOUNTER_POOLS[biome];
  if (boss) {
    return {
      biome, boss: true, arena: pool.boss.arena ?? pool.arena, title: pool.boss.title,
      enemies: numberSquirrels(pool.boss.enemies), fixedSpawns: !!pool.boss.fixedSpawns,
      spawnSeed: Math.floor(rng() * 0xffffffff), xp: 150,
    };
  }
  const maxIndex = pool.battles.length - 1;
  const center = depth * maxIndex;
  const index = Math.max(0, Math.min(maxIndex, Math.round(center + (rng() * 2 - 1))));
  return {
    biome, boss: false, arena: pool.arena, title: WORLDS.find((w) => w.biome === biome)?.name ?? biome,
    enemies: numberSquirrels(pool.battles[index]), fixedSpawns: false,
    spawnSeed: Math.floor(rng() * 0xffffffff), xp: 100,
  };
}

// Escolhe casas para os inimigos, longe dos heróis e espalhadas entre si.
export function pickSpawns(seed, candidates, count, avoid = []) {
  const rng = createRng(seed);
  const dist = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
  const pool = candidates.filter((c) => avoid.every((a) => dist(a, c) >= 4));
  const usable = pool.length >= count ? pool : candidates;
  const chosen = [];
  for (let i = 0; i < count && chosen.length < usable.length; i++) {
    const free = usable.filter((c) => !chosen.some((o) => o.col === c.col && o.row === c.row));
    const spread = free.filter((c) => chosen.every((o) => dist(o, c) >= 2));
    chosen.push(pick(rng, spread.length ? spread : free));
  }
  return chosen.map((c) => ({ col: c.col, row: c.row }));
}

// Liga duas camadas sem cruzar caminhos; todo nó tem entrada e saída.
function connectLayers(rng, from, to) {
  const n = from.length, m = to.length;
  const lo = (j) => Math.floor((j * m) / n);
  const hi = (j) => Math.max(lo(j), Math.ceil(((j + 1) * m) / n) - 1);
  from.forEach((node, j) => {
    for (let k = lo(j); k <= hi(j); k++) node.next.push(to[k].id);
    const extra = hi(j) + 1;
    if (extra < m && (j === n - 1 || lo(j + 1) >= extra) && rng() < 0.35) node.next.push(to[extra].id);
  });
}

function layerYs(rng, count) {
  if (count === 1) return [370 + between(rng, -30, 30)];
  const top = 265, bottom = 505, step = (bottom - top) / (count - 1);
  return Array.from({ length: count }, (_, i) => Math.round(top + i * step + between(rng, -14, 14)));
}

export function generateRunMap(seed) {
  const rng = createRng(seed);
  const nodes = [];
  const add = (node) => {
    const full = { id: nodes.length, next: [], tilt: between(rng, -4, 4), ...node };
    nodes.push(full);
    return full;
  };
  let column = 0;
  let previous = [add({ column, x: 145, y: 420, biome: 'campfire', type: 'campfire', label: 'Fogueira' })];

  for (const world of WORLDS) {
    const columns = LAYERS_PER_WORLD + 1;
    const xAt = (i) => Math.round(world.xStart + ((world.xEnd - world.xStart) * i) / (columns - 1));
    for (let layer = 0; layer < LAYERS_PER_WORLD; layer++) {
      column += 1;
      const count = between(rng, 2, 3);
      const ys = layerYs(rng, count);
      const current = ys.map((y) => {
        // A primeira camada de cada mundo é sempre luta; a última antes do chefe nunca é.
        let type = layer === 0 ? 'battle' : pickWeightedKey(rng, MIDDLE_WEIGHTS);
        if (layer === LAYERS_PER_WORLD - 1 && type === 'battle') type = pickWeightedKey(rng, { event: 2, rest: 1, item: 1 });
        const node = { column, x: xAt(layer) + between(rng, -10, 10), y, biome: world.biome, type, label: '' };
        if (type === 'battle') {
          node.encounter = rollEncounter(rng, world.biome, { depth: layer / (LAYERS_PER_WORLD - 1) });
          node.label = 'Batalha';
        } else node.label = type === 'event' ? 'Evento ?' : type === 'rest' ? 'Descanso' : 'Achado';
        return add(node);
      });
      connectLayers(rng, previous, current);
      previous = current;
    }
    column += 1;
    const boss = add({ column, x: xAt(columns - 1), y: 380 + between(rng, -40, 40), biome: world.biome, type: 'boss', label: world.bossLabel, encounter: rollEncounter(rng, world.biome, { boss: true }) });
    connectLayers(rng, previous, [boss]);
    previous = [boss];
  }

  column += 1;
  const finalNode = add({ column, x: 1125, y: 375, biome: 'casa', type: 'boss', label: 'Casa do Dono', final: true });
  connectLayers(rng, previous, [finalNode]);
  return nodes;
}
