import { z } from "zod";
import type { PathwayType, QuestStatus, QuestType } from "@/generated/prisma/enums";

export const SAVE_SLOT_NUMBERS = [1, 2, 3, 4, 5] as const;

export const SAVE_ROMAN_LABELS: Record<number, string> = {
  1: "Save I",
  2: "Save II",
  3: "Save III",
  4: "Save IV",
  5: "Save V",
};

export const STARTER_WEAPON_SLUG = "rusty-sword";
export const DEFAULT_SPAWN_MAP = "shivering_candle";

export const MAP_DISPLAY_NAMES: Record<string, string> = {
  shivering_candle: "Shivering Candle",
  east_late_night: "East Late-Night Woods",
  west_late_night: "West Late-Night Woods",
  south_late_night: "South Late-Night Woods",
  ancient_temple: "Ancient Temple",
};

export const startSaveSlotSchema = z.object({
  slotNumber: z.coerce
    .number()
    .int({ error: "Save slot number must be an integer." })
    .min(1, { error: "Save slot must be between 1 and 5." })
    .max(5, { error: "Save slot must be between 1 and 5." }),
});

export const completeIntroCutsceneSchema = z.object({
  saveSlotId: z
    .string()
    .trim()
    .min(1, { error: "Missing Save Slot ID." }),
  characterName: z
    .string()
    .trim()
    .min(2, { error: "Character name must be at least 2 characters." })
    .max(24, { error: "Character name must be at most 24 characters." })
    .regex(/^[\p{L}\p{N} _-]+$/u, {
      error: "Character name may only contain letters, numbers, spaces, '-' or '_'.",
    }),
});

export const deleteSaveSlotSchema = z.object({
  saveSlotId: z
    .string()
    .trim()
    .min(1, { error: "Missing Save Slot ID to delete." }),
});

export type StartSaveSlotInput = z.infer<typeof startSaveSlotSchema>;
export type CompleteIntroCutsceneInput = z.infer<typeof completeIntroCutsceneSchema>;
export type DeleteSaveSlotInput = z.infer<typeof deleteSaveSlotSchema>;

export function formatSaveRomanLabel(slotNumber: number): string {
  return SAVE_ROMAN_LABELS[slotNumber] ?? `Save ${slotNumber}`;
}

export function formatMapDisplayName(mapId: string): string {
  return MAP_DISPLAY_NAMES[mapId] ?? mapId;
}

export function formatPlayTime(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function formatFirstSaveValidationError(error: z.ZodError): string {
  const flattened = z.flattenError(error);
  if (flattened.formErrors[0]) {
    return flattened.formErrors[0];
  }
  const fieldErrors = flattened.fieldErrors as Record<
    string,
    string[] | undefined
  >;
  for (const messages of Object.values(fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0 && messages[0]) {
      return messages[0];
    }
  }
  return "Invalid Save Slot data.";
}

/**
 * Determines initial quest status when creating a brand new Lv.1 save slot (`Pathway = NONE`).
 * `MAIN` quests remain `LOCKED` until Pathway awakening unlocks `MQ1`.
 * Level-1 `SIDE` quests with no prerequisite start `AVAILABLE`.
 */
export function determineInitialQuestStatus(quest: {
  type: QuestType;
  minLevel: number;
  prerequisiteQuestCode: string | null;
}): QuestStatus {
  if (
    quest.type === "SIDE" &&
    quest.minLevel <= 1 &&
    !quest.prerequisiteQuestCode
  ) {
    return "AVAILABLE";
  }
  return "LOCKED";
}

export interface SaveSnapshotSource {
  id: string;
  slotNumber: number;
  characterName: string;
  pathway: PathwayType;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  baseAtk: number;
  baseDef: number;
  coin: number;
  currentMap: string;
  posX: number;
  posY: number;
  hasCompletedIntro: boolean;
  isWorldPurified: boolean;
  title: string | null;
  playTimeSeconds: number;
  inventories: Array<{
    quantity: number;
    isEquipped: boolean;
    slotIndex: number | null;
    infusedPathway: PathwayType;
    item: {
      slug: string;
      name: string;
      type: string;
    };
  }>;
  quests: Array<{
    status: QuestStatus;
    progress: number;
    completedAt: Date | null;
    quest: {
      code: string;
      title: string;
      type: QuestType;
    };
  }>;
}

/** Builds a JSON-serializable snapshot preserved inside `SaveDeletionLog.snapshotJson`. */
export function buildSaveDeletionSnapshot(saveSlot: SaveSnapshotSource) {
  return {
    saveSlotId: saveSlot.id,
    slotNumber: saveSlot.slotNumber,
    characterName: saveSlot.characterName,
    pathway: saveSlot.pathway,
    level: saveSlot.level,
    exp: saveSlot.exp,
    hp: saveSlot.hp,
    maxHp: saveSlot.maxHp,
    mana: saveSlot.mana,
    maxMana: saveSlot.maxMana,
    baseAtk: saveSlot.baseAtk,
    baseDef: saveSlot.baseDef,
    coin: saveSlot.coin,
    currentMap: saveSlot.currentMap,
    posX: saveSlot.posX,
    posY: saveSlot.posY,
    hasCompletedIntro: saveSlot.hasCompletedIntro,
    isWorldPurified: saveSlot.isWorldPurified,
    title: saveSlot.title,
    playTimeSeconds: saveSlot.playTimeSeconds,
    inventories: saveSlot.inventories.map((inv) => ({
      itemSlug: inv.item.slug,
      itemName: inv.item.name,
      itemType: inv.item.type,
      quantity: inv.quantity,
      isEquipped: inv.isEquipped,
      slotIndex: inv.slotIndex,
      infusedPathway: inv.infusedPathway,
    })),
    quests: saveSlot.quests.map((sq) => ({
      questCode: sq.quest.code,
      questTitle: sq.quest.title,
      questType: sq.quest.type,
      status: sq.status,
      progress: sq.progress,
      completedAt: sq.completedAt ? sq.completedAt.toISOString() : null,
    })),
  };
}
