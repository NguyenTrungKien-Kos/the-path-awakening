import type { PathwayType, QuestStatus } from "@/generated/prisma/enums";
import type { VnDialogueStep } from "@/components/game/vn-dialogue-modal";
import type { ParsedGameMap } from "@/lib/game/maps/ldtk-types";
import { MQ7_MIN_LEVEL } from "@/lib/game/mechanics";

export type NearbyInteractionTarget =
  | {
      kind: "npc";
      npcCode: string;
      displayName: string;
      distancePx: number;
    }
  | {
      kind: "quest-object";
      objectKey: string;
      objectCode: string;
      questCode: string;
      label: string;
      mapId: string;
      distancePx: number;
    }
  | {
      kind: "eternal-torch";
      torchId: string;
      defaultColor: "purple" | "red";
      mapId: string;
      label: string;
      distancePx: number;
    };

export interface InteractableQuestSummary {
  code: string;
  type: "MAIN" | "SIDE";
  giverNpcCode: string;
  turnInNpcCode: string;
  minLevel: number;
  status: QuestStatus;
  progress: number;
  targetCount: number;
}

export type NpcDialogueAction =
  | { type: "NONE" }
  | { type: "OPEN_PATHWAY" }
  | { type: "ACCEPT_QUEST"; questCode: string }
  | { type: "DELIVER_CRYSTAL_ORIN" }
  | { type: "COMPLETE_QUEST"; questCode: string };

export interface NpcInteractionPlan {
  contextKey: string;
  steps: VnDialogueStep[];
  actionOnComplete: NpcDialogueAction;
  completeLabel: string;
}

export interface QuestObjectInteractionOutcome {
  shouldReportProgress: boolean;
  eventKind: "INTERACT";
  targetSlug: string;
  mapId: string;
  consumeObjectNode: boolean;
  feedbackMessage: string;
}

export function buildQuestObjectKey(
  mapId: string,
  objectCode: string,
  x: number,
  y: number,
): string {
  return `${mapId}:${objectCode}:${Math.round(x)},${Math.round(y)}`;
}

/**
 * Returns whether all monsters and the boss in `east_late_night` must be removed
 * from the map until Luna's lost cat quest (`MQ1`) has been turned in (`COMPLETED`).
 * When `quests` is omitted or does not contain `MQ1`, defaults to `false`.
 */
export function shouldHideEastLateNightMonsters(
  quests?: readonly Pick<InteractableQuestSummary, "code" | "status">[],
): boolean {
  if (!quests || quests.length === 0) {
    return false;
  }
  const mq1 = quests.find((quest) => quest.code === "MQ1");
  if (!mq1) {
    return false;
  }
  return mq1.status !== "COMPLETED";
}

/**
 * Returns whether a world QuestObject should be hidden from rendering and interaction
 * (harvested during the current map visit, or permanently resolved like Luna's Cat).
 */
export function isQuestObjectHidden(
  mapId: string,
  objectCode: string,
  questCode: string,
  x: number,
  y: number,
  quests: readonly InteractableQuestSummary[],
  collectedObjectKeys: ReadonlySet<string>,
): boolean {
  const objectKey = buildQuestObjectKey(mapId, objectCode, x, y);
  if (collectedObjectKeys.has(objectKey)) {
    return true;
  }

  if (objectCode === "luna-cat") {
    const matched = quests.find((q) => q.code === (questCode || "MQ1"));
    if (
      matched &&
      (matched.status === "READY_TO_TURN_IN" || matched.status === "COMPLETED")
    ) {
      return true;
    }
  }

  return false;
}

function isQuestObjectActiveForPlayer(
  objectCode: string,
  questCode: string,
  quests: readonly InteractableQuestSummary[],
): boolean {
  const matched = quests.find((q) => q.code === questCode);
  if (!matched) return false;
  if (matched.status === "IN_PROGRESS") return true;
  if (objectCode === "guard-post-ruin" && matched.status === "AVAILABLE") {
    return true;
  }
  return false;
}

/**
 * Finds the nearest `[E]` interactable entity (NPC, active QuestObject, or Eternal Torch)
 * within `maxDistancePx` of the player's bounding box.
 */
