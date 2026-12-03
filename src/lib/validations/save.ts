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
  east_late_night: "Rừng Đông Late-Night",
  west_late_night: "Rừng Tây Late-Night",
  south_late_night: "Rừng Nam Late-Night",
  ancient_temple: "Đền Thờ Cổ",
};

export const startSaveSlotSchema = z.object({
  slotNumber: z.coerce
    .number()
    .int({ error: "Số thứ tự Save Slot phải là số nguyên." })
    .min(1, { error: "Save Slot phải nằm trong khoảng từ 1 đến 5." })
    .max(5, { error: "Save Slot phải nằm trong khoảng từ 1 đến 5." }),
});

export const completeIntroCutsceneSchema = z.object({
  saveSlotId: z
    .string()
    .trim()
    .min(1, { error: "Thiếu mã Save Slot." }),
  characterName: z
    .string()
    .trim()
    .min(2, { error: "Tên nhân vật phải có ít nhất 2 ký tự." })
    .max(24, { error: "Tên nhân vật tối đa 24 ký tự." })
    .regex(/^[\p{L}\p{N} _-]+$/u, {
      error: "Tên nhân vật chỉ được gồm chữ cái, số, khoảng trắng, '-' hoặc '_'.",
    }),
});

export const deleteSaveSlotSchema = z.object({
  saveSlotId: z
    .string()
    .trim()
    .min(1, { error: "Thiếu mã Save Slot cần xóa." }),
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
    return `${hours}g ${minutes}p`;
  }
  return `${minutes}p`;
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
  return "Dữ liệu Save Slot không hợp lệ.";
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
