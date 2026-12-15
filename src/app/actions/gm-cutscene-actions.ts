"use server";

import { revalidatePath } from "next/cache";
import { requireGameMaster } from "@/lib/dal";
import { INTRO_CUTSCENE_SLIDES } from "@/lib/game/cutscene-slides";
import { prisma } from "@/lib/prisma";
import {
  type CreateGmCutsceneSlideInput,
  createGmCutsceneSlideSchema,
  type DeleteGmCutsceneSlideInput,
  deleteGmCutsceneSlideSchema,
  formatFirstGmValidationError,
  type MoveGmCutsceneSlideInput,
  moveGmCutsceneSlideSchema,
  type UpdateGmCutsceneSlideInput,
  updateGmCutsceneSlideSchema,
} from "@/lib/validations/gm";

export type GmCutsceneActionResult =
  | { ok: true; slideId?: string; message: string }
  | { ok: false; error: string };

function revalidateCutscenePaths() {
  revalidatePath("/gm/cutscene");
  revalidatePath("/play", "layout");
}

/** Creates a new Intro Cutscene slide appended to the end of the sequence (GM only). */
export async function createGmCutsceneSlideAction(
  input: CreateGmCutsceneSlideInput,
): Promise<GmCutsceneActionResult> {
  await requireGameMaster();

  const parsed = createGmCutsceneSlideSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;

  const created = await prisma.$transaction(async (tx) => {
    const lastSlide = await tx.cutsceneSlide.findFirst({
      orderBy: { stepOrder: "desc" },
      select: { stepOrder: true },
    });

    const nextStepOrder = (lastSlide?.stepOrder ?? 0) + 1;

    return tx.cutsceneSlide.create({
      data: {
        stepOrder: nextStepOrder,
        title: data.title,
        narration: data.narration,
        useExternalImage: data.useExternalImage,
        artworkKey: data.artworkKey,
        externalImagePath: data.useExternalImage ? data.externalImagePath : "",
        caption: "",
      },
      select: { id: true, title: true, stepOrder: true },
    });
  });

  revalidateCutscenePaths();

  return {
    ok: true,
    slideId: created.id,
    message: `Added Slide #${created.stepOrder}: "${created.title}".`,
  };
}

/** Updates an existing Intro Cutscene slide's image, title, and narration (GM only). */
export async function updateGmCutsceneSlideAction(
  input: UpdateGmCutsceneSlideInput,
): Promise<GmCutsceneActionResult> {
  await requireGameMaster();

  const parsed = updateGmCutsceneSlideSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const data = parsed.data;
  const existing = await prisma.cutsceneSlide.findUnique({
    where: { id: data.id },
    select: { id: true },
  });

  if (!existing) {
    return {
      ok: false,
      error: "Cutscene slide not found.",
    };
  }

  const updated = await prisma.cutsceneSlide.update({
    where: { id: existing.id },
    data: {
      title: data.title,
      narration: data.narration,
      useExternalImage: data.useExternalImage,
      artworkKey: data.artworkKey,
      externalImagePath: data.useExternalImage ? data.externalImagePath : "",
    },
    select: { id: true, title: true, stepOrder: true },
  });

  revalidateCutscenePaths();

  return {
    ok: true,
    slideId: updated.id,
    message: `Updated Slide #${updated.stepOrder}: "${updated.title}".`,
  };
}