export function findNearestInteractable(
  map: ParsedGameMap | undefined,
  playerX: number,
  playerY: number,
  playerWidth: number,
  playerHeight: number,
  quests: readonly InteractableQuestSummary[],
  collectedObjectKeys: ReadonlySet<string>,
  isWorldPurified: boolean,
  maxDistancePx = 36,
): NearbyInteractionTarget | null {
  if (!map) return null;
  const px = playerX + playerWidth / 2;
  const py = playerY + playerHeight / 2;
  const maxSq = maxDistancePx * maxDistancePx;

  let best: NearbyInteractionTarget | null = null;
  let bestDistSq = maxSq;

  for (const npc of map.npcs) {
    const nx = npc.x + 8;
    const ny = npc.y + 8;
    const distSq = (px - nx) ** 2 + (py - ny) ** 2;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      best = {
        kind: "npc",
        npcCode: npc.npcCode,
        displayName: npc.displayName,
        distancePx: Math.sqrt(distSq),
      };
    }
  }

  for (const obj of map.questObjects) {
    if (
      isQuestObjectHidden(
        map.id,
        obj.objectCode,
        obj.questCode,
        obj.x,
        obj.y,
        quests,
        collectedObjectKeys,
      )
    ) {
      continue;
    }
    const objectKey = buildQuestObjectKey(map.id, obj.objectCode, obj.x, obj.y);

    // Prioritize objects whose quest is currently active or guard-post-ruin inspection
    const isActive = isQuestObjectActiveForPlayer(
      obj.objectCode,
      obj.questCode,
      quests,
    );
    if (!isActive && obj.objectCode !== "guard-post-ruin") {
      continue;
    }

    const ox = Math.max(obj.x, Math.min(px, obj.x + obj.width));
    const oy = Math.max(obj.y, Math.min(py, obj.y + obj.height));
    const distSq = (px - ox) ** 2 + (py - oy) ** 2;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      best = {
        kind: "quest-object",
        objectKey,
        objectCode: obj.objectCode,
        questCode: obj.questCode,
        label: obj.label,
        mapId: map.id,
        distancePx: Math.sqrt(distSq),
      };
    }
  }

  for (const torch of map.eternalTorches) {
    const isPurple = torch.defaultColor === "purple" && !isWorldPurified;
    if (!isPurple) continue;

    const tx = torch.x + 8;
    const ty = torch.y + 8;
    const distSq = (px - tx) ** 2 + (py - ty) ** 2;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      best = {
        kind: "eternal-torch",
        torchId: torch.torchId,
        defaultColor: torch.defaultColor,
        mapId: map.id,
        label: "Eternal Torch (Violet Flame)",
        distancePx: Math.sqrt(distSq),
      };
    }
  }

  return best;
}

/**
 * Resolves the Visual Novel dialogue steps and server action to run on dialogue completion
 * when pressing `[E]` on one of the 5 village NPCs (handles `MQ1`–`MQ7`, `SQ1`–`SQ4`, and Pathway awakening).
 */
