"use server";

import { revalidatePath } from "next/cache";
import { requireGameMaster } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  type CreateGmDialogueInput,
  createGmDialogueSchema,
  type DeleteGmDialogueInput,
  deleteGmDialogueSchema,
  formatFirstGmValidationError,
  GM_NPC_LABELS,
  type UpdateGmDialogueInput,
  updateGmDialogueSchema,
} from "@/lib/validations/gm";

export type GmDialogueActionResult =
  | { ok: true; dialogueId: string; message: string }
  | { ok: false; error: string };

/** Creates a new Visual Novel dialogue line for an NPC and context (Game Master only). */
export async function createGmDialogueAction(
  input: CreateGmDialogueInput,
): Promise<GmDialogueActionResult> {
  await requireGameMaster();

  const parsed = createGmDialogueSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  const duplicate = await prisma.npcDialogue.findUnique({
    where: {
      npcCode_contextKey_stepOrder: {
        npcCode: data.npcCode,
        contextKey: data.contextKey,
        stepOrder: data.stepOrder,
      },
    },
    select: { id: true },
  });

  if (duplicate) {
    return {
      ok: false,
      error: `Bước thoại #${data.stepOrder} cho ngữ cảnh "${data.contextKey}" đã tồn tại.`,
    };
  }

  const created = await prisma.npcDialogue.create({
    data: {
      npcCode: data.npcCode,
      npcName: GM_NPC_LABELS[data.npcCode],
      contextKey: data.contextKey,
      stepOrder: data.stepOrder,
      speaker: data.speaker,
      portraitKey: `portrait-${data.npcCode}`,
      text: data.text,
    },
    select: { id: true, npcName: true, contextKey: true, stepOrder: true },
  });

  revalidatePath("/gm/dialogues");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    dialogueId: created.id,
    message: `Đã thêm thoại #${created.stepOrder} (${created.contextKey}) cho ${created.npcName}.`,
  };
}

/** Updates an existing Visual Novel dialogue line (Game Master only). */
export async function updateGmDialogueAction(
  input: UpdateGmDialogueInput,
): Promise<GmDialogueActionResult> {
  await requireGameMaster();

  const parsed = updateGmDialogueSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  const existing = await prisma.npcDialogue.findUnique({
    where: { id: data.id },
    select: { id: true, npcCode: true, contextKey: true, npcName: true },
  });

  if (!existing) {
    return {
      ok: false,
      error: "Không tìm thấy dòng thoại cần cập nhật.",
    };
  }

  const conflictingStep = await prisma.npcDialogue.findFirst({
    where: {
      npcCode: existing.npcCode,
      contextKey: existing.contextKey,
      stepOrder: data.stepOrder,
      id: { not: existing.id },
    },
    select: { id: true },
  });

  if (conflictingStep) {
    return {
      ok: false,
      error: `Bước thoại #${data.stepOrder} trong ngữ cảnh "${existing.contextKey}" đã tồn tại.`,
    };
  }

  const updated = await prisma.npcDialogue.update({
    where: { id: existing.id },
    data: {
      stepOrder: data.stepOrder,
      speaker: data.speaker,
      text: data.text,
    },
    select: { id: true, stepOrder: true },
  });

  revalidatePath("/gm/dialogues");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    dialogueId: updated.id,
    message: `Đã cập nhật thoại #${updated.stepOrder} của ${existing.npcName}.`,
  };
}

/** Deletes a Visual Novel dialogue line (Game Master only). */
export async function deleteGmDialogueAction(
  input: DeleteGmDialogueInput,
): Promise<GmDialogueActionResult> {
  await requireGameMaster();

  const parsed = deleteGmDialogueSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const deleted = await prisma.npcDialogue.deleteMany({
    where: { id: parsed.data.id },
  });

  if (deleted.count !== 1) {
    return {
      ok: false,
      error: "Không tìm thấy dòng thoại để xóa.",
    };
  }

  revalidatePath("/gm/dialogues");
  revalidatePath("/play", "layout");

  return {
    ok: true,
    dialogueId: parsed.data.id,
    message: "Đã xóa dòng thoại khỏi kịch bản NPC.",
  };
}
