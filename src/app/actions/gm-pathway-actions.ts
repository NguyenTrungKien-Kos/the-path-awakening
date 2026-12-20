"use server";

import { revalidatePath } from "next/cache";
import { requireGameMaster } from "@/lib/dal";
import { getDefaultPathwayProfilesList } from "@/lib/game/pathway-catalog";
import { prisma } from "@/lib/prisma";
import {
  formatFirstGmValidationError,
  type UpdateGmPathwayProfileInput,
  updateGmPathwayProfileSchema,
  type UpdateGmPathwaySkillInput,
  updateGmPathwaySkillSchema,
} from "@/lib/validations/gm";

export type GmPathwayActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

function revalidatePathwayPaths() {
  revalidatePath("/gm/pathways");
  revalidatePath("/play", "layout");
}

function formatPathwayDbError(error: unknown, fallback: string): string {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code
      : "";
  if (code === "P2021" || code === "P2022") {
    return "Pathway database tables are not migrated yet. Please run `npx prisma migrate deploy`.";
  }
  return fallback;
}

/** Updates a Pathway's overview metadata (title, subtitle, lore) — GM only. */
export async function updateGmPathwayProfileAction(
  input: UpdateGmPathwayProfileInput,
): Promise<GmPathwayActionResult> {
  await requireGameMaster();

  const parsed = updateGmPathwayProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  try {
    const existing = await prisma.pathwayProfile.findUnique({
      where: { pathway: data.pathway },
      select: { id: true },
    });

    if (!existing) {
      return {
        ok: false,
        error: "Pathway profile not found.",
      };
    }

    const updated = await prisma.pathwayProfile.update({
      where: { id: existing.id },
      data: {
        title: data.title,
        subtitle: data.subtitle,
        lore: data.lore,
      },
      select: { title: true },
    });

    revalidatePathwayPaths();

    return {
      ok: true,
      message: `Updated overview for "${updated.title}".`,
    };
  } catch (error) {
    return {
      ok: false,
      error: formatPathwayDbError(error, "Unable to update Pathway overview."),
    };
  }
}

/** Updates a Pathway skill's name, description, damage, cast time, cooldown, duration, and effects — GM only. */
export async function updateGmPathwaySkillAction(
  input: UpdateGmPathwaySkillInput,
): Promise<GmPathwayActionResult> {
  await requireGameMaster();

  const parsed = updateGmPathwaySkillSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  try {
    const existing = await prisma.pathwaySkill.findUnique({
      where: { id: data.id },
      select: { id: true, pathway: true, slotNumber: true },
    });

    if (!existing) {
      return {
        ok: false,
        error: "Pathway skill not found.",
      };
    }

    const updated = await prisma.pathwaySkill.update({
      where: { id: existing.id },
      data: {
        name: data.name,
        description: data.description,
        effectSummary: data.effectSummary,
        manaCost: data.manaCost,
        damageMultiplier: data.damageMultiplier,
        castTimeSeconds: data.castTimeSeconds,
        cooldownSeconds: data.cooldownSeconds,
        durationSeconds: data.durationSeconds,
        tickIntervalSeconds: data.tickIntervalSeconds,
        projectileSpeed: data.projectileSpeed,
        rangePx: data.rangePx,
        radiusPx: data.radiusPx,
        knockbackPx: data.knockbackPx,
        launchDurationSeconds: data.launchDurationSeconds,
        pullStrength: data.pullStrength,
        slowFactor: data.slowFactor,
        slowDurationSeconds: data.slowDurationSeconds,
        hpRestorePerTick: data.hpRestorePerTick,
        manaRestorePerTick: data.manaRestorePerTick,
        speedMultiplier: data.speedMultiplier,
        skillDamageBoostMultiplier: data.skillDamageBoostMultiplier,
        burnDamageMultiplier: data.burnDamageMultiplier,
        burnDurationSeconds: data.burnDurationSeconds,
        projectileCount: data.projectileCount,
      },
      select: { name: true, slotNumber: true },
    });

    revalidatePathwayPaths();

    return {
      ok: true,
      message: `Updated Skill ${updated.slotNumber}: "${updated.name}".`,
    };
  } catch (error) {
    return {
      ok: false,
      error: formatPathwayDbError(error, "Unable to update Pathway skill."),
    };
  }
}

/** Restores all 3 Pathways and 9 skills to their default definitions — GM only. */
export async function resetGmPathwaysAction(): Promise<GmPathwayActionResult> {
  await requireGameMaster();

  const defaults = getDefaultPathwayProfilesList();

  try {
    await prisma.$transaction(async (tx) => {
      for (const profile of defaults) {
        const record = await tx.pathwayProfile.upsert({
          where: { pathway: profile.pathway },
          update: {
            title: profile.title,
            subtitle: profile.subtitle,
            lore: profile.lore,
          },
          create: {
            pathway: profile.pathway,
            title: profile.title,
            subtitle: profile.subtitle,
            lore: profile.lore,
          },
          select: { id: true },
        });

        for (const skill of profile.skills) {
          await tx.pathwaySkill.upsert({
            where: {
              pathway_slotNumber: {
                pathway: skill.pathway,
                slotNumber: skill.slotNumber,
              },
            },
            update: {
              pathwayProfileId: record.id,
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
    });

    revalidatePathwayPaths();

    return {
      ok: true,
      message: "Restored all 3 Pathways and 9 skills to default balance.",
    };
  } catch (error) {
    return {
      ok: false,
      error: formatPathwayDbError(error, "Unable to restore default Pathways."),
    };
  }
}
