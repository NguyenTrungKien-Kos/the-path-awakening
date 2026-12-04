import type { MonsterCategory, PathwayType } from "@/generated/prisma/enums";

export const BASIC_ATTACK_MANA_COST = 0;
export const BASIC_ATTACK_COOLDOWN_SECONDS = 0.28;
export const DASH_MANA_COST = 12;
export const DASH_COOLDOWN_SECONDS = 0.65;
export const PASSIVE_MANA_REGEN_PER_SECOND = 4.5;

export const MQ7_MIN_LEVEL = 15;
export const NEW_REGION_UNLOCK_LEVEL = 20;

export const LEVEL_STAT_GROWTH = {
  maxHpPerLevel: 18,
  maxManaPerLevel: 8,
  baseAtkPerLevel: 3,
  baseDefPerLevel: 2,
} as const;

export type ActivePathway = Exclude<PathwayType, "NONE">;
export type PathwaySkillEffect = "EXPLOSION" | "PIERCE_KNOCKBACK" | "ROOT_SLOW";

export interface PathwaySkillSpec {
  pathway: ActivePathway;
  name: string;
  description: string;
  manaCost: number;
  damageMultiplier: number;
  cooldownSeconds: number;
  effectType: PathwaySkillEffect;
  projectileSpeed: number;
  rangePx: number;
  explosionRadiusPx: number;
  piercing: boolean;
  knockbackPx: number;
  slowFactor: number;
  slowDurationSeconds: number;
  spriteKey: "skill-first-flame" | "skill-high-flow" | "skill-seed-grow";
}

export const PATHWAY_SKILLS: Readonly<Record<ActivePathway, PathwaySkillSpec>> = {
  FLAMUS: {
    pathway: "FLAMUS",
    name: "First Flame",
    description: "Launches a fireball that erupts in an area blast on impact.",
    manaCost: 20,
    damageMultiplier: 1.85,
    cooldownSeconds: 1.4,
    effectType: "EXPLOSION",
    projectileSpeed: 230,
    rangePx: 160,
    explosionRadiusPx: 44,
    piercing: false,
    knockbackPx: 18,
    slowFactor: 1,
    slowDurationSeconds: 0,
    spriteKey: "skill-first-flame",
  },
  AQUAMUS: {
    pathway: "AQUAMUS",
    name: "High Flow",
    description: "Fires a piercing torrent that strikes multiple foes and knocks them back.",
    manaCost: 16,
    damageMultiplier: 1.5,
    cooldownSeconds: 1.1,
    effectType: "PIERCE_KNOCKBACK",
    projectileSpeed: 280,
    rangePx: 210,
    explosionRadiusPx: 0,
    piercing: true,
    knockbackPx: 42,
    slowFactor: 1,
    slowDurationSeconds: 0,
    spriteKey: "skill-high-flow",
  },
  BLOOMUS: {
    pathway: "BLOOMUS",
    name: "Seed Grow",
    description: "Summons thorny roots from below, dealing damage and slowing enemies.",
    manaCost: 18,
    damageMultiplier: 1.4,
    cooldownSeconds: 1.3,
    effectType: "ROOT_SLOW",
    projectileSpeed: 190,
    rangePx: 150,
    explosionRadiusPx: 28,
    piercing: false,
    knockbackPx: 10,
    slowFactor: 0.45,
    slowDurationSeconds: 2.8,
    spriteKey: "skill-seed-grow",
  },
};

export function isActivePathway(pathway: PathwayType): pathway is ActivePathway {
  return pathway === "FLAMUS" || pathway === "AQUAMUS" || pathway === "BLOOMUS";
}

/**
 * Returns the skill spec for an awakened Pathway, or null if `NONE`.
 */
export function getPathwaySkill(pathway: PathwayType): PathwaySkillSpec | null {
  return isActivePathway(pathway) ? PATHWAY_SKILLS[pathway] : null;
}

/**
 * Checks and deducts Mana safely without dropping below 0.
 */
export function tryConsumeMana(
  currentMana: number,
  cost: number,
): { ok: boolean; nextMana: number } {
  const safeCurrent = Math.max(0, currentMana);
  const safeCost = Math.max(0, cost);
  if (safeCurrent < safeCost) {
    return { ok: false, nextMana: safeCurrent };
  }
  return { ok: true, nextMana: safeCurrent - safeCost };
}

/**
 * Basic sword slash (J) costs 0 Mana and succeeds even when Mana is 0.
 */
export function performBasicSwordAttack(currentMana: number): {
  ok: true;
  manaCost: number;
  nextMana: number;
} {
  return {
    ok: true,
    manaCost: BASIC_ATTACK_MANA_COST,
    nextMana: Math.max(0, currentMana),
  };
}

