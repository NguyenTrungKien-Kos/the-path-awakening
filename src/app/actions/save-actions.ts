"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  buildSaveDeletionSnapshot,
  completeIntroCutsceneSchema,
  DEFAULT_SPAWN_MAP,
  deleteSaveSlotSchema,
  determineInitialQuestStatus,
  formatFirstSaveValidationError,
  STARTER_WEAPON_SLUG,
  startSaveSlotSchema,
} from "@/lib/validations/save";

export type StartSaveSlotResult =
  | { ok: true; saveSlotId: string; alreadyExists: boolean }
  | { ok: false; error: string };

export type CompleteIntroCutsceneResult =
  | { ok: true; saveSlotId: string; characterName: string }
  | { ok: false; error: string };

export type DeleteSaveSlotResult =
  | { ok: true; deletedSlotNumber: number }
  | { ok: false; error: string };

/**
 * Creates a new Save Slot (`1..5`) for the authenticated user, grants the starter
 * `rusty-sword` in `SaveInventory`, and initializes `SaveQuest` rows.
 */
export async function startSaveSlotAction(input: {
  slotNumber: number;
}): Promise<StartSaveSlotResult> {
  const user = await requireUser();

  const parsed = startSaveSlotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstSaveValidationError(parsed.error),
    };
  }

  const { slotNumber } = parsed.data;

  const outcome = await prisma.$transaction(async (tx) => {
    const existing = await tx.saveSlot.findUnique({
      where: {
        userId_slotNumber: {
          userId: user.id,
          slotNumber,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return {
        saveSlotId: existing.id,
        alreadyExists: true,
      };
    }

    const created = await tx.saveSlot.create({
      data: {
        userId: user.id,
        slotNumber,
        characterName: "",
        pathway: "NONE",
        currentMap: DEFAULT_SPAWN_MAP,
        hasCompletedIntro: false,
      },
      select: { id: true },
    });

    const starterWeapon = await tx.item.findUnique({
      where: { slug: STARTER_WEAPON_SLUG },
      select: { id: true },
    });

    if (starterWeapon) {
      await tx.saveInventory.create({
        data: {
          saveSlotId: created.id,
          itemId: starterWeapon.id,
          quantity: 1,
          isEquipped: true,
          slotIndex: 0,
          infusedPathway: "NONE",
        },
      });
    }

    const catalogQuests = await tx.quest.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        type: true,
        minLevel: true,
        prerequisiteQuestCode: true,
      },
    });

    if (catalogQuests.length > 0) {
      await tx.saveQuest.createMany({
        data: catalogQuests.map((quest) => ({
          saveSlotId: created.id,
          questId: quest.id,
          status: determineInitialQuestStatus(quest),
          progress: 0,
        })),
      });
    }

    return {
      saveSlotId: created.id,
      alreadyExists: false,
    };
  });

  revalidatePath("/saves");

  return {
    ok: true,
    saveSlotId: outcome.saveSlotId,
    alreadyExists: outcome.alreadyExists,
  };
}

/**
 * Locks the character name once at the end of the Intro Cutscene.
 * Enforces `{ id, userId, hasCompletedIntro: false }` via `updateMany` + `count === 1`.
 */
export async function completeIntroCutsceneAction(input: {
  saveSlotId: string;
  characterName: string;
}): Promise<CompleteIntroCutsceneResult> {
  const user = await requireUser();

  const parsed = completeIntroCutsceneSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstSaveValidationError(parsed.error),
    };
  }

  const { saveSlotId, characterName } = parsed.data;

  const updated = await prisma.saveSlot.updateMany({
    where: {
      id: saveSlotId,
      userId: user.id,
      hasCompletedIntro: false,
    },
    data: {
      characterName,
      hasCompletedIntro: true,
    },
  });

  if (updated.count !== 1) {
    const existing = await prisma.saveSlot.findFirst({
      where: {
        id: saveSlotId,
        userId: user.id,
      },
      select: { hasCompletedIntro: true },
    });

    if (existing?.hasCompletedIntro) {
      return {
        ok: false,
        error: "Nhân vật này đã hoàn tất Intro Cutscene và không thể đổi tên.",
      };
    }

    return {
      ok: false,
      error: "Không tìm thấy Save Slot thuộc tài khoản của bạn.",
    };
  }

  revalidatePath("/saves");
  revalidatePath(`/play/${saveSlotId}`);

  return {
    ok: true,
    saveSlotId,
    characterName,
  };
}

/**
 * Deletes a user's Save Slot inside a transaction after recording a full snapshot
 * in `SaveDeletionLog` for Game Master inspection.
 */
export async function deleteSaveSlotAction(input: {
  saveSlotId: string;
}): Promise<DeleteSaveSlotResult> {
  const user = await requireUser();

  const parsed = deleteSaveSlotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstSaveValidationError(parsed.error),
    };
  }

  const { saveSlotId } = parsed.data;

  const result = await prisma.$transaction(async (tx) => {
    const saveSlot = await tx.saveSlot.findFirst({
      where: {
        id: saveSlotId,
        userId: user.id,
      },
      include: {
        inventories: {
          include: {
            item: {
              select: {
                slug: true,
                name: true,
                type: true,
              },
            },
          },
        },
        quests: {
          include: {
            quest: {
              select: {
                code: true,
                title: true,
                type: true,
              },
            },
          },
        },
      },
    });

    if (!saveSlot) {
      return { found: false as const };
    }

    const snapshot = buildSaveDeletionSnapshot(saveSlot);

    await tx.saveDeletionLog.create({
      data: {
        userId: user.id,
        slotNumber: saveSlot.slotNumber,
        characterName: saveSlot.characterName || "(Chưa đặt tên)",
        pathway: saveSlot.pathway,
        level: saveSlot.level,
        coin: saveSlot.coin,
        title: saveSlot.title,
        snapshotJson: snapshot,
      },
    });

    const deleted = await tx.saveSlot.deleteMany({
      where: {
        id: saveSlotId,
        userId: user.id,
      },
    });

    if (deleted.count !== 1) {
      throw new Error("Failed to delete save slot after recording deletion log");
    }

    return {
      found: true as const,
      slotNumber: saveSlot.slotNumber,
    };
  });

  if (!result.found) {
    return {
      ok: false,
      error: "Không tìm thấy Save Slot thuộc tài khoản của bạn.",
    };
  }

  revalidatePath("/saves");
  revalidatePath("/gm");

  return {
    ok: true,
    deletedSlotNumber: result.slotNumber,
  };
}
