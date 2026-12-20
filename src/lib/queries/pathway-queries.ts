import {
  type ActivePathway,
  buildPathwayCatalogMap,
  clonePathwayCatalog,
  DEFAULT_PATHWAY_CATALOG,
  getDefaultPathwayProfilesList,
  getDefaultPathwaySpriteKey,
  getDefaultSkillForSlot,
  isActivePathway,
  isPathwaySkillEffect,
  isPathwaySkillSlot,
  PATHWAY_ORDER,
  type PathwayCatalogMap,
  type PathwayProfileSpec,
  type PathwaySkillSpec,
} from "@/lib/game/pathway-catalog";
import { prisma } from "@/lib/prisma";

interface PathwaySkillRow {
  id: string;
  pathway: string;
  slotNumber: number;
  name: string;
  description: string;
  effectType: string;
  effectSummary: string;
  manaCost: number;
  damageMultiplier: number;
  castTimeSeconds: number;
  cooldownSeconds: number;
  durationSeconds: number;
  tickIntervalSeconds: number;
  projectileSpeed: number;
  rangePx: number;
  radiusPx: number;
  knockbackPx: number;
  launchDurationSeconds: number;
  pullStrength: number;
  slowFactor: number;
  slowDurationSeconds: number;
  hpRestorePerTick: number;
  manaRestorePerTick: number;
  speedMultiplier: number;
  skillDamageBoostMultiplier: number;
  burnDamageMultiplier: number;
  burnDurationSeconds: number;
  projectileCount: number;
  spriteKey: string;
}

interface PathwayProfileRow {
  id: string;
  pathway: string;
  title: string;
  subtitle: string;
  lore: string;
  skills: PathwaySkillRow[];
}

function normalizeSpriteKey(
  pathway: ActivePathway,
  spriteKey: string,
): PathwaySkillSpec["spriteKey"] {
  if (
    spriteKey === "skill-first-flame" ||
    spriteKey === "skill-high-flow" ||
    spriteKey === "skill-seed-grow"
  ) {
    return spriteKey;
  }
  return getDefaultPathwaySpriteKey(pathway);
}

function mapRowToSkillSpec(row: PathwaySkillRow): PathwaySkillSpec | null {
  if (!isActivePathway(row.pathway as "NONE" | ActivePathway)) return null;
  if (!isPathwaySkillSlot(row.slotNumber)) return null;

  const pathway = row.pathway as ActivePathway;
  const fallback = getDefaultSkillForSlot(pathway, row.slotNumber);
  const effectType = isPathwaySkillEffect(row.effectType)
    ? row.effectType
    : fallback.effectType;

  return {
    id: row.id,
    pathway,
    slotNumber: row.slotNumber,
    name: row.name,
    description: row.description,
    effectType,
    effectSummary: row.effectSummary,
    manaCost: row.manaCost,
    damageMultiplier: row.damageMultiplier,
    castTimeSeconds: row.castTimeSeconds,
    cooldownSeconds: row.cooldownSeconds,
    durationSeconds: row.durationSeconds,
    tickIntervalSeconds: row.tickIntervalSeconds,
    projectileSpeed: row.projectileSpeed,
    rangePx: row.rangePx,
    radiusPx: row.radiusPx,
    explosionRadiusPx:
      effectType === "FIREBALL_AOE" ||
      effectType === "WHIRLPOOL_AURA" ||
      effectType === "FLAME_CLOAK"
        ? row.radiusPx
        : 0,
    piercing: effectType === "ENERGY_SLASH",
    knockbackPx: row.knockbackPx,
    launchDurationSeconds: row.launchDurationSeconds,
    pullStrength: row.pullStrength,
    slowFactor: row.slowFactor,
    slowDurationSeconds: row.slowDurationSeconds,
    hpRestorePerTick: row.hpRestorePerTick,
    manaRestorePerTick: row.manaRestorePerTick,
    speedMultiplier: row.speedMultiplier,
    skillDamageBoostMultiplier: row.skillDamageBoostMultiplier,
    burnDamageMultiplier: row.burnDamageMultiplier,
    burnDurationSeconds: row.burnDurationSeconds,
    projectileCount: row.projectileCount,
    spriteKey: normalizeSpriteKey(pathway, row.spriteKey),
  };
}

function mapRowsToProfiles(rows: PathwayProfileRow[]): PathwayProfileSpec[] {
  const byPathway = new Map<ActivePathway, PathwayProfileSpec>();

  for (const row of rows) {
    if (!isActivePathway(row.pathway as "NONE" | ActivePathway)) continue;
    const pathway = row.pathway as ActivePathway;
    const defaultProfile = DEFAULT_PATHWAY_CATALOG[pathway];
    const mappedSkills = row.skills
      .map(mapRowToSkillSpec)
      .filter((skill): skill is PathwaySkillSpec => skill !== null)
      .sort((a, b) => a.slotNumber - b.slotNumber);

    byPathway.set(pathway, {
      id: row.id,
      pathway,
      title: row.title,
      subtitle: row.subtitle,
      lore: row.lore,
      skills: [
        mappedSkills.find((s) => s.slotNumber === 1) ?? {
          ...defaultProfile.skills[0],
        },
        mappedSkills.find((s) => s.slotNumber === 2) ?? {
          ...defaultProfile.skills[1],
        },
        mappedSkills.find((s) => s.slotNumber === 3) ?? {
          ...defaultProfile.skills[2],
        },
      ],
    });
  }

  return PATHWAY_ORDER.map(
    (pathway) => byPathway.get(pathway) ?? clonePathwayCatalog()[pathway],
  );
}