export function resolveNpcInteractionPlan(
  npcCode: string,
  pathway: PathwayType,
  quests: readonly InteractableQuestSummary[],
  playerLevel: number,
  allDialogues: readonly VnDialogueStep[],
  hasPhantomiteCrystal: boolean,
): NpcInteractionPlan {
  const npcDialogues = allDialogues.filter((d) => d.npcCode === npcCode);
  const pickSteps = (contextKey: string): VnDialogueStep[] =>
    npcDialogues.filter((d) => d.contextKey === contextKey);

  // 1. Pathway awakening with Village Elder
  if (npcCode === "elder" && pathway === "NONE") {
    const intro = pickSteps("intro_greeting");
    if (intro.length > 0) {
      return {
        contextKey: "intro_greeting",
        steps: intro,
        actionOnComplete: { type: "OPEN_PATHWAY" },
        completeLabel: "Choose Pathway Spark",
      };
    }
  }

  // 2. Ready-to-turn-in quest (MAIN first, then SIDE)
  const readyMain = quests.find(
    (q) =>
      q.type === "MAIN" &&
      q.turnInNpcCode === npcCode &&
      q.status === "READY_TO_TURN_IN",
  );
  const readySide = quests.find(
    (q) =>
      q.type === "SIDE" &&
      q.turnInNpcCode === npcCode &&
      q.status === "READY_TO_TURN_IN",
  );
  const readyQuest = readyMain ?? readySide;
  if (readyQuest) {
    const contextKey = `${readyQuest.code.toLowerCase()}_complete`;
    const matched = pickSteps(contextKey);
    const fallbackStep: VnDialogueStep[] =
      matched.length > 0
        ? matched
        : [
            {
              npcCode,
              npcName: npcCode,
              contextKey,
              stepOrder: 1,
              speaker: npcCode,
              portraitKey: `portrait-${npcCode}`,
              text: `Well done! You have completed quest ${readyQuest.code}. Claim your well-earned reward!`,
            },
          ];
    return {
      contextKey,
      steps: fallbackStep,
      actionOnComplete: { type: "COMPLETE_QUEST", questCode: readyQuest.code },
      completeLabel: `Complete ${readyQuest.code}`,
    };
  }

  // 3. Special MQ4 crystal inspection with Orin
  const mq4 = quests.find((q) => q.code === "MQ4");
  if (
    npcCode === "orin" &&
    mq4 &&
    (mq4.status === "IN_PROGRESS" || mq4.status === "READY_TO_TURN_IN") &&
    hasPhantomiteCrystal
  ) {
    const crystalSteps = pickSteps("mq4_crystal_check");
    if (crystalSteps.length > 0) {
      return {
        contextKey: "mq4_crystal_check",
        steps: crystalSteps,
        actionOnComplete: { type: "DELIVER_CRYSTAL_ORIN" },
        completeLabel: "Hand Crystal to Orin",
      };
    }
  }

  // 4. Special MQ7 level gate check with Già Làng
  const mq6 = quests.find((q) => q.code === "MQ6");
  const mq7 = quests.find((q) => q.code === "MQ7");
  if (
    npcCode === "elder" &&
    mq6?.status === "COMPLETED" &&
    mq7 &&
    (mq7.status === "LOCKED" || mq7.status === "AVAILABLE")
  ) {
    if (playerLevel < MQ7_MIN_LEVEL) {
      const lockedSteps = pickSteps("mq7_locked_level");
      if (lockedSteps.length > 0) {
        return {
          contextKey: "mq7_locked_level",
          steps: lockedSteps,
          actionOnComplete: { type: "NONE" },
          completeLabel: "Understood",
        };
      }
    } else {
      const startSteps = pickSteps("mq7_start");
      if (startSteps.length > 0) {
        return {
          contextKey: "mq7_start",
          steps: startSteps,
          actionOnComplete: { type: "ACCEPT_QUEST", questCode: "MQ7" },
          completeLabel: "Accept MQ7",
        };
      }
    }
  }

  // 5. Available MAIN quest from this NPC
  const availableMain = quests.find(
    (q) =>
      q.type === "MAIN" &&
      q.giverNpcCode === npcCode &&
      q.status === "AVAILABLE",
  );
  if (availableMain) {
    const contextKey = `${availableMain.code.toLowerCase()}_start`;
    const matched = pickSteps(contextKey);
    return {
      contextKey,
      steps: matched.length > 0 ? matched : pickSteps("idle"),
      actionOnComplete: { type: "ACCEPT_QUEST", questCode: availableMain.code },
      completeLabel: `Accept ${availableMain.code}`,
    };
  }

  // 6. Available SIDE quest (SQ1–SQ4) from this NPC meeting level requirement
  const availableSide = quests.find(
    (q) =>
      q.type === "SIDE" &&
      q.giverNpcCode === npcCode &&
      q.status === "AVAILABLE" &&
      playerLevel >= q.minLevel,
  );
  if (availableSide) {
    const contextKey = `${availableSide.code.toLowerCase()}_start`;
    const matched = pickSteps(contextKey);
    return {
      contextKey,
      steps:
        matched.length > 0
          ? matched
          : [
              {
                npcCode,
                npcName: npcCode,
                contextKey,
                stepOrder: 1,
                speaker: npcCode,
                portraitKey: `portrait-${npcCode}`,
                text: `Are you ready to take on side quest ${availableSide.code}?`,
              },
            ],
      actionOnComplete: { type: "ACCEPT_QUEST", questCode: availableSide.code },
      completeLabel: `Accept ${availableSide.code}`,
    };
  }

  // 7. In-progress reminder
  const inProgressQuest = quests.find(
    (q) =>
      (q.giverNpcCode === npcCode || q.turnInNpcCode === npcCode) &&
      q.status === "IN_PROGRESS",
  );
  if (inProgressQuest) {
    const contextKey = `${inProgressQuest.code.toLowerCase()}_progress`;
    const matched = pickSteps(contextKey);
    if (matched.length > 0) {
      return {
        contextKey,
        steps: matched,
        actionOnComplete: { type: "NONE" },
        completeLabel: "Continue Journey",
      };
    }
  }

  // 8. Idle fallback
  const idle = pickSteps("idle");
  return {
    contextKey: "idle",
    steps: idle.length > 0 ? idle : npcDialogues.slice(0, 1),
    actionOnComplete: { type: "NONE" },
    completeLabel: "Finish",
  };
}

