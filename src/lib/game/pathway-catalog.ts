import type { PathwayType } from "@/generated/prisma/enums";

export type ActivePathway = Exclude<PathwayType, "NONE">;
export type PathwaySkillSlot = 1 | 2 | 3;

export const PATHWAY_ORDER: readonly ActivePathway[] = [
  "FLAMUS",
  "AQUAMUS",
  "BLOOMUS",
];

export const PATHWAY_SKILL_SLOTS: readonly PathwaySkillSlot[] = [1, 2, 3];

export const PATHWAY_SKILL_KEYS: Readonly<
  Record<PathwaySkillSlot, "K" | "U" | "I">
> = {
  1: "K",
  2: "U",
  3: "I",
};

export const PATHWAY_SKILL_EFFECT_TYPES = [
  "ENERGY_SLASH",
  "FIREBALL_AOE",
  "WHIRLPOOL_AURA",
  "REGEN_AURA",
  "FLAME_CLOAK",
  "WATER_GLIDE",
  "THORN_BARRAGE",
] as const;

export type PathwaySkillEffect = (typeof PATHWAY_SKILL_EFFECT_TYPES)[number];

export const PATHWAY_SKILL_EFFECT_LABELS: Readonly<
  Record<PathwaySkillEffect, string>
> = {
  ENERGY_SLASH: "Ranged Energy Slash + Launch",
  FIREBALL_AOE: "Large Fireball (Circular AoE)",
  WHIRLPOOL_AURA: "Whirlpool Vortex (Tick + Pull)",
  REGEN_AURA: "Healing Aura (HP & Mana Regen)",
  FLAME_CLOAK: "Flame Cloak (Aura + Burn + Skill Buff)",
  WATER_GLIDE: "Water Glide (High-Speed Movement)",
  THORN_BARRAGE: "360° Thorn Barrage",
};

export const PATHWAY_VISUAL_THEMES: Readonly<
  Record<
    ActivePathway,
    {
      label: string;
      primaryHex: string;
      borderHex: string;
      glowHex: string;
      ribbonColor: "red" | "blue" | "yellow";
    }
  >
> = {
  FLAMUS: {
    label: "Flamus",
    primaryHex: "#ff6b35",
    borderHex: "#ef4444",
    glowHex: "rgba(239, 68, 68, 0.72)",
    ribbonColor: "red",
  },
  AQUAMUS: {
    label: "Aquamus",
    primaryHex: "#38bdf8",
    borderHex: "#0284c7",
    glowHex: "rgba(14, 165, 233, 0.72)",
    ribbonColor: "blue",
  },
  BLOOMUS: {
    label: "Bloomus",
    primaryHex: "#4ade80",
    borderHex: "#16a34a",
    glowHex: "rgba(34, 197, 94, 0.72)",
    ribbonColor: "yellow",
  },
};

export interface PathwaySkillSpec {
  id: string;
  pathway: ActivePathway;
  slotNumber: PathwaySkillSlot;
  name: string;
  description: string;
  effectType: PathwaySkillEffect;
  effectSummary: string;
  manaCost: number;
  damageMultiplier: number;
  castTimeSeconds: number;
  cooldownSeconds: number;
  durationSeconds: number;
  tickIntervalSeconds: number;
  projectileSpeed: number;
  rangePx: number;
  /** Hitbox, blast, aura, or whirlpool radius depending on `effectType`. */
  radiusPx: number;
  /** Legacy alias kept in sync with `radiusPx` for AoE clarity. */
  explosionRadiusPx: number;
  piercing: boolean;
  knockbackPx: number;
  /** Vertical airborne launch/stagger duration in seconds ("hất tung"). */
  launchDurationSeconds: number;
  /** Inward suction speed in px/s for Aquamus whirlpool. */
  pullStrength: number;
  slowFactor: number;
  slowDurationSeconds: number;
  hpRestorePerTick: number;
  manaRestorePerTick: number;
  /** Movement speed multiplier while active (Aquamus Water Glide). */
  speedMultiplier: number;
  /** Damage multiplier applied to other skills while active (Flamus Flame Cloak). */
  skillDamageBoostMultiplier: number;
  /** Fire tick damage multiplier for burn DoT (Flamus Flame Cloak). */
  burnDamageMultiplier: number;
  burnDurationSeconds: number;
  /** Number of radial thorns fired per volley (Bloomus Thorn Tempest). */
  projectileCount: number;
  spriteKey: "skill-first-flame" | "skill-high-flow" | "skill-seed-grow";
}