const PROFILE_SELECT = {
  id: true,
  pathway: true,
  title: true,
  subtitle: true,
  lore: true,
  skills: {
    orderBy: { slotNumber: "asc" as const },
    select: {
      id: true,
      pathway: true,
      slotNumber: true,
      name: true,
      description: true,
      effectType: true,
      effectSummary: true,
      manaCost: true,
      damageMultiplier: true,
      castTimeSeconds: true,
      cooldownSeconds: true,
      durationSeconds: true,
      tickIntervalSeconds: true,
      projectileSpeed: true,
      rangePx: true,
      radiusPx: true,
      knockbackPx: true,
      launchDurationSeconds: true,
      pullStrength: true,
      slowFactor: true,
      slowDurationSeconds: true,
      hpRestorePerTick: true,
      manaRestorePerTick: true,
      speedMultiplier: true,
      skillDamageBoostMultiplier: true,
      burnDamageMultiplier: true,
      burnDurationSeconds: true,
      projectileCount: true,
      spriteKey: true,
    },
  },
} as const;

/**
 * Loads all 3 Pathway profiles & 9 skills for gameplay and modal rendering,
 * safely falling back to `DEFAULT_PATHWAY_CATALOG` when tables are empty.
 */
export async function getPathwayCatalog(): Promise<PathwayCatalogMap> {
  try {
    const rows = await prisma.pathwayProfile.findMany({
      select: PROFILE_SELECT,
    });
    if (rows.length === 0) {
      return clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
    }
    return buildPathwayCatalogMap(mapRowsToProfiles(rows));
  } catch {
    return clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
  }
}

export interface GmPathwayProfilesResult {
  profiles: PathwayProfileSpec[];
  dbReady: boolean;
}

/**
 * Ensures the `pathway_profile` and `pathway_skill` tables contain all 3 default
 * pathways and 9 skills when the Game Master visits `/gm/pathways`.
 * Falls back gracefully to read-only defaults if the DB tables are not migrated yet.
 */
export async function getOrSeedGmPathwayProfiles(): Promise<GmPathwayProfilesResult> {
  try {
    const defaults = getDefaultPathwayProfilesList();

    for (const profile of defaults) {
      const record = await prisma.pathwayProfile.upsert({
        where: { pathway: profile.pathway },
        update: {},
        create: {
          pathway: profile.pathway,
          title: profile.title,
          subtitle: profile.subtitle,
          lore: profile.lore,
        },
        select: { id: true },
      });

      for (const skill of profile.skills) {
        await prisma.pathwaySkill.upsert({
          where: {
            pathway_slotNumber: {
              pathway: skill.pathway,
              slotNumber: skill.slotNumber,
            },
          },
          update: {},
          create: {
            pathwayProfileId: record.id,
            pathway: skill.pathway,
            slotNumber: skill.slotNumber,
            name: skill.name,
            description: skill.description,
            effectType: skill.effectType,
            effectSummary: skill.effectSummary,
            manaCost: skill.manaCost,
            damageMultiplier: skill.damageMultiplier,
            castTimeSeconds: skill.castTimeSeconds,
            cooldownSeconds: skill.cooldownSeconds,
            durationSeconds: skill.durationSeconds,
            tickIntervalSeconds: skill.tickIntervalSeconds,
            projectileSpeed: skill.projectileSpeed,
            rangePx: skill.rangePx,
            radiusPx: skill.radiusPx,
            knockbackPx: skill.knockbackPx,
            launchDurationSeconds: skill.launchDurationSeconds,
            pullStrength: skill.pullStrength,
            slowFactor: skill.slowFactor,
            slowDurationSeconds: skill.slowDurationSeconds,
            hpRestorePerTick: skill.hpRestorePerTick,
            manaRestorePerTick: skill.manaRestorePerTick,
            speedMultiplier: skill.speedMultiplier,
            skillDamageBoostMultiplier: skill.skillDamageBoostMultiplier,
            burnDamageMultiplier: skill.burnDamageMultiplier,
            burnDurationSeconds: skill.burnDurationSeconds,
            projectileCount: skill.projectileCount,
            spriteKey: skill.spriteKey,
          },
        });
      }
    }

    const rows = await prisma.pathwayProfile.findMany({
      select: PROFILE_SELECT,
    });

    return {
      profiles: mapRowsToProfiles(rows),
      dbReady: true,
    };
  } catch (error) {
    console.error("Failed to load/seed GM pathway profiles:", error);
    return {
      profiles: getDefaultPathwayProfilesList(),
      dbReady: false,
    };
  }
}
