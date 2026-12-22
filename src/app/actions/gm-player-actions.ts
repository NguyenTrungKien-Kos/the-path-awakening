"use server";

import { revalidatePath } from "next/cache";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  formatFirstGmValidationError,
  gmDeletePlayerAccountSchema,
  type GmDeletePlayerAccountInput,
  gmDeletePlayerSaveSchema,
  type GmDeletePlayerSaveInput,
} from "@/lib/validations/gm";
import {
  buildSaveDeletionSnapshot,
  formatSaveRomanLabel,
} from "@/lib/validations/save";

export type GmDeletePlayerSaveResult =
  | { ok: true; saveSlotId: string; message: string }
  | { ok: false; error: string };

export type GmDeletePlayerAccountResult =
  | { ok: true; userId: string; message: string }
  | { ok: false; error: string };

/**
 * Deletes a specific Save Slot on behalf of a Game Master after recording a full
 * character snapshot in `SaveDeletionLog`.
 */
export async function gmDeletePlayerSaveAction(
  input: GmDeletePlayerSaveInput,
): Promise<GmDeletePlayerSaveResult> {
  await requireGameMaster();

  const parsed = gmDeletePlayerSaveSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const { saveSlotId } = parsed.data;

  const outcome = await prisma.$transaction(async (tx) => {
    const saveSlot = await tx.saveSlot.findUnique({
      where: { id: saveSlotId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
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
        userId: saveSlot.userId,
        slotNumber: saveSlot.slotNumber,
        characterName: saveSlot.characterName || "(Unnamed)",
        pathway: saveSlot.pathway,
        level: saveSlot.level,
        coin: saveSlot.coin,
        title: saveSlot.title,
        snapshotJson: snapshot,
      },
    });

    const deleted = await tx.saveSlot.deleteMany({
      where: {
        id: saveSlot.id,
        userId: saveSlot.userId,
      },
    });

    if (deleted.count !== 1) {
      throw new Error("Failed to delete Save Slot after recording deletion log.");
    }

    return {
      found: true as const,
      saveSlotId: saveSlot.id,
      slotNumber: saveSlot.slotNumber,
      characterName: saveSlot.characterName || "Intro",
      ownerEmail: saveSlot.user.email,
    };
  });

  if (!outcome.found) {
    return {
      ok: false,
      error: "Save Slot not found.",
    };
  }

  revalidatePath("/gm/players");
  revalidatePath("/gm");
  revalidatePath("/saves");

  return {
    ok: true,
    saveSlotId: outcome.saveSlotId,
    message: `Deleted ${formatSaveRomanLabel(outcome.slotNumber)} (${outcome.characterName}) of ${outcome.ownerEmail} and recorded snapshot in SaveDeletionLog.`,
  };
}

/**
 * Permanently deletes a `PLAYER` account and all cascaded records (`Session`,
 * `Account`, `SaveSlot`, `SaveDeletionLog`). Blocks self-deletion and any
 * `GAME_MASTER` account deletion, and requires matching `confirmEmail`.
 */
export async function gmDeletePlayerAccountAction(
  input: GmDeletePlayerAccountInput,
): Promise<GmDeletePlayerAccountResult> {
  const gmUser = await requireGameMaster();

  const parsed = gmDeletePlayerAccountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const { userId, confirmEmail } = parsed.data;

  if (userId === gmUser.id) {
    return {
      ok: false,
      error: "You cannot delete your own Game Master account.",
    };
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
    },
  });

  if (!targetUser) {
    return {
      ok: false,
      error: "Player account not found.",
    };
  }

  if (targetUser.role === "GAME_MASTER") {
    return {
      ok: false,
      error: "Game Master accounts cannot be deleted.",
    };
  }

  if (confirmEmail.trim().toLowerCase() !== targetUser.email.toLowerCase()) {
    return {
      ok: false,
      error: "Confirmation email does not match the selected account.",
    };
  }

  const deleted = await prisma.user.deleteMany({
    where: {
      id: targetUser.id,
      role: { not: "GAME_MASTER" },
    },
  });

  if (deleted.count !== 1) {
    return {
      ok: false,
      error: "Unable to delete this account right now.",
    };
  }

  revalidatePath("/gm/players");
  revalidatePath("/gm");

  return {
    ok: true,
    userId: targetUser.id,
    message: `Deleted player account ${targetUser.email}.`,
  };
}