/**
 * Resolves `[E]` interaction with a world QuestObject or EternalTorch.
 */
export function resolveWorldObjectInteraction(
  target: Exclude<NearbyInteractionTarget, { kind: "npc" }>,
  quests: readonly InteractableQuestSummary[],
  hasEmptyFlask: boolean,
): QuestObjectInteractionOutcome {
  if (target.kind === "eternal-torch") {
    return {
      shouldReportProgress: false,
      eventKind: "INTERACT",
      targetSlug: target.torchId,
      mapId: target.mapId,
      consumeObjectNode: false,
      feedbackMessage:
        "The Eternal Torch burns with eerie Phantomite violet fire! Only by defeating Warlordz (MQ7) can it be purified.",
    };
  }

  const quest = quests.find((q) => q.code === target.questCode);

  if (target.objectCode === "luna-cat") {
    if (quest?.status === "IN_PROGRESS") {
      return {
        shouldReportProgress: true,
        eventKind: "INTERACT",
        targetSlug: "luna-cat",
        mapId: target.mapId,
        consumeObjectNode: true,
        feedbackMessage:
          "Found Luna's Cat! Strange green slime clings to its fur — report back to Luna.",
      };
    }
    return {
      shouldReportProgress: false,
      eventKind: "INTERACT",
      targetSlug: "luna-cat",
      mapId: target.mapId,
      consumeObjectNode: false,
      feedbackMessage: "The cat is trembling in the woods. Accept MQ1 from Luna first.",
    };
  }

  if (target.objectCode === "forest-herb") {
    if (quest?.status === "IN_PROGRESS") {
      return {
        shouldReportProgress: true,
        eventKind: "INTERACT",
        targetSlug: "forest-herb",
        mapId: target.mapId,
        consumeObjectNode: true,
        feedbackMessage: "Gathered 1 Nightwood Herb (MQ2).",
      };
    }
    return {
      shouldReportProgress: false,
      eventKind: "INTERACT",
      targetSlug: "forest-herb",
      mapId: target.mapId,
      consumeObjectNode: false,
      feedbackMessage: "A clump of Nightwood Herbs. Healer Bloomer will need these for MQ2.",
    };
  }

  if (target.objectCode === "guard-post-ruin") {
    return {
      shouldReportProgress: false,
      eventKind: "INTERACT",
      targetSlug: "guard-post-ruin",
      mapId: target.mapId,
      consumeObjectNode: false,
      feedbackMessage:
        "The western watchpost was smashed by Corrupted Goblins! Defeat Goblins to recover a Phantomite Crystal (MQ3).",
    };
  }

  if (target.objectCode === "iron-wood") {
    if (quest?.status === "IN_PROGRESS") {
      return {
        shouldReportProgress: true,
        eventKind: "INTERACT",
        targetSlug: "iron-wood",
        mapId: target.mapId,
        consumeObjectNode: true,
        feedbackMessage: "Collected 1 Ironwood log to fortify Shivering Candle (MQ4).",
      };
    }
    return {
      shouldReportProgress: false,
      eventKind: "INTERACT",
      targetSlug: "iron-wood",
      mapId: target.mapId,
      consumeObjectNode: false,
      feedbackMessage: "Sturdy Ironwood timber. The Village Elder will need it for MQ4.",
    };
  }

  if (target.objectCode === "sacred-spring") {
    if (quest?.status === "IN_PROGRESS") {
      if (!hasEmptyFlask) {
        return {
          shouldReportProgress: false,
          eventKind: "INTERACT",
          targetSlug: "sacred-spring",
          mapId: target.mapId,
          consumeObjectNode: false,
          feedbackMessage:
            "You need the Empty Glass Flask from Blacksmith Orin (MQ6) to draw Sacred Spring water.",
        };
      }
      return {
        shouldReportProgress: true,
        eventKind: "INTERACT",
        targetSlug: "sacred-spring",
        mapId: target.mapId,
        consumeObjectNode: false,
        feedbackMessage:
          "Filled the Sacred Aquamus Spring Flask! Return to Orin's forge to purify the crystal.",
      };
    }
    return {
      shouldReportProgress: false,
      eventKind: "INTERACT",
      targetSlug: "sacred-spring",
      mapId: target.mapId,
      consumeObjectNode: false,
      feedbackMessage: "The Sacred Aquamus Spring glows with pure azure light.",
    };
  }

  return {
    shouldReportProgress: false,
    eventKind: "INTERACT",
    targetSlug: target.objectCode,
    mapId: target.mapId,
    consumeObjectNode: false,
    feedbackMessage: target.label,
  };
}

