import {
  type CutsceneSlide,
  INTRO_CUTSCENE_SLIDES,
  isCutsceneArtworkKey,
} from "@/lib/game/cutscene-slides";
import { prisma } from "@/lib/prisma";

interface CutsceneSlideRow {
  id: string;
  stepOrder: number;
  artworkKey: string;
  externalImagePath: string;
  useExternalImage: boolean;
  title: string;
  narration: string;
  caption: string;
}

function mapRowToCutsceneSlide(row: CutsceneSlideRow): CutsceneSlide {
  return {
    id: row.id,
    stepNumber: row.stepOrder,
    artworkKey: isCutsceneArtworkKey(row.artworkKey)
      ? row.artworkKey
      : "pantheon-dawn",
    externalImagePath: row.externalImagePath,
    useExternalImage: row.useExternalImage,
    title: row.title,
    narration: row.narration,
    caption: row.caption,
  };
}

/**
 * Loads Intro Cutscene slides ordered by `stepOrder` for player display,
 * falling back to `INTRO_CUTSCENE_SLIDES` when the database table is empty.
 */
export async function getIntroCutsceneSlides(): Promise<CutsceneSlide[]> {
  const rows = await prisma.cutsceneSlide.findMany({
    orderBy: { stepOrder: "asc" },
    select: {
      id: true,
      stepOrder: true,
      artworkKey: true,
      externalImagePath: true,
      useExternalImage: true,
      title: true,
      narration: true,
      caption: true,
    },
  });

  if (rows.length === 0) {
    return [...INTRO_CUTSCENE_SLIDES];
  }

  return rows.map(mapRowToCutsceneSlide);
}

/**
 * Ensures the `cutscene_slide` table is initialized with the 6 default slides
 * when opened in the GM Console, then returns all slides ordered by `stepOrder`.
 */
export async function getOrSeedGmCutsceneSlides(): Promise<CutsceneSlide[]> {
  const existingCount = await prisma.cutsceneSlide.count();
  if (existingCount === 0) {
    await prisma.cutsceneSlide.createMany({
      data: INTRO_CUTSCENE_SLIDES.map((slide) => ({
        stepOrder: slide.stepNumber,
        artworkKey: slide.artworkKey,
        externalImagePath: slide.externalImagePath,
        useExternalImage: slide.useExternalImage,
        title: slide.title,
        narration: slide.narration,
        caption: slide.caption,
      })),
      skipDuplicates: true,
    });
  }

  const rows = await prisma.cutsceneSlide.findMany({
    orderBy: { stepOrder: "asc" },
    select: {
      id: true,
      stepOrder: true,
      artworkKey: true,
      externalImagePath: true,
      useExternalImage: true,
      title: true,
      narration: true,
      caption: true,
    },
  });

  return rows.map(mapRowToCutsceneSlide);
}