export interface PathwayProfileSpec {
  id: string;
  pathway: ActivePathway;
  title: string;
  subtitle: string;
  lore: string;
  skills: [PathwaySkillSpec, PathwaySkillSpec, PathwaySkillSpec];
}

export type PathwayCatalogMap = Readonly<
  Record<ActivePathway, PathwayProfileSpec>
>;

export function isActivePathway(pathway: PathwayType): pathway is ActivePathway {
  return pathway === "FLAMUS" || pathway === "AQUAMUS" || pathway === "BLOOMUS";
}

export function isPathwaySkillEffect(value: string): value is PathwaySkillEffect {
  return (PATHWAY_SKILL_EFFECT_TYPES as readonly string[]).includes(value);
}

export function isPathwaySkillSlot(value: number): value is PathwaySkillSlot {
  return value === 1 || value === 2 || value === 3;
}

export function getDefaultPathwaySpriteKey(
  pathway: ActivePathway,
): "skill-first-flame" | "skill-high-flow" | "skill-seed-grow" {
  if (pathway === "FLAMUS") return "skill-first-flame";
  if (pathway === "AQUAMUS") return "skill-high-flow";
  return "skill-seed-grow";
}

const FLAMUS_DEFAULT_SKILLS: [
  PathwaySkillSpec,
  PathwaySkillSpec,
  PathwaySkillSpec,
] = [
  {
    id: "default-flamus-1",
    pathway: "FLAMUS",
    slotNumber: 1,
    name: "Crimson Energy Slash",
    description:
      "Unleashes a blazing white energy crescent edged in crimson flame, slicing distant foes and launching them into the air.",
    effectType: "ENERGY_SLASH",
    effectSummary: "Ranged Slash & Launch",
    manaCost: 14,
    damageMultiplier: 1.55,
    castTimeSeconds: 0,
    cooldownSeconds: 1.0,
    durationSeconds: 0,
    tickIntervalSeconds: 0,
    projectileSpeed: 290,
    rangePx: 190,
    radiusPx: 20,
    explosionRadiusPx: 0,
    piercing: true,
    knockbackPx: 48,
    launchDurationSeconds: 0.45,
    pullStrength: 0,
    slowFactor: 1,
    slowDurationSeconds: 0,
    hpRestorePerTick: 0,
    manaRestorePerTick: 0,
    speedMultiplier: 1,
    skillDamageBoostMultiplier: 1,
    burnDamageMultiplier: 0,
    burnDurationSeconds: 0,
    projectileCount: 1,
    spriteKey: "skill-first-flame",
  },
  {
    id: "default-flamus-2",
    pathway: "FLAMUS",
    slotNumber: 2,
    name: "First Flame",
    description:
      "Hurls a massive fireball that detonates automatically upon hitting an enemy or reaching maximum range, dealing circular area damage.",
    effectType: "FIREBALL_AOE",
    effectSummary: "Large AoE Blast (56px)",
    manaCost: 24,
    damageMultiplier: 2.2,
    castTimeSeconds: 0.2,
    cooldownSeconds: 2.6,
    durationSeconds: 0,
    tickIntervalSeconds: 0,
    projectileSpeed: 210,
    rangePx: 185,
    radiusPx: 56,
    explosionRadiusPx: 56,
    piercing: false,
    knockbackPx: 28,
    launchDurationSeconds: 0.2,
    pullStrength: 0,
    slowFactor: 1,
    slowDurationSeconds: 0,
    hpRestorePerTick: 0,
    manaRestorePerTick: 0,
    speedMultiplier: 1,
    skillDamageBoostMultiplier: 1,
    burnDamageMultiplier: 0,
    burnDurationSeconds: 0,
    projectileCount: 1,
    spriteKey: "skill-first-flame",
  },
  {
    id: "default-flamus-3",
    pathway: "FLAMUS",
    slotNumber: 3,
    name: "Inferno Shroud",
    description:
      "Cloaks yourself in roaring fire for 7s, scorching nearby enemies, infusing basic sword attacks with burn tick damage, and amplifying your other skills.",
    effectType: "FLAME_CLOAK",
    effectSummary: "7s Burn Aura & +30% Skill DMG",
    manaCost: 32,
    damageMultiplier: 0.45,
    castTimeSeconds: 0.2,
    cooldownSeconds: 11.0,
    durationSeconds: 7.0,
    tickIntervalSeconds: 0.6,
    projectileSpeed: 0,
    rangePx: 0,
    radiusPx: 44,
    explosionRadiusPx: 44,
    piercing: false,
    knockbackPx: 6,
    launchDurationSeconds: 0,
    pullStrength: 0,
    slowFactor: 1,
    slowDurationSeconds: 0,
    hpRestorePerTick: 0,
    manaRestorePerTick: 0,
    speedMultiplier: 1,
    skillDamageBoostMultiplier: 1.3,
    burnDamageMultiplier: 0.3,
    burnDurationSeconds: 3.0,
    projectileCount: 0,
    spriteKey: "skill-first-flame",
  },
];