function isMainQuestAcceptable(
  quest: InteractableQuestSummary,
  mq6Completed: boolean,
  playerLevel: number,
): boolean {
  if (quest.type !== "MAIN") {
    return false;
  }
  if (quest.code === "MQ7") {
    return (
      playerLevel >= MQ7_MIN_LEVEL &&
      (quest.status === "AVAILABLE" ||
        (quest.status === "LOCKED" && mq6Completed))
    );
  }
  return quest.status === "AVAILABLE";
}

/**
 * Resolves the single NPC code that should currently display the red guiding arrow:
 * 1. Village Elder while `pathway === "NONE"` (Pathway Awakening),
 * 2. Active `MAIN` quest `READY_TO_TURN_IN` (`turnInNpcCode`),
 * 3. Next acceptable `MAIN` quest (`giverNpcCode`),
 * 4. Player-accepted `SIDE` quest `READY_TO_TURN_IN` (`turnInNpcCode`) when no main quest needs attention.
 * Never points to unaccepted `SIDE` quests, ensuring at most one arrow exists at any time.
 */
export function resolveQuestArrowNpcCode(
  pathway: PathwayType,
  quests: readonly InteractableQuestSummary[],
  playerLevel: number,
): string | null {
  if (pathway === "NONE") {
    return "elder";
  }

  const readyMain = quests.find(
    (q) => q.type === "MAIN" && q.status === "READY_TO_TURN_IN",
  );
  if (readyMain) {
    return readyMain.turnInNpcCode;
  }

  const mq6Completed = quests.some(
    (q) => q.code === "MQ6" && q.status === "COMPLETED",
  );
  const availableMain = quests.find((q) =>
    isMainQuestAcceptable(q, mq6Completed, playerLevel),
  );
  if (availableMain) {
    return availableMain.giverNpcCode;
  }

  const readySide = quests.find(
    (q) => q.type === "SIDE" && q.status === "READY_TO_TURN_IN",
  );
  if (readySide) {
    return readySide.turnInNpcCode;
  }

  return null;
}

/**
 * Determines whether a specific NPC should display the red guiding arrow overhead.
 */
export function shouldShowNpcQuestArrow(
  npcCode: string,
  pathway: PathwayType,
  quests: readonly InteractableQuestSummary[],
  playerLevel: number,
): boolean {
  return resolveQuestArrowNpcCode(pathway, quests, playerLevel) === npcCode;
}