/**
 * Dash (Space) consumes 12 Mana.
 */
export function tryDash(currentMana: number): {
  ok: boolean;
  manaCost: number;
  nextMana: number;
} {
  const result = tryConsumeMana(currentMana, DASH_MANA_COST);
  return {
    ok: result.ok,
    manaCost: DASH_MANA_COST,
    nextMana: result.nextMana,
  };
}

/**
 * Pathway skill (K) consumes 16-20 Mana depending on the awakened Pathway.
 */
export function tryCastPathwaySkill(
  pathway: PathwayType,
  currentMana: number,
): {
  ok: boolean;
  nextMana: number;
  skill: PathwaySkillSpec | null;
  reason?: "NO_PATHWAY" | "NOT_ENOUGH_MANA";
} {
  const skill = getPathwaySkill(pathway);
  if (!skill) {
    return {
      ok: false,
      nextMana: Math.max(0, currentMana),
      skill: null,
      reason: "NO_PATHWAY",
    };
  }

  const consumed = tryConsumeMana(currentMana, skill.manaCost);
  if (!consumed.ok) {
    return {
      ok: false,
      nextMana: consumed.nextMana,
      skill,
      reason: "NOT_ENOUGH_MANA",
    };
  }

  return {
    ok: true,
    nextMana: consumed.nextMana,
    skill,
  };
}

/**
 * Passively regenerates Mana over `deltaSeconds`, clamped to `[0, maxMana]`.
 */
export function regenerateMana(
  currentMana: number,
  maxMana: number,
  deltaSeconds: number,
  ratePerSecond = PASSIVE_MANA_REGEN_PER_SECOND,
): number {
  if (maxMana <= 0) return 0;
  if (deltaSeconds <= 0) return Math.min(maxMana, Math.max(0, currentMana));
  const next = Math.max(0, currentMana) + Math.max(0, deltaSeconds) * Math.max(0, ratePerSecond);
  return Math.min(maxMana, Number(next.toFixed(2)));
}

export interface CombatStatsInput {
  baseAtk: number;
  baseDef: number;
  maxHp: number;
  maxMana: number;
  weaponAtkBonus?: number;
  weaponDefBonus?: number;
  armorDefBonus?: number;
  weaponInfusedPathway?: PathwayType;
  playerPathway?: PathwayType;
}

export interface EffectiveCombatStats {
  totalAtk: number;
  totalDef: number;
  maxHp: number;
  maxMana: number;
  infusionAtkBonus: number;
}

/**
 * Computes effective combat stats from base stats, equipped gear, and Pathway-infused blade bonus.
 */
export function computeEffectiveStats(input: CombatStatsInput): EffectiveCombatStats {
  const weaponInfused = input.weaponInfusedPathway ?? "NONE";
  const playerPathway = input.playerPathway ?? "NONE";

  let infusionAtkBonus = 0;
  if (weaponInfused !== "NONE") {
    infusionAtkBonus = weaponInfused === playerPathway ? 10 : 5;
  }

  return {
    totalAtk:
      input.baseAtk + (input.weaponAtkBonus ?? 0) + infusionAtkBonus,
    totalDef:
      input.baseDef +
      (input.weaponDefBonus ?? 0) +
      (input.armorDefBonus ?? 0),
    maxHp: input.maxHp,
    maxMana: input.maxMana,
    infusionAtkBonus,
  };
}

/**
 * Returns elemental damage multiplier when wielding a Pathway-infused sword or casting matching magic.
 */
export function getElementalSynergyMultiplier(
  playerPathway: PathwayType,
  weaponInfusedPathway: PathwayType,
  targetCategory?: MonsterCategory,
): number {
  if (weaponInfusedPathway === "NONE") return 1;
  const matches = playerPathway !== "NONE" && weaponInfusedPathway === playerPathway;
  if (!matches) return 1.05;
  if (targetCategory === "BOSS" || targetCategory === "GOBLIN") {
    return 1.35;
  }
  return 1.2;
}

export interface DamageCalculationInput {
  rawAtk: number;
  targetDef: number;
  skillMultiplier?: number;
  elementalMultiplier?: number;
  minDamage?: number;
}

/**
 * Calculates final damage after defense mitigation and skill/elemental multipliers (minimum 1).
 */
export function calculateDamage({
  rawAtk,
  targetDef,
  skillMultiplier = 1,
  elementalMultiplier = 1,
  minDamage = 1,
}: DamageCalculationInput): number {
  const scaledAttack = Math.max(0, rawAtk) * Math.max(0, skillMultiplier);
  const mitigation = Math.max(0, targetDef) * 0.5;
  const raw = (scaledAttack - mitigation) * Math.max(0, elementalMultiplier);
  return Math.max(minDamage, Math.round(raw));
}

