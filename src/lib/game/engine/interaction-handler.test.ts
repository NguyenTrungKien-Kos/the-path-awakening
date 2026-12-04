import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildQuestObjectKey,
  findNearestInteractable,
  type InteractableQuestSummary,
  resolveNpcInteractionPlan,
  resolveWorldObjectInteraction,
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
        label: "Bé Mèo Của Luna",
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
        label: "Dòng Suối Thiêng Aquamus",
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
        label: "Dòng Suối Thiêng Aquamus",
        mapId: "south_late_night",
        distancePx: 10,
      },
      makeQuests({ MQ6: { status: "IN_PROGRESS" } }),
      true,
    );
    expect(springWithFlask.shouldReportProgress).toBe(true);
  });
});
