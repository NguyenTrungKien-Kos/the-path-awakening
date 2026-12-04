import { z } from "zod";
import type { PathwayType, QuestStatus, QuestType } from "@/generated/prisma/enums";
import {
  applyExpGain,
  canAccessFinalQuestMQ7,
  type LevelingSnapshot,
  MQ7_MIN_LEVEL,
} from "@/lib/game/mechanics";
import type { QuestRewardItemEntry } from "@/lib/game/seed-catalog";

export const QUEST_EVENT_KINDS = [
  "INTERACT",
  "COLLECT",
  "KILL",
  "DEFEAT_BOSS",
] as const;

export type QuestEventKind = (typeof QUEST_EVENT_KINDS)[number];

export interface QuestStateSnapshot {
  code: string;
  type: QuestType;
  title: string;
  giverNpcCode: string;
  turnInNpcCode: string;
  minLevel: number;
  prerequisiteQuestCode: string | null;
  objectiveType: string;
  targetSlug: string | null;
  targetCount: number;
  targetMap: string | null;
  rewardCoin: number;
  rewardExp: number;
  rewardTitle: string | null;
  rewardItems: readonly QuestRewardItemEntry[];
  status: QuestStatus;
  progress: number;
}

export interface QuestProgressEvent {
  kind: QuestEventKind;
  targetSlug: string;
  mapId?: string;
  amount?: number;
}

export interface QuestPlayerSnapshot extends LevelingSnapshot {
  pathway: PathwayType;
  coin: number;
  title: string | null;
  isWorldPurified: boolean;
}

export const acceptQuestSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Thiếu mã Save Slot." }),
  questCode: z.string().trim().min(1, { error: "Thiếu mã nhiệm vụ." }),
  npcCode: z.string().trim().min(1).optional(),
});

export const reportQuestProgressSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Thiếu mã Save Slot." }),
  eventKind: z.enum(QUEST_EVENT_KINDS, {
    error: "Loại tiến trình nhiệm vụ không hợp lệ.",
  }),
  targetSlug: z.string().trim().min(1, { error: "Thiếu mã mục tiêu nhiệm vụ." }),
  mapId: z.string().trim().min(1).optional(),
  amount: z.number().int().min(1).max(20).default(1),
});

export const deliverCrystalToOrinSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Thiếu mã Save Slot." }),
});

export const completeQuestSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Thiếu mã Save Slot." }),
  questCode: z.string().trim().min(1, { error: "Thiếu mã nhiệm vụ." }),
  npcCode: z.string().trim().min(1).optional(),
});

export type AcceptQuestInput = z.infer<typeof acceptQuestSchema>;
export type ReportQuestProgressInput = z.input<typeof reportQuestProgressSchema>;
export type DeliverCrystalToOrinInput = z.infer<typeof deliverCrystalToOrinSchema>;
export type CompleteQuestInput = z.infer<typeof completeQuestSchema>;

/**
 * Extracts the first human-readable Zod 4 validation error using `z.flattenError()`.
 */
export function formatFirstQuestValidationError(error: z.ZodError): string {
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
  return "Dữ liệu nhiệm vụ không hợp lệ.";
}

/**
 * Safely parses `Quest.rewardItemsJson` into typed item reward entries.
 */
export function parseRewardItemsJson(raw: unknown): QuestRewardItemEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: QuestRewardItemEntry[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "itemSlug" in item &&
      "quantity" in item &&
      typeof item.itemSlug === "string" &&
      typeof item.quantity === "number" &&
      item.quantity > 0
    ) {
      entries.push({
        itemSlug: item.itemSlug,
        quantity: Math.floor(item.quantity),
      });
    }
  }
  return entries;
}

/**
 * Validates whether the player can accept `quest` given pathway, prerequisites, and level gates.
 */