/** Deletes an Intro Cutscene slide (keeping at least 1 slide) and re-numbers remaining slides (GM only). */
export async function deleteGmCutsceneSlideAction(
  input: DeleteGmCutsceneSlideInput,
): Promise<GmCutsceneActionResult> {
  await requireGameMaster();

  const parsed = deleteGmCutsceneSlideSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const result = await prisma.$transaction(async (tx) => {
    const allSlides = await tx.cutsceneSlide.findMany({
      orderBy: { stepOrder: "asc" },
      select: { id: true, title: true, stepOrder: true },
    });

    const target = allSlides.find((s) => s.id === parsed.data.id);
    if (!target) {
      return {
        ok: false as const,
        error: "Cutscene slide not found for deletion.",
      };
    }

    if (allSlides.length <= 1) {
      return {
        ok: false as const,
        error: "Cannot delete the last remaining Intro Cutscene slide.",
      };
    }

    const deleted = await tx.cutsceneSlide.deleteMany({
      where: { id: target.id },
    });

    if (deleted.count !== 1) {
      return {
        ok: false as const,
        error: "Unable to delete this slide right now.",
      };
    }

    const remaining = allSlides.filter((s) => s.id !== target.id);
    for (let i = 0; i < remaining.length; i += 1) {
      const slide = remaining[i]!;
      const desiredOrder = i + 1;
      if (slide.stepOrder !== desiredOrder) {
        await tx.cutsceneSlide.update({
          where: { id: slide.id },
          data: { stepOrder: -(i + 1000) },
        });
      }
    }
    for (let i = 0; i < remaining.length; i += 1) {
      const slide = remaining[i]!;
      const desiredOrder = i + 1;
      if (slide.stepOrder !== desiredOrder) {
        await tx.cutsceneSlide.update({
          where: { id: slide.id },
          data: { stepOrder: desiredOrder },
        });
      }
    }

    return {
      ok: true as const,
      slideId: target.id,
      message: `Deleted slide "${target.title}".`,
    };
  });

  if (!result.ok) {
    return result;
  }

  revalidateCutscenePaths();
  return result;
}

/** Moves an Intro Cutscene slide up or down in playback order (GM only). */
export async function moveGmCutsceneSlideAction(
  input: MoveGmCutsceneSlideInput,
): Promise<GmCutsceneActionResult> {
  await requireGameMaster();

  const parsed = moveGmCutsceneSlideSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: formatFirstGmValidationError(parsed.error),
    };
  }

  const { id, direction } = parsed.data;

  const result = await prisma.$transaction(async (tx) => {
    const slides = await tx.cutsceneSlide.findMany({
      orderBy: { stepOrder: "asc" },
      select: { id: true, title: true, stepOrder: true },
    });

    const index = slides.findIndex((s) => s.id === id);
    if (index === -1) {
      return { ok: false as const, error: "Cutscene slide not found." };
    }

    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= slides.length) {
      return {
        ok: false as const,
        error: "Slide is already at the boundary.",
      };
    }

    const current = slides[index]!;
    const neighbor = slides[swapIndex]!;

    await tx.cutsceneSlide.update({
      where: { id: current.id },
      data: { stepOrder: -9999 },
    });
    await tx.cutsceneSlide.update({
      where: { id: neighbor.id },
      data: { stepOrder: current.stepOrder },
    });
    await tx.cutsceneSlide.update({
      where: { id: current.id },
      data: { stepOrder: neighbor.stepOrder },
    });

    return {
      ok: true as const,
      slideId: current.id,
      message: `Moved "${current.title}" to Slide #${neighbor.stepOrder}.`,
    };
  });

  if (!result.ok) {
    return result;
  }

  revalidateCutscenePaths();
  return result;
}

/** Restores the original 6 story Intro Cutscene slides (GM only). */
export async function resetGmCutsceneSlidesAction(): Promise<GmCutsceneActionResult> {
  await requireGameMaster();

  await prisma.$transaction(async (tx) => {
    await tx.cutsceneSlide.deleteMany({});
    await tx.cutsceneSlide.createMany({
      data: INTRO_CUTSCENE_SLIDES.map((slide) => ({
        stepOrder: slide.stepNumber,
        artworkKey: slide.artworkKey,
        externalImagePath: slide.externalImagePath,
        useExternalImage: slide.useExternalImage,
        title: slide.title,
        narration: slide.narration,
        caption: slide.caption,
      })),
    });
  });

  revalidateCutscenePaths();

  return {
    ok: true,
    message: "Restored the 6 default Intro Cutscene slides.",
  };
}
