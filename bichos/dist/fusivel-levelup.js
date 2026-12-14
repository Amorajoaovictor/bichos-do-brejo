import { FUSIVEL_BASIC } from './fusivel-skills.js';

export const FUSIVEL_LEVELUP_STORAGE_KEY = 'brejo.fusivel.levelup.v1';

export const FUSIVEL_BASE_STATS = {
  maxHp: 14,
  damage: FUSIVEL_BASIC.damage,
  maxMana: 10,
  manaRegen: 3,
  critChance: 0,
  dodgeChance: 0,
  move: 3,
  luck: 0,
};

export const FUSIVEL_ROULETTE_OPTIONS = [
  { id: 'maxHp', stat: 'maxHp', label: 'HP Máx', shortLabel: '+2 HP', icon: '♥', amount: 2, color: '#d85c4f', isPercent: false },
  { id: 'damage', stat: 'damage', label: 'Dano', shortLabel: '+1 Dano', icon: '⚡', amount: 1, color: '#e29832', isPercent: false },
  { id: 'maxMana', stat: 'maxMana', label: 'Mana Máx', shortLabel: '+2 Mana', icon: '💧', amount: 2, color: '#4d92d8', isPercent: false },
  { id: 'manaRegen', stat: 'manaRegen', label: 'Regen Mana', shortLabel: '+1 Regen', icon: '🔋', amount: 1, color: '#58b382', isPercent: false },
  { id: 'critChance', stat: 'critChance', label: 'Crítico', shortLabel: '+10% Crít', icon: '★', amount: 0.1, color: '#e6b830', isPercent: true },
  { id: 'dodgeChance', stat: 'dodgeChance', label: 'Esquiva', shortLabel: '+5% Esq', icon: '💨', amount: 0.05, color: '#7ea6b8', isPercent: true },
  { id: 'move', stat: 'move', label: 'Movimento', shortLabel: '+1 Mov', icon: '🐾', amount: 1, color: '#77a85d', isPercent: false },
  { id: 'luck', stat: 'luck', label: 'Sorte', shortLabel: '+1 Sorte', icon: '🍀', amount: 1, color: '#9c7cd4', isPercent: false },
];

export const FUSIVEL_ROULETTE_BY_ID = Object.fromEntries(
  FUSIVEL_ROULETTE_OPTIONS.map((opt) => [opt.id, opt])
);

export function xpRequiredForNextLevel(level = 1) {
  return 100 + Math.max(0, level - 1) * 20;
}

export function victoryXpForEncounter(encounterIndex = 0) {
  return encounterIndex >= 1 ? 150 : 100;
}

export function createDefaultFusivelProgression() {
  return {
    level: 1,
    xp: 0,
    xpToNext: xpRequiredForNextLevel(1),
    bonuses: {
      maxHp: 0,
      damage: 0,
      maxMana: 0,
      manaRegen: 0,
      critChance: 0,
      dodgeChance: 0,
      move: 0,
      luck: 0,
    },
  };
}

export function normalizeFusivelProgression(raw) {
  const base = createDefaultFusivelProgression();
  if (!raw || typeof raw !== 'object') return base;
  const level = Math.max(1, Math.floor(Number(raw.level) || 1));
  const xp = Math.max(0, Math.floor(Number(raw.xp) || 0));
  const xpToNext = Math.max(20, Math.floor(Number(raw.xpToNext) || xpRequiredForNextLevel(level)));
  const bonuses = { ...base.bonuses };
  if (raw.bonuses && typeof raw.bonuses === 'object') {
    for (const key of Object.keys(bonuses)) {
      const val = Number(raw.bonuses[key]);
      if (Number.isFinite(val) && val >= 0) {
        bonuses[key] = key === 'critChance' || key === 'dodgeChance'
          ? Math.round(val * 100) / 100
          : Math.floor(val);
      }
    }
  }
  return { level, xp, xpToNext, bonuses };
}

export function loadFusivelProgression() {
  try {
    const raw = localStorage.getItem(FUSIVEL_LEVELUP_STORAGE_KEY);
    if (raw) return normalizeFusivelProgression(JSON.parse(raw));
  } catch {}
  return createDefaultFusivelProgression();
}

export function saveFusivelProgression(progression) {
  try {
    localStorage.setItem(
      FUSIVEL_LEVELUP_STORAGE_KEY,
      JSON.stringify(normalizeFusivelProgression(progression))
    );
  } catch {}
}