/**
 * Required EXP to advance from `level` to `level + 1`: `80 * level`.
 */
export function expRequired(level: number): number {
  return 80 * Math.max(1, Math.floor(level));
}

export interface LevelingSnapshot {
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  baseAtk: number;
  baseDef: number;
}

export interface LevelUpResult extends LevelingSnapshot {
  levelsGained: number;
  expToNextLevel: number;
}

/**
 * Applies EXP gain, processes single or multi-level ups using `80 * level`,
 * grows base stats, and restores HP/Mana on level-up.
 */
export function applyExpGain(
  snapshot: LevelingSnapshot,
  expGained: number,
): LevelUpResult {
  let level = Math.max(1, Math.floor(snapshot.level));
  let exp = Math.max(0, snapshot.exp) + Math.max(0, Math.floor(expGained));
  let maxHp = snapshot.maxHp;
  let maxMana = snapshot.maxMana;
  let hp = Math.min(maxHp, Math.max(0, snapshot.hp));
  let mana = Math.min(maxMana, Math.max(0, snapshot.mana));
  let baseAtk = snapshot.baseAtk;
  let baseDef = snapshot.baseDef;
  let levelsGained = 0;

  while (exp >= expRequired(level)) {
    exp -= expRequired(level);
    level += 1;
    levelsGained += 1;
    maxHp += LEVEL_STAT_GROWTH.maxHpPerLevel;
    maxMana += LEVEL_STAT_GROWTH.maxManaPerLevel;
    baseAtk += LEVEL_STAT_GROWTH.baseAtkPerLevel;
    baseDef += LEVEL_STAT_GROWTH.baseDefPerLevel;
    hp = maxHp;
    mana = maxMana;
  }

  return {
    level,
    exp,
    hp,
    maxHp,
    mana,
    maxMana,
    baseAtk,
    baseDef,
    levelsGained,
    expToNextLevel: expRequired(level),
  };
}

/**
 * Rolls integer coins in `[coinMin, coinMax]`. Accepts an optional RNG for deterministic tests.
 */
export function rollCoinDrop(
  coinMin: number,
  coinMax: number,
  rng: () => number = Math.random,
): number {
  const min = Math.max(0, Math.floor(coinMin));
  const max = Math.max(min, Math.floor(coinMax));
  const clampedRoll = Math.min(0.999999, Math.max(0, rng()));
  return min + Math.floor(clampedRoll * (max - min + 1));
}

export interface MonsterLootInput {
  category: MonsterCategory;
  coinMin: number;
  coinMax: number;
  dropItemSlug: string | null;
  dropChance: number;
}

/**
 * Resolves Coin + optional item drop from a defeated monster.
 * Goblins always drop coins within their range; item drop is rolled against `dropChance`.
 */
export function rollMonsterLoot(
  monster: MonsterLootInput,
  coinRng: () => number = Math.random,
  itemRng: () => number = Math.random,
): { coins: number; droppedItemSlug: string | null } {
  const coins = rollCoinDrop(monster.coinMin, monster.coinMax, coinRng);
  if (!monster.dropItemSlug || monster.dropChance <= 0) {
    return { coins, droppedItemSlug: null };
  }

  const rolled = Math.min(0.999999, Math.max(0, itemRng()));
  const dropped = rolled < Math.min(1, monster.dropChance);
  return {
    coins,
    droppedItemSlug: dropped ? monster.dropItemSlug : null,
  };
}

/**
 * Checks whether the player meets the level and prerequisite requirements to start MQ7 (Warlordz).
 */
export function canAccessFinalQuestMQ7(
  level: number,
  mq6Completed = true,
): { allowed: boolean; reason?: string } {
  if (!mq6Completed) {
    return {
      allowed: false,
      reason: "Complete MQ6 (Forge the Pathway Blade) before unlocking MQ7.",
    };
  }
  if (level < MQ7_MIN_LEVEL) {
    return {
      allowed: false,
      reason: `Reach at least Level ${MQ7_MIN_LEVEL} to enter the inner sanctum against Warlordz.`,
    };
  }
  return { allowed: true };
}

/**
 * Unlocks the next world region milestone only when reaching Level >= 20 AND defeating Warlordz.
 */
export function isNewRegionUnlocked(
  level: number,
  hasDefeatedWarlordz: boolean,
): boolean {
  return level >= NEW_REGION_UNLOCK_LEVEL && hasDefeatedWarlordz;
}