const AQUAMUS_DEFAULT_SKILLS: [
  PathwaySkillSpec,
  PathwaySkillSpec,
  PathwaySkillSpec,
] = [
  {
    id: "default-aquamus-1",
    pathway: "AQUAMUS",
    slotNumber: 1,
    name: "Azure Energy Slash",
    description:
      "Slashes forward a luminous white energy wave bordered in ocean blue, piercing distant enemies and launching them upward.",
    effectType: "ENERGY_SLASH",
    effectSummary: "Ranged Slash & Launch",
    manaCost: 13,
    damageMultiplier: 1.45,
    castTimeSeconds: 0,
    cooldownSeconds: 0.95,
    durationSeconds: 0,
    tickIntervalSeconds: 0,
    projectileSpeed: 310,
    rangePx: 210,
    radiusPx: 20,
    explosionRadiusPx: 0,
    piercing: true,
    knockbackPx: 54,
    launchDurationSeconds: 0.45,
    pullStrength: 0,
    slowFactor: 1,
    slowDurationSeconds: 0,
    hpRestorePerTick: 0,
    manaRestorePerTick: 0,
    speedMultiplier: 1,
    skillDamageBoostMultiplier: 1,
    burnDamageMultiplier: 0,
    burnDurationSeconds: 0,
    projectileCount: 1,
    spriteKey: "skill-high-flow",
  },
  {
    id: "default-aquamus-2",
    pathway: "AQUAMUS",
    slotNumber: 2,
    name: "High Flow",
    description:
      "Summons a spinning circular whirlpool around you for 5s, dealing continuous tick damage while pulling nearby monsters inward.",
    effectType: "WHIRLPOOL_AURA",
    effectSummary: "5s Vortex (Tick DMG & Pull)",
    manaCost: 24,
    damageMultiplier: 0.55,
    castTimeSeconds: 0.15,
    cooldownSeconds: 8.5,
    durationSeconds: 5.0,
    tickIntervalSeconds: 0.5,
    projectileSpeed: 0,
    rangePx: 0,
    radiusPx: 62,
    explosionRadiusPx: 62,
    piercing: false,
    knockbackPx: 0,
    launchDurationSeconds: 0,
    pullStrength: 68,
    slowFactor: 0.75,
    slowDurationSeconds: 0.6,
    hpRestorePerTick: 0,
    manaRestorePerTick: 0,
    speedMultiplier: 1,
    skillDamageBoostMultiplier: 1,
    burnDamageMultiplier: 0,
    burnDurationSeconds: 0,
    projectileCount: 0,
    spriteKey: "skill-high-flow",
  },
  {
    id: "default-aquamus-3",
    pathway: "AQUAMUS",
    slotNumber: 3,
    name: "Tide Step",
    description:
      "Calls forth a rushing stream beneath your feet for 7s, letting you glide freely at high speed without dealing damage.",
    effectType: "WATER_GLIDE",
    effectSummary: "7s Free Glide (+85% Speed)",
    manaCost: 22,
    damageMultiplier: 0,
    castTimeSeconds: 0.1,
    cooldownSeconds: 10.0,
    durationSeconds: 7.0,
    tickIntervalSeconds: 0,
    projectileSpeed: 0,
    rangePx: 0,
    radiusPx: 26,
    explosionRadiusPx: 0,
    piercing: false,
    knockbackPx: 0,
    launchDurationSeconds: 0,
    pullStrength: 0,
    slowFactor: 1,
    slowDurationSeconds: 0,
    hpRestorePerTick: 0,
    manaRestorePerTick: 0,
    speedMultiplier: 1.85,
    skillDamageBoostMultiplier: 1,
    burnDamageMultiplier: 0,
    burnDurationSeconds: 0,
    projectileCount: 0,
    spriteKey: "skill-high-flow",
  },
];

