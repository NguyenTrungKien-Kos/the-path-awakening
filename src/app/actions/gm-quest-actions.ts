"use server";

import { revalidatePath } from "next/cache";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  type CreateSideQuestInput,
  createSideQuestSchema,
  type DeleteSideQuestInput,
  deleteSideQuestSchema,
  formatFirstGmValidationError,
  type UpdateGmQuestInput,
  updateGmQuestSchema,
} from "@/lib/validations/gm";

export type GmQuestActionResult =
  | { ok: true; questId: string; message: string }
  | { ok: false; error: string };

/** Updates an existing MAIN or SIDE quest's description, level gate, target count, and rewards. */
export async function updateGmQuestAction(
  input: UpdateGmQuestInput,
): Promise<GmQuestActionResult> {
  await requireGameMaster();

  const parsed = updateGmQuestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  const existing = await prisma.quest.findUnique({
    where: { id: data.id },
    select: { id: true, code: true },
  });

  if (!existing) {
    return {
      ok: false,
      error: "Không tìm thấy nhiệm vụ cần cập nhật.",
    };
  }

  const normalizedTitle = data.rewardTitle?.trim() || null;

  const updated = await prisma.quest.update({
    where: { id: data.id },
    data: {
      title: data.title,
      summary: data.summary,
      description: data.description,
      minLevel: data.minLevel,
      targetCount: data.targetCount,
      rewardCoin: data.rewardCoin,
      rewardExp: data.rewardExp,
      rewardTitle: normalizedTitle,
    },
    select: { id: true, code: true },
  });

  revalidatePath("/gm/quests");
  revalidatePath("/gm");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    questId: updated.id,
    message: `Đã cập nhật nhiệm vụ ${updated.code}.`,
  };
}

/** Creates a new SIDE quest and provisions `SaveQuest` rows for existing save slots. */
export async function createSideQuestAction(
  input: CreateSideQuestInput,
): Promise<GmQuestActionResult> {
  await requireGameMaster();

  const parsed = createSideQuestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;

  const duplicate = await prisma.quest.findUnique({
    where: { code: data.code },
    select: { id: true },
  });

  if (duplicate) {
    return {
      ok: false,
      error: `Mã nhiệm vụ "${data.code}" đã tồn tại.`,
    };
  }

  const created = await prisma.$transaction(async (tx) => {
    const lastSideQuest = await tx.quest.findFirst({
      where: { type: "SIDE" },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const nextSortOrder = Math.max(101, (lastSideQuest?.sortOrder ?? 100) + 1);
    const normalizedRewardTitle = data.rewardTitle?.trim() || null;
    const normalizedTargetSlug = data.targetSlug?.trim() || null;
    const normalizedTargetMap = data.targetMap ?? null;

    const quest = await tx.quest.create({
      data: {
        code: data.code,
        sortOrder: nextSortOrder,
        type: "SIDE",
        title: data.title,
        summary: data.summary,
        description: data.description,
        giverNpcCode: data.giverNpcCode,
        turnInNpcCode: data.turnInNpcCode,
        minLevel: data.minLevel,
        prerequisiteQuestCode: null,
        objectiveType: data.objectiveType,
        targetSlug: normalizedTargetSlug,
        targetCount: data.targetCount,
        targetMap: normalizedTargetMap,
        rewardCoin: data.rewardCoin,
        rewardExp: data.rewardExp,
        rewardTitle: normalizedRewardTitle,
      },
      select: { id: true, code: true, minLevel: true },
    });

    const saveSlots = await tx.saveSlot.findMany({
      select: { id: true, level: true },
    });

    if (saveSlots.length > 0) {
      await tx.saveQuest.createMany({
        data: saveSlots.map((slot) => ({
          saveSlotId: slot.id,
          questId: quest.id,
          status: slot.level >= quest.minLevel ? "AVAILABLE" : "LOCKED",
          progress: 0,
        })),
        skipDuplicates: true,
      });
    }

    return quest;
  });

  revalidatePath("/gm/quests");
  revalidatePath("/gm");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    questId: created.id,
    message: `Đã tạo nhiệm vụ phụ ${created.code}.`,
  };
}

/** Deletes a SIDE quest; blocks deletion of MAIN storyline quests. */
export async function deleteSideQuestAction(
  input: DeleteSideQuestInput,
): Promise<GmQuestActionResult> {
  await requireGameMaster();

  const parsed = deleteSideQuestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const existing = await prisma.quest.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, code: true, type: true },
  });

  if (!existing) {
    return {
      ok: false,
      error: "Không tìm thấy nhiệm vụ cần xóa.",
    };
  }

  if (existing.type !== "SIDE") {
    return {
      ok: false,
      error: `Không thể xóa nhiệm vụ chính tuyến ${existing.code} (MAIN).`,
    };
  }

  const deleted = await prisma.quest.deleteMany({
    where: {
      id: existing.id,
      type: "SIDE",
    },
  });

  if (deleted.count !== 1) {
    return {
      ok: false,
      error: "Không thể xóa nhiệm vụ phụ này ở thời điểm hiện tại.",
    };
  }

  revalidatePath("/gm/quests");
  revalidatePath("/gm");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    questId: existing.id,
    message: `Đã xóa nhiệm vụ phụ ${existing.code}.`,
  };
}
