import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildQuestObjectKey,
  findNearestInteractable,
  type InteractableQuestSummary,
  resolveNpcInteractionPlan,
  resolveWorldObjectInteraction,
  shouldShowNpcQuestArrow,
} from "@/lib/game/engine/interaction-handler";
import { parseLdtkWorld } from "@/lib/game/maps/ldtk-loader";
import { SEED_QUESTS } from "@/lib/game/seed-catalog";
import { SEED_DIALOGUES } from "@/lib/game/seed-dialogues";

function loadWorld() {
  const filePath = path.resolve(
    process.cwd(),
    "public/assets/maps/world.ldtk.json",
  );
  return parseLdtkWorld(JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown);
}

function makeQuests(
  overrides: Partial<Record<string, Partial<InteractableQuestSummary>>> = {},
): InteractableQuestSummary[] {
  return SEED_QUESTS.map((q) => ({
    code: q.code,
    type: q.type,
    giverNpcCode: q.giverNpcCode,
    turnInNpcCode: q.turnInNpcCode,
    minLevel: q.minLevel,
    status: q.code === "MQ1" ? "AVAILABLE" : "LOCKED",
    progress: 0,
    targetCount: q.targetCount,
    ...overrides[q.code],
  }));
}

describe("interaction-handler ([E] NPCs, QuestObjects, SQ1-SQ4)", () => {
  it("detects nearest NPC in Shivering Candle and active QuestObjects across regions", () => {
    const world = loadWorld();
    const village = world.mapsById.shivering_candle;
    const elder = village.npcs.find((n) => n.npcCode === "elder")!;

    const npcTarget = findNearestInteractable(
      village,
      elder.x,
      elder.y,
      14,
      14,
      makeQuests(),
      new Set(),
      false,
    );
    expect(npcTarget?.kind).toBe("npc");
    if (npcTarget?.kind === "npc") {
      expect(npcTarget.npcCode).toBe("elder");
    }

    // Active MQ2 forest-herb node in east_late_night
    const east = world.mapsById.east_late_night;
    const herbObj = east.questObjects.find((o) => o.objectCode === "forest-herb")!;
    const activeQuests = makeQuests({ MQ2: { status: "IN_PROGRESS", progress: 0 } });

    const herbTarget = findNearestInteractable(
      east,
      herbObj.x,
      herbObj.y,
      14,
      14,
      activeQuests,
      new Set(),
      false,
    );
    expect(herbTarget?.kind).toBe("quest-object");
    if (herbTarget?.kind === "quest-object") {
      expect(herbTarget.objectCode).toBe("forest-herb");
      expect(herbTarget.questCode).toBe("MQ2");
    }

    // Once collected, the same herb node is skipped
    const collected = new Set([
      buildQuestObjectKey(east.id, herbObj.objectCode, herbObj.x, herbObj.y),
    ]);
    const afterCollect = findNearestInteractable(
      east,
      herbObj.x,
      herbObj.y,
      14,
      14,
      activeQuests,
      collected,
      false,
    );
    expect(afterCollect).toBeNull();
  });

  it("routes 5 NPC interactions for MQ1-MQ7, SQ1-SQ4, Orin crystal handoff, and MQ7 Lv.15 gate", () => {
    // 1. Elder Pathway awakening when NONE
    const awakenPlan = resolveNpcInteractionPlan(
      "elder",
      "NONE",
      makeQuests(),
      1,
      SEED_DIALOGUES,
      false,
    );
    expect(awakenPlan.actionOnComplete).toEqual({ type: "OPEN_PATHWAY" });

    // 2. Gareth offers SQ1 when MQ1 is active with Luna and SQ1 is AVAILABLE
    const sq1Plan = resolveNpcInteractionPlan(
      "gareth",
      "FLAMUS",
      makeQuests({
        MQ1: { status: "IN_PROGRESS" },
        SQ1: { status: "AVAILABLE" },
      }),
      1,
      SEED_DIALOGUES,
      false,
    );
    expect(sq1Plan.actionOnComplete).toEqual({
      type: "ACCEPT_QUEST",
      questCode: "SQ1",
    });

    // 3. Orin checks phantomite-crystal during MQ4
    const orinCrystalPlan = resolveNpcInteractionPlan(
      "orin",
      "FLAMUS",
      makeQuests({
        MQ3: { status: "COMPLETED" },
        MQ4: { status: "IN_PROGRESS" },
      }),
      5,
      SEED_DIALOGUES,
      true,
    );
    expect(orinCrystalPlan.actionOnComplete).toEqual({
      type: "DELIVER_CRYSTAL_ORIN",
    });

    // 4. Elder locks MQ7 below Lv.15 and offers MQ7 at Lv.15+
    const mq7LockedPlan = resolveNpcInteractionPlan(
      "elder",
      "FLAMUS",
      makeQuests({
        MQ6: { status: "COMPLETED" },
        MQ7: { status: "LOCKED" },
      }),
      13,
      SEED_DIALOGUES,
      false,
    );
    expect(mq7LockedPlan.contextKey).toBe("mq7_locked_level");
    expect(mq7LockedPlan.actionOnComplete).toEqual({ type: "NONE" });

    const mq7StartPlan = resolveNpcInteractionPlan(
      "elder",
      "FLAMUS",
      makeQuests({
        MQ6: { status: "COMPLETED" },
        MQ7: { status: "AVAILABLE" },
      }),
      15,
      SEED_DIALOGUES,
      false,
    );
    expect(mq7StartPlan.actionOnComplete).toEqual({
      type: "ACCEPT_QUEST",
      questCode: "MQ7",
    });
  });

  it("handles world object [E] interactions for luna-cat, iron-wood, and sacred-spring", () => {
    const catOutcome = resolveWorldObjectInteraction(
      {
        kind: "quest-object",
        objectKey: "east_late_night:luna-cat:208,64",
        objectCode: "luna-cat",
        questCode: "MQ1",
        label: "Luna's Kitten",
        mapId: "east_late_night",
        distancePx: 8,
      },
      makeQuests({ MQ1: { status: "IN_PROGRESS" } }),
      false,
    );
    expect(catOutcome.shouldReportProgress).toBe(true);
    expect(catOutcome.consumeObjectNode).toBe(true);

    // Sacred spring requires empty-flask
    const springNoFlask = resolveWorldObjectInteraction(
      {
        kind: "quest-object",
        objectKey: "south_late_night:sacred-spring:224,272",
        objectCode: "sacred-spring",
        questCode: "MQ6",
        label: "Sacred Aquamus Spring",
        mapId: "south_late_night",
        distancePx: 10,
      },
      makeQuests({ MQ6: { status: "IN_PROGRESS" } }),
      false,
    );
    expect(springNoFlask.shouldReportProgress).toBe(false);

    const springWithFlask = resolveWorldObjectInteraction(
      {
        kind: "quest-object",
        objectKey: "south_late_night:sacred-spring:224,272",
        objectCode: "sacred-spring",
        questCode: "MQ6",
        label: "Sacred Aquamus Spring",
        mapId: "south_late_night",
        distancePx: 10,
      },
      makeQuests({ MQ6: { status: "IN_PROGRESS" } }),
      true,
    );
    expect(springWithFlask.shouldReportProgress).toBe(true);
  });

  it("guides player with red arrows on available quest givers and ready turn-in NPCs across all quests", () => {
    // 1. Before Pathway awakening: Elder shows arrow; Luna does not even if MQ1 were AVAILABLE
    const preAwakenQuests = makeQuests({
      MQ1: { status: "AVAILABLE" },
      SQ1: { status: "AVAILABLE" },
    });
    expect(shouldShowNpcQuestArrow("elder", "NONE", preAwakenQuests, 1)).toBe(true);
    expect(shouldShowNpcQuestArrow("luna", "NONE", preAwakenQuests, 1)).toBe(false);
    expect(shouldShowNpcQuestArrow("gareth", "NONE", preAwakenQuests, 1)).toBe(true);

    // 2. After awakening: Elder loses arrow, Luna gains arrow for AVAILABLE MQ1
    expect(shouldShowNpcQuestArrow("elder", "FLAMUS", preAwakenQuests, 1)).toBe(false);
    expect(shouldShowNpcQuestArrow("luna", "FLAMUS", preAwakenQuests, 1)).toBe(true);

    // 3. Accepting MQ1 & SQ1 removes arrows while IN_PROGRESS
    const inProgressQuests = makeQuests({
      MQ1: { status: "IN_PROGRESS" },
      SQ1: { status: "IN_PROGRESS" },
    });
    expect(shouldShowNpcQuestArrow("luna", "FLAMUS", inProgressQuests, 1)).toBe(false);
    expect(shouldShowNpcQuestArrow("gareth", "FLAMUS", inProgressQuests, 1)).toBe(false);

    // 4. Completing objectives shows arrow on turnInNpcCode (even when giver !== turnIn)
    const crossNpcTurnIn = makeQuests({
      MQ1: { status: "IN_PROGRESS" },
      SQ1: {
        giverNpcCode: "gareth",
        turnInNpcCode: "orin",
        status: "READY_TO_TURN_IN",
        progress: 5,
      },
    });
    expect(shouldShowNpcQuestArrow("gareth", "FLAMUS", crossNpcTurnIn, 1)).toBe(false);
    expect(shouldShowNpcQuestArrow("orin", "FLAMUS", crossNpcTurnIn, 1)).toBe(true);

    // 5. Turning in MQ1 hides Luna arrow and lights up Bloomer for MQ2; Orin lights up for MQ6 & SQ3
    const progressionQuests = makeQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "AVAILABLE" },
      SQ2: { status: "AVAILABLE" },
      SQ3: { status: "AVAILABLE" },
    });
    expect(shouldShowNpcQuestArrow("luna", "FLAMUS", progressionQuests, 3)).toBe(false);
    expect(shouldShowNpcQuestArrow("bloomer", "FLAMUS", progressionQuests, 3)).toBe(true);
    expect(shouldShowNpcQuestArrow("orin", "FLAMUS", progressionQuests, 3)).toBe(false);
    expect(shouldShowNpcQuestArrow("orin", "FLAMUS", progressionQuests, 6)).toBe(true);

    // 6. MQ7 arrow stays hidden below Lv.15 and appears at Lv.15+ after MQ6
    const mq7WaitQuests = makeQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ6: { status: "COMPLETED", progress: 1 },
      MQ7: { status: "LOCKED" },
    });
    expect(shouldShowNpcQuestArrow("elder", "FLAMUS", mq7WaitQuests, 14)).toBe(false);
    expect(shouldShowNpcQuestArrow("elder", "FLAMUS", mq7WaitQuests, 15)).toBe(true);
  });
});
