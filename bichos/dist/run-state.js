// Estado de uma run: o mapa escreve aqui e a batalha lê daqui.
// Puro (sem DOM) para ser testado em tests/run-state.test.mjs.
import { HERO_STATS } from './combat.js';
import { HERO_SKILLS, SIGNATURE_SKILLS } from './hero-skills.js';
import { FUSIVEL_ROULETTE_OPTIONS } from './fusivel-levelup.js';

export const ROULETTE_OPTIONS = FUSIVEL_ROULETTE_OPTIONS;
const PROGRESSION_STATS = ['maxHp', 'damage', 'maxMana', 'manaRegen', 'critChance', 'dodgeChance', 'move', 'luck'];
const PERCENT_STATS = new Set(['critChance', 'dodgeChance']);

export const RUN_HEROES = [
  { id: 'rabbit', name: 'Farrapo', baseMaxHp: 18 },
  { id: 'rat', name: 'Fusível', baseMaxHp: 14 },
  { id: 'raccoon', name: 'Graxinin', baseMaxHp: 20 },
];

// Fração do HP máximo recuperada ao vencer uma batalha.
export const VICTORY_RECOVERY = 0.25;

// Atributos que um modificador pode alterar.
export const RUN_MOD_STATS = ['maxHp', 'damage', 'move', 'range', 'initiative', 'critChance', 'dodgeChance', 'maxMana', 'carapaca'];