export function formatStatValue(stat, value) {
  if (stat === 'critChance' || stat === 'dodgeChance') {
    return `${Math.round(value * 100)}%`;
  }
  return `${Math.round(value)}`;
}

export function getFusivelEffectiveStats(progression) {
  const prog = normalizeFusivelProgression(progression);
  const b = prog.bonuses;
  return {
    maxHp: FUSIVEL_BASE_STATS.maxHp + b.maxHp,
    damage: FUSIVEL_BASE_STATS.damage + b.damage,
    maxMana: FUSIVEL_BASE_STATS.maxMana + b.maxMana,
    manaRegen: FUSIVEL_BASE_STATS.manaRegen + b.manaRegen,
    critChance: Math.min(1, Math.round((FUSIVEL_BASE_STATS.critChance + b.critChance) * 100) / 100),
    dodgeChance: Math.min(0.95, Math.round((FUSIVEL_BASE_STATS.dodgeChance + b.dodgeChance) * 100) / 100),
    move: FUSIVEL_BASE_STATS.move + b.move,
    luck: FUSIVEL_BASE_STATS.luck + b.luck,
  };
}

export function rollRouletteSlots({ count = 3, random = Math.random } = {}) {
  const slots = [];
  for (let i = 0; i < count; i += 1) {
    const idx = Math.floor(random() * FUSIVEL_ROULETTE_OPTIONS.length);
    slots.push({ ...FUSIVEL_ROULETTE_OPTIONS[Math.min(idx, FUSIVEL_ROULETTE_OPTIONS.length - 1)] });
  }
  return slots;
}

export function awardFusivelXp(progression, amount, { random = Math.random, slotsPerLevel = 3 } = {}) {
  const current = normalizeFusivelProgression(progression);
  const gainedXp = Math.max(0, Math.floor(Number(amount) || 0));
  const previousLevel = current.level;
  const beforeStats = getFusivelEffectiveStats(current);

  current.xp += gainedXp;
  const rolledSlots = [];
  let levelsGained = 0;

  while (current.xp >= current.xpToNext) {
    current.xp -= current.xpToNext;
    current.level += 1;
    levelsGained += 1;
    current.xpToNext = xpRequiredForNextLevel(current.level);
    const levelSlots = rollRouletteSlots({ count: slotsPerLevel, random });
    for (const slot of levelSlots) {
      rolledSlots.push(slot);
      const prev = current.bonuses[slot.stat] ?? 0;
      current.bonuses[slot.stat] = slot.isPercent
        ? Math.round((prev + slot.amount) * 100) / 100
        : prev + slot.amount;
    }
  }

  const afterStats = getFusivelEffectiveStats(current);
  const statChanges = [];

  if (levelsGained > 0) {
    const grouped = new Map();
    for (const slot of rolledSlots) {
      const entry = grouped.get(slot.stat) ?? {
        stat: slot.stat,
        label: slot.label,
        icon: slot.icon,
        color: slot.color,
        isPercent: slot.isPercent,
        delta: 0,
      };
      entry.delta = slot.isPercent
        ? Math.round((entry.delta + slot.amount) * 100) / 100
        : entry.delta + slot.amount;
      grouped.set(slot.stat, entry);
    }
    for (const entry of grouped.values()) {
      statChanges.push({
        ...entry,
        before: formatStatValue(entry.stat, beforeStats[entry.stat]),
        after: formatStatValue(entry.stat, afterStats[entry.stat]),
        deltaText: `+${formatStatValue(entry.stat, entry.delta)}`,
      });
    }
  }

  return {
    progression: current,
    gainedXp,
    leveledUp: levelsGained > 0,
    levelsGained,
    previousLevel,
    newLevel: current.level,
    rolledSlots,
    statChanges,
  };
}

export function applyProgressionToRatHero(hero, progression) {
  if (!hero || hero.id !== 'rat') return hero;
  const stats = getFusivelEffectiveStats(progression);
  return {
    ...hero,
    maxHp: stats.maxHp,
    damage: stats.damage,
    damageBonus: Math.max(0, stats.damage - FUSIVEL_BASE_STATS.damage),
    maxMana: stats.maxMana,
    manaRegen: stats.manaRegen,
    critChance: stats.critChance,
    dodgeChance: stats.dodgeChance,
    move: stats.move,
    luck: stats.luck,
  };
}