export function validateAcceptQuest(
  quest: QuestStateSnapshot,
  allQuests: readonly QuestStateSnapshot[],
  playerLevel: number,
  playerPathway: PathwayType,
  npcCode?: string,
): { ok: true } | { ok: false; error: string } {
  if (npcCode && quest.giverNpcCode !== npcCode) {
    return {
      ok: false,
      error: `Hãy gặp đúng NPC phụ trách để nhận nhiệm vụ ${quest.code}.`,
    };
  }

  if (quest.type === "MAIN" && playerPathway === "NONE") {
    return {
      ok: false,
      error: "Hãy nói chuyện với Già Làng để thức tỉnh Pathway Spark trước khi nhận nhiệm vụ chính.",
    };
  }

  if (quest.status === "COMPLETED") {
    return {
      ok: false,
      error: `Nhiệm vụ ${quest.code} đã hoàn thành trước đó.`,
    };
  }

  if (quest.status === "IN_PROGRESS" || quest.status === "READY_TO_TURN_IN") {
    return {
      ok: false,
      error: `Nhiệm vụ ${quest.code} đang được thực hiện.`,
    };
  }

  if (quest.prerequisiteQuestCode) {
    const prereq = allQuests.find((q) => q.code === quest.prerequisiteQuestCode);
    if (!prereq || prereq.status !== "COMPLETED") {
      return {
        ok: false,
        error: `Cần hoàn thành nhiệm vụ ${quest.prerequisiteQuestCode} trước khi mở ${quest.code}.`,
      };
    }
  }

  if (quest.code === "MQ7") {
    const mq7Gate = canAccessFinalQuestMQ7(playerLevel, true);
    if (!mq7Gate.allowed) {
      return {
        ok: false,
        error: mq7Gate.reason ?? `Cần đạt tối thiểu Level ${MQ7_MIN_LEVEL} để nhận MQ7.`,
      };
    }
  } else if (quest.type === "SIDE" && playerLevel < quest.minLevel) {
    return {
      ok: false,
      error: `Cần đạt tối thiểu Cấp ${quest.minLevel} để nhận nhiệm vụ phụ ${quest.code}.`,
    };
  }

  if (quest.status !== "AVAILABLE" && !(quest.code === "MQ7" && playerLevel >= MQ7_MIN_LEVEL)) {
    return {
      ok: false,
      error: `Nhiệm vụ ${quest.code} hiện chưa được mở khóa.`,
    };
  }

  return { ok: true };
}

function doesQuestMatchEvent(
  quest: QuestStateSnapshot,
  event: QuestProgressEvent,
): boolean {
  if (quest.status !== "IN_PROGRESS" || !quest.targetSlug) {
    return false;
  }

  if (quest.targetSlug !== event.targetSlug) {
    return false;
  }

  if (quest.targetMap && event.mapId && quest.targetMap !== event.mapId) {
    return false;
  }

  if (quest.objectiveType === "INTERACT") {
    return event.kind === "INTERACT";
  }

  if (quest.objectiveType === "COLLECT") {
    return event.kind === "COLLECT" || event.kind === "INTERACT";
  }

  if (quest.objectiveType === "KILL") {
    return event.kind === "KILL";
  }

  if (quest.objectiveType === "DEFEAT_BOSS") {
    return event.kind === "DEFEAT_BOSS" || event.kind === "KILL";
  }

  return false;
}

/**
 * Applies a gameplay progression event (interact, collect, kill, boss defeat)
 * across all active `IN_PROGRESS` quests and promotes completed objectives to `READY_TO_TURN_IN`.
 */
export function applyQuestProgressEvent(
  quests: readonly QuestStateSnapshot[],
  event: QuestProgressEvent,
): {
  nextQuests: QuestStateSnapshot[];
  updatedQuests: QuestStateSnapshot[];
} {
  const delta = Math.max(1, Math.floor(event.amount ?? 1));
  const updatedQuests: QuestStateSnapshot[] = [];

  const nextQuests = quests.map((quest) => {
    if (!doesQuestMatchEvent(quest, event)) {
      return quest;
    }

    const nextProgress = Math.min(quest.targetCount, quest.progress + delta);
    const nextStatus: QuestStatus =
      nextProgress >= quest.targetCount ? "READY_TO_TURN_IN" : "IN_PROGRESS";

    if (nextProgress === quest.progress && nextStatus === quest.status) {
      return quest;
    }

    const updated: QuestStateSnapshot = {
      ...quest,
      progress: nextProgress,
      status: nextStatus,
    };
    updatedQuests.push(updated);
    return updated;
  });

  return { nextQuests, updatedQuests };
}

/**
 * Returns inventory items to consume when turning in a quest.
 * Note: `MQ3` intentionally preserves `phantomite-crystal` for `MQ4` (Già Làng & Orin) and `MQ6`.
 */
