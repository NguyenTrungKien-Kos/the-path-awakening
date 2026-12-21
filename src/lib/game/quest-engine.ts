import { z } from "zod";
import type { PathwayType, QuestStatus, QuestType } from "@/generated/prisma/enums";
import {
  type ActivePathway,
  applyExpGain,
  canAccessFinalQuestMQ7,
  isActivePathway,
  isNewRegionUnlocked,
  type LevelingSnapshot,
  MQ7_MIN_LEVEL,
  NEW_REGION_UNLOCK_LEVEL,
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
  saveSlotId: z.string().trim().min(1, { error: "Missing Save Slot ID." }),
  questCode: z.string().trim().min(1, { error: "Missing quest code." }),
  npcCode: z.string().trim().min(1).optional(),
});

export const reportQuestProgressSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Missing Save Slot ID." }),
  eventKind: z.enum(QUEST_EVENT_KINDS, {
    error: "Invalid quest progress event type.",
  }),
  targetSlug: z.string().trim().min(1, { error: "Missing quest target slug." }),
  mapId: z.string().trim().min(1).optional(),
  amount: z.number().int().min(1).max(20).default(1),
});

export const deliverCrystalToOrinSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Missing Save Slot ID." }),
});

export const completeQuestSchema = z.object({
  saveSlotId: z.string().trim().min(1, { error: "Missing Save Slot ID." }),
  questCode: z.string().trim().min(1, { error: "Missing quest code." }),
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
  return "Invalid quest data.";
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
      error: `Speak with the assigned NPC to accept quest ${quest.code}.`,
    };
  }

  if (quest.type === "MAIN" && playerPathway === "NONE") {
    return {
      ok: false,
      error: "Speak with the Village Elder to awaken a Pathway Spark before accepting main quests.",
    };
  }

  if (quest.status === "COMPLETED") {
    return {
      ok: false,
      error: `Quest ${quest.code} has already been completed.`,
    };
  }

  if (quest.status === "IN_PROGRESS" || quest.status === "READY_TO_TURN_IN") {
    return {
      ok: false,
      error: `Quest ${quest.code} is already in progress.`,
    };
  }

  if (quest.prerequisiteQuestCode) {
    const prereq = allQuests.find((q) => q.code === quest.prerequisiteQuestCode);
    if (!prereq || prereq.status !== "COMPLETED") {
      return {
        ok: false,
        error: `Complete quest ${quest.prerequisiteQuestCode} before unlocking ${quest.code}.`,
      };
    }
  }

  if (quest.code === "MQ7") {
    const mq7Gate = canAccessFinalQuestMQ7(playerLevel, true);
    if (!mq7Gate.allowed) {
      return {
        ok: false,
        error: mq7Gate.reason ?? `Reach at least Level ${MQ7_MIN_LEVEL} to accept MQ7.`,
      };
    }
  } else if (quest.type === "SIDE" && playerLevel < quest.minLevel) {
    return {
      ok: false,
      error: `Reach at least Level ${quest.minLevel} to accept side quest ${quest.code}.`,
    };
  }

  if (quest.status !== "AVAILABLE" && !(quest.code === "MQ7" && playerLevel >= MQ7_MIN_LEVEL)) {
    return {
      ok: false,
      error: `Quest ${quest.code} is not unlocked yet.`,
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

  if (quest.targetMap && event.mapId && quest.targetMap !== event.mapId) {
    return false;
  }

  // MQ6: Interacting with Sacred Spring (`sacred-spring`) in south_late_night fills the flask
  if (
    quest.code === "MQ6" &&
    event.kind === "INTERACT" &&
    event.targetSlug === "sacred-spring"
  ) {
    return true;
  }

  const acceptedSlugs = quest.targetSlug
    .split(",")
    .map((slug) => slug.trim())
    .filter(Boolean);
  if (!acceptedSlugs.includes(event.targetSlug)) {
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
 * Note: `MQ3` intentionally preserves `phantomite-crystal` for `MQ4` (Village Elder & Orin) and `MQ6`.
 */
export function getTurnInConsumedItems(
  questCode: string,
): Array<{ itemSlug: string; quantity: number }> {
  if (questCode === "MQ2") {
    return [{ itemSlug: "forest-herb", quantity: 50 }];
  }
  if (questCode === "MQ4") {
    return [{ itemSlug: "iron-wood", quantity: 100 }];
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
 * Returns whether an `INTERACT`, `COLLECT`, or `KILL` quest event should also grant an item into `SaveInventory`.
 * - `MQ2`: 1 `forest-herb` per slain `green-slime` or `spider` in `east_late_night` (only while `MQ2` is `IN_PROGRESS`).
 * - `MQ3`: 1 `phantomite-crystal` when defeating the 50th `corrupted-goblin` in `west_late_night`.
 * - `MQ4`: 1 `iron-wood` per slain `green-slime` or `spider` in `east_late_night` (only while `MQ4` is `IN_PROGRESS`).
 */
export function getGrantedItemFromQuestEvent(
  quests: readonly QuestStateSnapshot[],
  event: QuestProgressEvent,
): { itemSlug: string; quantity: number } | null {
  const delta = Math.max(1, Math.floor(event.amount ?? 1));

  for (const quest of quests) {
    if (quest.status !== "IN_PROGRESS" || !doesQuestMatchEvent(quest, event)) {
      continue;
    }

    if (quest.code === "MQ2") {
      const gained = Math.min(Math.max(0, quest.targetCount - quest.progress), delta);
      if (gained > 0) {
        return { itemSlug: "forest-herb", quantity: gained };
      }
      continue;
    }

    if (quest.code === "MQ3") {
      const nextProgress = Math.min(quest.targetCount, quest.progress + delta);
      if (quest.progress < quest.targetCount && nextProgress >= quest.targetCount) {
        return { itemSlug: "phantomite-crystal", quantity: 1 };
      }
      continue;
    }

    if (quest.code === "MQ4") {
      const gained = Math.min(Math.max(0, quest.targetCount - quest.progress), delta);
      if (gained > 0) {
        return { itemSlug: "iron-wood", quantity: gained };
      }
      continue;
    }

    if (quest.objectiveType === "COLLECT" && quest.targetSlug) {
      return {
        itemSlug: quest.targetSlug,
        quantity: delta,
      };
    }
  }

  return null;
}

export interface Mq6PathwayForgingPlan {
  purifiedCrystalSlug: "blank-crystal";
  forgedWeaponSlug: "pathway-blade";
  infusedPathway: ActivePathway;
  consumedSlugs: readonly ["sacred-water-flask", "knights-blade", "phantomite-crystal"];
}

/**
 * Validates and builds the MQ6 purification & forging plan:
 * `phantomite-crystal` + `sacred-water-flask` -> `blank-crystal` -> infused with `playerPathway`
 * -> welded onto `knights-blade` to forge `pathway-blade`.
 */
export function resolveMq6PathwayForging(
  playerPathway: PathwayType,
): { ok: true; plan: Mq6PathwayForgingPlan } | { ok: false; error: string } {
  if (!isActivePathway(playerPathway)) {
    return {
      ok: false,
      error: "Awaken a Pathway (Flamus, Aquamus, or Bloomus) before forging the Pathway Blade.",
    };
  }

  return {
    ok: true,
    plan: {
      purifiedCrystalSlug: "blank-crystal",
      forgedWeaponSlug: "pathway-blade",
      infusedPathway: playerPathway,
      consumedSlugs: ["sacred-water-flask", "knights-blade", "phantomite-crystal"],
    },
  };
}

function findUnlockedQuestCodes(
  completedQuestCode: string,
  allQuests: ReadonlyArray<{
    code: string;
    type: QuestType;
    minLevel: number;
    status: QuestStatus;
    prerequisiteQuestCode: string | null;
  }>,
  nextLevel: number,
): string[] {
  const unlockedQuestCodes: string[] = [];
  const mq6Done =
    completedQuestCode === "MQ6" ||
    allQuests.some((q) => q.code === "MQ6" && q.status === "COMPLETED");

  for (const candidate of allQuests) {
    if (candidate.status !== "LOCKED") continue;

    const prereqMatched = candidate.prerequisiteQuestCode === completedQuestCode;
    const isMainFollowUp = candidate.type === "MAIN" && prereqMatched;
    const isLevelUnlockedMq7 =
      candidate.code === "MQ7" && mq6Done && nextLevel >= MQ7_MIN_LEVEL;
    const isLevelUnlockedSide =
      candidate.type === "SIDE" &&
      !candidate.prerequisiteQuestCode &&
      nextLevel >= candidate.minLevel;

    if (isMainFollowUp) {
      if (candidate.code === "MQ7" && nextLevel < MQ7_MIN_LEVEL) {
        continue;
      }
      unlockedQuestCodes.push(candidate.code);
    } else if (isLevelUnlockedMq7 || isLevelUnlockedSide) {
      unlockedQuestCodes.push(candidate.code);
    }
  }

  return unlockedQuestCodes;
}

/**
 * Computes immediate client-side quest status transitions on turn-in using the
 * same unlock and EXP rules as `resolveQuestTurnIn`, so NPC arrows update with zero delay.
 */
export function applyOptimisticQuestCompletion<
  T extends {
    code: string;
    type: QuestType;
    minLevel: number;
    rewardExp: number;
    status: QuestStatus;
  },
>(
  quests: readonly T[],
  completedQuestCode: string,
  player: LevelingSnapshot,
  prerequisiteByCode: Readonly<Record<string, string | null>>,
): { nextQuests: T[]; nextLevel: number } {
  const target = quests.find((q) => q.code === completedQuestCode);
  if (!target) {
    return { nextQuests: [...quests], nextLevel: player.level };
  }

  const leveled = applyExpGain(player, target.rewardExp);
  const unlockedCodes = new Set(
    findUnlockedQuestCodes(
      completedQuestCode,
      quests.map((q) => ({
        ...q,
        prerequisiteQuestCode: prerequisiteByCode[q.code] ?? null,
      })),
      leveled.level,
    ),
  );

  const nextQuests = quests.map((q) => {
    if (q.code === completedQuestCode) {
      return { ...q, status: "COMPLETED" as QuestStatus };
    }
    if (unlockedCodes.has(q.code)) {
      return { ...q, status: "AVAILABLE" as QuestStatus };
    }
    return q;
  });

  return { nextQuests, nextLevel: leveled.level };
}

/**
 * Resolves quest completion rewards, level-up growth, world purification (`MQ7`),
 * newly unlocked follow-up quests, and Level 20 new-region milestone messages.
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
      forgedWeapon: {
        slug: "pathway-blade";
        infusedPathway: ActivePathway;
        purifiedCrystalSlug: "blank-crystal";
      } | null;
      newRegionUnlocked: boolean;
      newRegionMessage: string | null;
    }
  | { ok: false; error: string } {
  if (npcCode && quest.turnInNpcCode !== npcCode) {
    return {
      ok: false,
      error: `Return to the assigned NPC to turn in quest ${quest.code}.`,
    };
  }

  if (quest.status === "COMPLETED") {
    return {
      ok: false,
      error: `Quest ${quest.code} has already been completed.`,
    };
  }

  if (quest.status !== "READY_TO_TURN_IN" || quest.progress < quest.targetCount) {
    return {
      ok: false,
      error: `Quest ${quest.code} objectives are not complete yet (${quest.progress}/${quest.targetCount}).`,
    };
  }

  let forgedWeapon: {
    slug: "pathway-blade";
    infusedPathway: ActivePathway;
    purifiedCrystalSlug: "blank-crystal";
  } | null = null;

  if (quest.code === "MQ6") {
    const forgeCheck = resolveMq6PathwayForging(player.pathway);
    if (!forgeCheck.ok) {
      return forgeCheck;
    }
    forgedWeapon = {
      slug: forgeCheck.plan.forgedWeaponSlug,
      infusedPathway: forgeCheck.plan.infusedPathway,
      purifiedCrystalSlug: forgeCheck.plan.purifiedCrystalSlug,
    };
  }

  if (quest.code === "MQ7") {
    const mq6 = allQuests.find((q) => q.code === "MQ6");
    const mq7Gate = canAccessFinalQuestMQ7(player.level, mq6?.status === "COMPLETED");
    if (!mq7Gate.allowed) {
      return {
        ok: false,
        error:
          mq7Gate.reason ??
          `Reach at least Level ${MQ7_MIN_LEVEL} to complete MQ7.`,
      };
    }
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

  const unlockedQuestCodes = findUnlockedQuestCodes(
    quest.code,
    allQuests,
    nextPlayer.level,
  );

  const newRegionUnlocked = isNewRegionUnlocked(
    nextPlayer.level,
    nextPlayer.isWorldPurified,
  );
  let newRegionMessage: string | null = null;
  if (quest.code === "MQ7") {
    newRegionMessage = newRegionUnlocked
      ? `Awesome! You reached Level ${NEW_REGION_UNLOCK_LEVEL}+ and defeated Warlordz — the next region beyond Shivering Candle is now open!`
      : `The Eternal Torch is burning red with Flamus fire again! Reach Level ${NEW_REGION_UNLOCK_LEVEL} to unlock the next region.`;
  }

  return {
    ok: true,
    nextPlayer,
    levelsGained: leveled.levelsGained,
    unlockedQuestCodes,
    rewardItems: quest.rewardItems,
    consumedItems: getTurnInConsumedItems(quest.code),
    forgedWeapon,
    newRegionUnlocked,
    newRegionMessage,
  };
}