const BLOOMUS_DEFAULT_SKILLS: [
  PathwaySkillSpec,
  PathwaySkillSpec,
  PathwaySkillSpec,
] = [
  {
    id: "default-bloomus-1",
    pathway: "BLOOMUS",
    slotNumber: 1,
    name: "Verdant Energy Slash",
    description:
      "Sends forth a radiant white energy slash rimmed in vivid emerald light, striking foes from afar and launching them skyward.",
    effectType: "ENERGY_SLASH",
    effectSummary: "Ranged Slash & Launch",
    manaCost: 14,
    damageMultiplier: 1.45,
    castTimeSeconds: 0,
    cooldownSeconds: 1.0,
    durationSeconds: 0,
    tickIntervalSeconds: 0,
    projectileSpeed: 285,
    rangePx: 195,
    radiusPx: 20,
    explosionRadiusPx: 0,
    piercing: true,
    knockbackPx: 46,
    launchDurationSeconds: 0.45,
    pullStrength: 0,
    slowFactor: 0.8,
    slowDurationSeconds: 1.0,
    hpRestorePerTick: 0,
    manaRestorePerTick: 0,
    speedMultiplier: 1,
    skillDamageBoostMultiplier: 1,
    burnDamageMultiplier: 0,
    burnDurationSeconds: 0,
    projectileCount: 1,
    spriteKey: "skill-seed-grow",
  },
  {
    id: "default-bloomus-2",
    pathway: "BLOOMUS",
    slotNumber: 2,
    name: "Seed Grow",
    description:
      "Bathes yourself in rejuvenating botanical light for 5s, continuously restoring HP and Mana over time.",
    effectType: "REGEN_AURA",
    effectSummary: "5s HP & Mana Regen",
    manaCost: 18,
    damageMultiplier: 0,
    castTimeSeconds: 0.15,
    cooldownSeconds: 9.5,
    durationSeconds: 5.0,
    tickIntervalSeconds: 0.5,
    projectileSpeed: 0,
    rangePx: 0,
    radiusPx: 34,
    explosionRadiusPx: 0,
    piercing: false,
    knockbackPx: 0,
    launchDurationSeconds: 0,
    pullStrength: 0,
    slowFactor: 1,
    slowDurationSeconds: 0,
    hpRestorePerTick: 14,
    manaRestorePerTick: 8,
    speedMultiplier: 1,
    skillDamageBoostMultiplier: 1,
    burnDamageMultiplier: 0,
    burnDurationSeconds: 0,
    projectileCount: 0,
    spriteKey: "skill-seed-grow",
  },
  {
    id: "default-bloomus-3",
    pathway: "BLOOMUS",
    slotNumber: 3,
    name: "Thorn Tempest",
    description:
      "Continuously fires sharp thorns outward in every direction around you in a circle for 7s, shredding approaching enemies.",
    effectType: "THORN_BARRAGE",
    effectSummary: "7s 360° Thorn Barrage",
    manaCost: 30,
    damageMultiplier: 0.75,
    castTimeSeconds: 0.2,
    cooldownSeconds: 11.0,
    durationSeconds: 7.0,
    tickIntervalSeconds: 0.45,
    projectileSpeed: 230,
    rangePx: 135,
    radiusPx: 8,
    explosionRadiusPx: 0,
    piercing: false,
    knockbackPx: 10,
    launchDurationSeconds: 0,
    pullStrength: 0,
    slowFactor: 0.7,
    slowDurationSeconds: 0.8,
    hpRestorePerTick: 0,
    manaRestorePerTick: 0,
    speedMultiplier: 1,
    skillDamageBoostMultiplier: 1,
    burnDamageMultiplier: 0,
    burnDurationSeconds: 0,
    projectileCount: 8,
    spriteKey: "skill-seed-grow",
  },
];

