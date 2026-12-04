"use server";

import { revalidatePath } from "next/cache";
import { requireGameMaster, requireOwnedSaveSlot } from "@/lib/dal";
import { LEVEL_STAT_GROWTH } from "@/lib/game/mechanics";
import { prisma } from "@/lib/prisma";
import {
  formatFirstGmValidationError,
  type GmSetTestLevelInput,
  gmTestLevelSchema,
  type GmTeleportMapInput,
  gmTeleportMapSchema,
} from "@/lib/validations/gm";

export type GmSetTestLevelResult =
  | {
      ok: true;
      level: number;
      exp: number;
      hp: number;
      maxHp: number;
      mana: number;
      maxMana: number;
      baseAtk: number;
      baseDef: number;
    }
  | { ok: false; error: string };

export type GmTeleportMapResult =
  | { ok: true; currentMap: string }
  | { ok: false; error: string };

/** Sets a save slot's level and scaled base stats for GM in-game testing (e.g. Lv.15 / Lv.20). */
export async function gmSetTestLevelAction(
  input: GmSetTestLevelInput,
): Promise<GmSetTestLevelResult> {
  const user = await requireGameMaster();

  const parsed = gmTestLevelSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const saveSlot = await requireOwnedSaveSlot(parsed.data.saveSlotId, user.id);
  const targetLevel = parsed.data.targetLevel;
  const maxHp = 100 + (targetLevel - 1) * LEVEL_STAT_GROWTH.maxHpPerLevel;
  const maxMana = 60 + (targetLevel - 1) * LEVEL_STAT_GROWTH.maxManaPerLevel;
  const baseAtk = 10 + (targetLevel - 1) * LEVEL_STAT_GROWTH.baseAtkPerLevel;
  const baseDef = 5 + (targetLevel - 1) * LEVEL_STAT_GROWTH.baseDefPerLevel;

  const updated = await prisma.saveSlot.updateMany({
    where: {
      id: saveSlot.id,
      userId: user.id,
    },
    data: {
      level: targetLevel,
      exp: 0,
      hp: maxHp,
      maxHp,
      mana: maxMana,
      maxMana,
      baseAtk,
      baseDef,
    },
  });

  if (updated.count !== 1) {
    return { ok: false, error: "Không thể cập nhật cấp độ test cho Save Slot." };
  }

  await prisma.saveQuest.updateMany({
    where: {
      saveSlotId: saveSlot.id,
      status: "LOCKED",
      quest: {
        type: "SIDE",
        minLevel: { lte: targetLevel },
      },
    },
    data: {
      status: "AVAILABLE",
    },
  });

  revalidatePath(`/play/${saveSlot.id}`);

  return {
    ok: true,
    level: targetLevel,
    exp: 0,
    hp: maxHp,
    maxHp,
    mana: maxMana,
    maxMana,
    baseAtk,
    baseDef,
  };
}

/** Teleports a GM's active save slot directly to any of the 5 world maps. */
export async function gmTeleportMapAction(
  input: GmTeleportMapInput,
): Promise<GmTeleportMapResult> {
  const user = await requireGameMaster();

  const parsed = gmTeleportMapSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const saveSlot = await requireOwnedSaveSlot(parsed.data.saveSlotId, user.id);

  const updated = await prisma.saveSlot.updateMany({
    where: {
      id: saveSlot.id,
      userId: user.id,
    },
    data: {
      currentMap: parsed.data.targetMap,
    },
  });

  if (updated.count !== 1) {
    return { ok: false, error: "Không thể dịch chuyển bản đồ cho Save Slot." };
  }

  revalidatePath(`/play/${saveSlot.id}`);

  return {
    ok: true,
    currentMap: parsed.data.targetMap,
  };
}