export function getTurnInConsumedItems(
  questCode: string,
): Array<{ itemSlug: string; quantity: number }> {
  if (questCode === "MQ2") {
    return [{ itemSlug: "forest-herb", quantity: 4 }];
  }
  if (questCode === "MQ4") {
    return [{ itemSlug: "iron-wood", quantity: 5 }];
  }
  if (questCode === "MQ6") {
    return [
      { itemSlug: "sacred-water-flask", quantity: 1 },
      { itemSlug: "knights-blade", quantity: 1 },
    ];
  }
  return [];
}

/**
 * Returns whether an `INTERACT` or `COLLECT` event should also grant a collectable item into `SaveInventory`.
 */
export function getGrantedItemFromQuestEvent(
  quests: readonly QuestStateSnapshot[],
  event: QuestProgressEvent,
): { itemSlug: string; quantity: number } | null {
  const matched = quests.find(
    (q) =>
      q.status === "IN_PROGRESS" &&
      q.objectiveType === "COLLECT" &&
      doesQuestMatchEvent(q, event),
  );
  if (!matched || !matched.targetSlug) {
    return null;
  }

  return {
    itemSlug: matched.targetSlug,
    quantity: Math.max(1, Math.floor(event.amount ?? 1)),
  };
}

/**
 * Resolves quest completion rewards, level-up growth, world purification (`MQ7`),
 * and newly unlocked follow-up quests.
 */
export function resolveQuestTurnIn(
  quest: QuestStateSnapshot,
  allQuests: readonly QuestStateSnapshot[],
  player: QuestPlayerSnapshot,
  npcCode?: string,
):
  | {
      ok: true;
      nextPlayer: QuestPlayerSnapshot;
      levelsGained: number;
      unlockedQuestCodes: string[];
      rewardItems: readonly QuestRewardItemEntry[];
      consumedItems: Array<{ itemSlug: string; quantity: number }>;
    }
  | { ok: false; error: string } {
  if (npcCode && quest.turnInNpcCode !== npcCode) {
    return {
      ok: false,
      error: `Hãy quay lại gặp đúng NPC để trả nhiệm vụ ${quest.code}.`,
    };
  }

  if (quest.status === "COMPLETED") {
    return {
      ok: false,
      error: `Nhiệm vụ ${quest.code} đã được hoàn thành trước đó.`,
    };
  }

  if (quest.status !== "READY_TO_TURN_IN" || quest.progress < quest.targetCount) {
    return {
      ok: false,
      error: `Chưa hoàn thành mục tiêu của nhiệm vụ ${quest.code} (${quest.progress}/${quest.targetCount}).`,
    };
  }

  const leveled = applyExpGain(player, quest.rewardExp);
  const nextPlayer: QuestPlayerSnapshot = {
    pathway: player.pathway,
    level: leveled.level,
    exp: leveled.exp,
    hp: leveled.hp,
    maxHp: leveled.maxHp,
    mana: leveled.mana,
    maxMana: leveled.maxMana,
    baseAtk: leveled.baseAtk,
    baseDef: leveled.baseDef,
    coin: player.coin + quest.rewardCoin,
    title: quest.rewardTitle ?? player.title,
    isWorldPurified: quest.code === "MQ7" ? true : player.isWorldPurified,
  };

  const unlockedQuestCodes: string[] = [];
  for (const candidate of allQuests) {
    if (candidate.status !== "LOCKED") continue;

    const prereqMatched = candidate.prerequisiteQuestCode === quest.code;
    const isMainFollowUp = candidate.type === "MAIN" && prereqMatched;
    const isLevelUnlockedSide =
      candidate.type === "SIDE" &&
      !candidate.prerequisiteQuestCode &&
      nextPlayer.level >= candidate.minLevel;

    if (isMainFollowUp) {
      if (candidate.code === "MQ7" && nextPlayer.level < MQ7_MIN_LEVEL) {
        continue;
      }
      unlockedQuestCodes.push(candidate.code);
    } else if (isLevelUnlockedSide) {
      unlockedQuestCodes.push(candidate.code);
    }
  }

  return {
    ok: true,
    nextPlayer,
    levelsGained: leveled.levelsGained,
    unlockedQuestCodes,
    rewardItems: quest.rewardItems,
    consumedItems: getTurnInConsumedItems(quest.code),
  };
}