export const DEFAULT_PATHWAY_CATALOG: PathwayCatalogMap = {
  FLAMUS: {
    id: "default-pathway-flamus",
    pathway: "FLAMUS",
    title: "Flamus",
    subtitle: "The Primordial Flame",
    lore: "The spark of Fire God Flamus — the eternal torch that once kept humanity warm through the long night. Those who awaken Flamus command radiant crimson energy slashes, explosive fireballs, and an inferno cloak that amplifies every strike.",
    skills: FLAMUS_DEFAULT_SKILLS,
  },
  AQUAMUS: {
    id: "default-pathway-aquamus",
    pathway: "AQUAMUS",
    title: "Aquamus",
    subtitle: "The Abyssal Current",
    lore: "The spark of Water God Aquamus — the sacred spring that purifies all dark corruption. Those who awaken Aquamus unleash azure energy waves, dragging whirlpools, and torrential currents beneath their feet.",
    skills: AQUAMUS_DEFAULT_SKILLS,
  },
  BLOOMUS: {
    id: "default-pathway-bloomus",
    pathway: "BLOOMUS",
    title: "Bloomus",
    subtitle: "The Undying Sprout",
    lore: "The spark of Growth God Bloomus — resilient life blooming amid the Late-Night Woods. Those who awaken Bloomus release emerald energy arcs, restorative sanctuaries, and storms of razor-sharp thorns.",
    skills: BLOOMUS_DEFAULT_SKILLS,
  },
};

export function clonePathwayCatalog(
  source: PathwayCatalogMap = DEFAULT_PATHWAY_CATALOG,
): Record<ActivePathway, PathwayProfileSpec> {
  return {
    FLAMUS: {
      ...source.FLAMUS,
      skills: [
        { ...source.FLAMUS.skills[0] },
        { ...source.FLAMUS.skills[1] },
        { ...source.FLAMUS.skills[2] },
      ],
    },
    AQUAMUS: {
      ...source.AQUAMUS,
      skills: [
        { ...source.AQUAMUS.skills[0] },
        { ...source.AQUAMUS.skills[1] },
        { ...source.AQUAMUS.skills[2] },
      ],
    },
    BLOOMUS: {
      ...source.BLOOMUS,
      skills: [
        { ...source.BLOOMUS.skills[0] },
        { ...source.BLOOMUS.skills[1] },
        { ...source.BLOOMUS.skills[2] },
      ],
    },
  };
}

export function getDefaultPathwayProfilesList(): PathwayProfileSpec[] {
  const cloned = clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
  return PATHWAY_ORDER.map((pathway) => cloned[pathway]);
}

export function getDefaultSkillForSlot(
  pathway: ActivePathway,
  slotNumber: PathwaySkillSlot,
): PathwaySkillSpec {
  return { ...DEFAULT_PATHWAY_CATALOG[pathway].skills[slotNumber - 1] };
}

export function buildPathwayCatalogMap(
  profiles: readonly PathwayProfileSpec[],
): PathwayCatalogMap {
  const map = clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
  for (const profile of profiles) {
    if (!isActivePathway(profile.pathway)) continue;
    const sorted = [...profile.skills].sort(
      (a, b) => a.slotNumber - b.slotNumber,
    );
    const defaultSkills = DEFAULT_PATHWAY_CATALOG[profile.pathway].skills;
    map[profile.pathway] = {
      ...profile,
      skills: [
        sorted.find((s) => s.slotNumber === 1) ?? { ...defaultSkills[0] },
        sorted.find((s) => s.slotNumber === 2) ?? { ...defaultSkills[1] },
        sorted.find((s) => s.slotNumber === 3) ?? { ...defaultSkills[2] },
      ],
    };
  }
  return map;
}