export function randomSeed() {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export function createRunState({ seed = randomSeed(), supplies = 3, heroes = RUN_HEROES } = {}) {
  const run = {
    seed: seed >>> 0,
    rngState: seed >>> 0,
    supplies,
    battlesWon: 0,
    serial: 0,
    heroes: {},
  };
  for (const hero of heroes) {
    run.heroes[hero.id] = {
      id: hero.id, name: hero.name, baseMaxHp: hero.baseMaxHp, missingHp: 0, mods: [],
      level: 1, bonuses: Object.fromEntries(PROGRESSION_STATS.map((stat) => [stat, 0])),
      skills: [...(SIGNATURE_SKILLS[hero.id] ?? [])],
    };
  }
  // Fusível começa com uma gambiarra sorteada; os outros com a especial de sempre.
  if (run.heroes.rat) run.heroes.rat.skills = [runPick(run, HERO_SKILLS.rat).id];
  addRunMod(run, 'raccoon', { text: 'Lata', kind: 'buff' });
  return run;
}

// mulberry32: sorteio reproduzível a partir da semente da run.
export function runRandom(run) {
  run.rngState = (run.rngState + 0x6d2b79f5) >>> 0;
  let t = run.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function runPick(run, list) {
  return list[Math.floor(runRandom(run) * list.length)];
}

export function pickWeighted(run, outcomes) {
  const total = outcomes.reduce((sum, o) => sum + (o.weight ?? 1), 0);
  let roll = runRandom(run) * total;
  for (const outcome of outcomes) {
    roll -= outcome.weight ?? 1;
    if (roll < 0) return outcome;
  }
  return outcomes[outcomes.length - 1];
}

function targetIds(run, target) {
  if (target === 'all') return Object.keys(run.heroes);
  return (Array.isArray(target) ? target : [target]).filter((id) => run.heroes[id]);
}

// duration: 'run' (até o fim da run) ou 'battle' (só no próximo combate).
export function addRunMod(run, target, { text, kind = 'buff', stat = null, amount = 0, duration = 'run' }) {
  for (const id of targetIds(run, target)) {
    run.serial += 1;
    run.heroes[id].mods.push({ id: run.serial, text, kind, stat, amount, duration });
  }
}

export function heroModTotal(run, id, stat) {
  return (run.heroes[id]?.mods ?? []).reduce((sum, mod) => sum + (mod.stat === stat ? mod.amount : 0), 0);
}

export function heroMaxHp(run, id) {
  const hero = run.heroes[id];
  return Math.max(1, hero.baseMaxHp + heroModTotal(run, id, 'maxHp') + (hero.bonuses?.maxHp ?? 0));
}

export function heroHp(run, id) {
  const max = heroMaxHp(run, id);
  return Math.max(1, Math.min(max, max - run.heroes[id].missingHp));
}

// O HP base do Fusível cresce com o level-up; o HP que faltava continua faltando.
export function setHeroBaseMaxHp(run, id, baseMaxHp) {
  if (run.heroes[id]) run.heroes[id].baseMaxHp = baseMaxHp;
}

// Cura (delta > 0) ou dano (delta < 0) fora de combate. Eventos nunca derrubam: mínimo 1 HP.
export function changeRunHp(run, target, delta) {
  for (const id of targetIds(run, target)) {
    const hero = run.heroes[id];
    const max = heroMaxHp(run, id);
    hero.missingHp = Math.max(0, Math.min(max - 1, hero.missingHp - delta));
  }
}

export function changeSupplies(run, delta) {
  run.supplies = Math.max(0, run.supplies + delta);
}

// Recebe o herói já com os atributos base (HERO_STATS + progressão) e devolve
// os atributos com que ele entra no combate.
export function applyRunToHero(run, hero) {
  const state = run?.heroes[hero.id];
  if (!state) return hero;
  setHeroBaseMaxHp(run, hero.id, hero.maxHp);
  // Modificadores de eventos + bônus da roleta de nível.
  const total = (stat) => heroModTotal(run, hero.id, stat) + (state.bonuses?.[stat] ?? 0);
  const damage = total('damage');
  const next = {
    ...hero,
    maxHp: heroMaxHp(run, hero.id),
    startHp: heroHp(run, hero.id),
    damage: hero.damage + damage,
    range: hero.range + total('range'),
    move: Math.max(1, (hero.move ?? 3) + total('move')),
    initiative: hero.initiative + total('initiative'),
    critBonus: Math.max(0, (hero.critBonus ?? 0) + total('critChance')),
    dodgeChance: Math.max(0, (hero.dodgeChance ?? 0) + total('dodgeChance')),
    maxMana: Math.max(0, (hero.maxMana ?? 0) + total('maxMana')),
    manaRegen: Math.max(0, (hero.manaRegen ?? 0) + total('manaRegen')),
    luck: (hero.luck ?? 0) + total('luck'),
    level: state.level ?? 1,
    damageBonus: (hero.damageBonus ?? 0) + damage,
    startCarapaca: total('carapaca'),
  };
  if (hero.specialDamage !== undefined) next.specialDamage = hero.specialDamage + damage;
  return next;
}

export function battleModsActive(run) {
  return Object.values(run.heroes).some((hero) => hero.mods.some((mod) => mod.stat));
}

// Ao fim de um combate vencido: guarda o HP, recupera um pouco, levanta quem caiu
// com 1 HP e descarta os modificadores de um combate só.
export function recordBattleResult(run, heroes, { victory = true } = {}) {
  for (const actor of heroes) {
    const hero = run.heroes[actor.id];
    if (!hero) continue;
    const max = heroMaxHp(run, actor.id);
    let hp = Math.max(1, Math.min(max, actor.hp));
    if (victory) hp = Math.min(max, hp + Math.ceil(max * VICTORY_RECOVERY));
    hero.missingHp = max - hp;
    hero.mods = hero.mods.filter((mod) => mod.duration !== 'battle');
  }
  if (victory) run.battlesWon += 1;
  return run;
}

export function heroSkillIds(run, id) {
  return [...(run.heroes[id]?.skills ?? [])];
}

export function unlockedSkillsOf(run) {
  return Object.fromEntries(Object.keys(run.heroes).map((id) => [id, heroSkillIds(run, id)]));
}

const HERO_INDEX = { rabbit: 0, rat: 1, raccoon: 2 };

// Valor efetivo de um atributo, para a roleta mostrar "antes → depois".
export function heroStatValue(run, id, stat) {
  const base = HERO_STATS[HERO_INDEX[id]] ?? {};
  const bonus = run.heroes[id].bonuses[stat] ?? 0;
  if (stat === 'maxHp') return heroMaxHp(run, id);
  if (stat === 'critChance') return (id === 'rat' ? base.critChance ?? 0 : 0) + bonus;
  if (stat === 'move') return (base.move ?? 3) + bonus;
  return (base[stat] ?? 0) + bonus;
}

function formatStat(stat, value) {
  return PERCENT_STATS.has(stat) ? `${Math.round(value * 100)}%` : `${Math.round(value)}`;
}

// A cada vitória, um herói sorteado entre os que terminaram de pé sobe 1 nível:
// gira 3 casas da roleta de atributos e recebe 2 skills sorteadas para escolher uma.
export function levelUpRandomHero(run, standingIds, { slots = 3, choices = 2 } = {}) {
  const eligible = standingIds.filter((id) => run.heroes[id]);
  if (!eligible.length) return null;
  const heroId = runPick(run, eligible);
  const hero = run.heroes[heroId];
  const previousLevel = hero.level;
  const before = Object.fromEntries(PROGRESSION_STATS.map((stat) => [stat, heroStatValue(run, heroId, stat)]));
  const rolledSlots = [];
  for (let i = 0; i < slots; i++) {
    const slot = { ...runPick(run, ROULETTE_OPTIONS) };
    rolledSlots.push(slot);
    hero.bonuses[slot.stat] = PERCENT_STATS.has(slot.stat)
      ? Math.round((hero.bonuses[slot.stat] + slot.amount) * 100) / 100
      : hero.bonuses[slot.stat] + slot.amount;
  }
  hero.level += 1;
  const grouped = new Map();
  for (const slot of rolledSlots) {
    const entry = grouped.get(slot.stat) ?? { stat: slot.stat, label: slot.label, icon: slot.icon, color: slot.color, isPercent: slot.isPercent, delta: 0 };
    entry.delta = PERCENT_STATS.has(slot.stat) ? Math.round((entry.delta + slot.amount) * 100) / 100 : entry.delta + slot.amount;
    grouped.set(slot.stat, entry);
  }
  const statChanges = [...grouped.values()].map((entry) => ({
    ...entry,
    before: formatStat(entry.stat, before[entry.stat]),
    after: formatStat(entry.stat, heroStatValue(run, heroId, entry.stat)),
    deltaText: `+${formatStat(entry.stat, entry.delta)}`,
  }));
  const locked = (HERO_SKILLS[heroId] ?? []).filter((skill) => !hero.skills.includes(skill.id));
  const skillChoices = [];
  while (skillChoices.length < choices && skillChoices.length < locked.length) {
    const skill = runPick(run, locked.filter((s) => !skillChoices.includes(s.id)));
    skillChoices.push(skill.id);
  }
  hero.pendingSkillChoices = skillChoices;
  return { heroId, heroName: hero.name, leveledUp: true, previousLevel, newLevel: hero.level, rolledSlots, statChanges, skillChoices };
}

export function chooseRunSkill(run, heroId, skillId) {
  const hero = run.heroes[heroId];
  if (!hero?.pendingSkillChoices?.includes(skillId)) return false;
  hero.skills.push(skillId);
  hero.pendingSkillChoices = [];
  return true;
}
