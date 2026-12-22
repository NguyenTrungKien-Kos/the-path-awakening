import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildQuestObjectKey,
  findNearestInteractable,
  type InteractableQuestSummary,
  isQuestObjectHidden,
  resolveNpcInteractionPlan,
  resolveQuestArrowNpcCode,
  resolveUnlockedMapIds,
  resolveWorldObjectInteraction,
  shouldHideEastLateNightMonsters,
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

    // Active MQ1 luna-cat in east_late_night
    const east = world.mapsById.east_late_night;
    const catObj = east.questObjects.find((o) => o.objectCode === "luna-cat")!;
    const activeQuests = makeQuests({ MQ1: { status: "IN_PROGRESS", progress: 0 } });

    const catTarget = findNearestInteractable(
      east,
      catObj.x,
      catObj.y,
      14,
      14,
      activeQuests,
      new Set(),
      false,
    );
    expect(catTarget?.kind).toBe("quest-object");
    if (catTarget?.kind === "quest-object") {
      expect(catTarget.objectCode).toBe("luna-cat");
      expect(catTarget.questCode).toBe("MQ1");
    }

    // Once collected, the same quest object node is skipped
    const collected = new Set([
      buildQuestObjectKey(east.id, catObj.objectCode, catObj.x, catObj.y),
    ]);
    const afterCollect = findNearestInteractable(
      east,
      catObj.x,
      catObj.y,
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

  it("handles world object [E] interactions for luna-cat and sacred-spring", () => {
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

    // Sacred river [E] prompt only appears during active MQ6 across the riverbank
    const world = loadWorld();
    const south = world.mapsById.south_late_night;
    const riverObj = south.questObjects.find((o) => o.objectCode === "sacred-spring")!;
    for (const status of ["LOCKED", "AVAILABLE", "READY_TO_TURN_IN", "COMPLETED"] as const) {
      expect(
        findNearestInteractable(
          south,
          riverObj.x + riverObj.width / 2,
          riverObj.y,
          14,
          14,
          makeQuests({ MQ6: { status } }),
          new Set(),
          false,
        ),
      ).toBeNull();
    }

    for (const testX of [riverObj.x + 8, riverObj.x + riverObj.width / 2, riverObj.x + riverObj.width - 16]) {
      const riverTarget = findNearestInteractable(
        south,
        testX,
        riverObj.y,
        14,
        14,
        makeQuests({ MQ6: { status: "IN_PROGRESS" } }),
        new Set(),
        false,
      );
      expect(riverTarget?.kind).toBe("quest-object");
      if (riverTarget?.kind === "quest-object") {
        expect(riverTarget.objectCode).toBe("sacred-spring");
      }
    }
  });

  it("shows at most one red quest arrow at a time following Pathway -> MQ1..MQ7, plus READY_TO_TURN_IN side quests", () => {
    const allNpcs = ["elder", "luna", "bloomer", "gareth", "orin"] as const;
    const countArrows = (
      pathway: "NONE" | "FLAMUS",
      quests: readonly InteractableQuestSummary[],
      level: number,
    ) =>
      allNpcs.filter((npc) =>
        shouldShowNpcQuestArrow(npc, pathway, quests, level),
      ).length;

    // 1. Before Pathway awakening: ONLY Elder shows arrow, even when SQ1 is AVAILABLE on Gareth
    const preAwakenQuests = makeQuests({
      MQ1: { status: "AVAILABLE" },
      SQ1: { status: "AVAILABLE" },
    });
    expect(resolveQuestArrowNpcCode("NONE", preAwakenQuests, 1)).toBe("elder");
    expect(countArrows("NONE", preAwakenQuests, 1)).toBe(1);
    expect(shouldShowNpcQuestArrow("gareth", "NONE", preAwakenQuests, 1)).toBe(false);

    // 2. After awakening: ONLY Luna shows arrow for AVAILABLE MQ1 (unaccepted SQ1 does not show)
    expect(resolveQuestArrowNpcCode("FLAMUS", preAwakenQuests, 1)).toBe("luna");
    expect(countArrows("FLAMUS", preAwakenQuests, 1)).toBe(1);

    // 3. Accepting MQ1 & SQ1 hides all arrows while IN_PROGRESS
    const inProgressQuests = makeQuests({
      MQ1: { status: "IN_PROGRESS" },
      SQ1: { status: "IN_PROGRESS" },
    });
    expect(resolveQuestArrowNpcCode("FLAMUS", inProgressQuests, 1)).toBeNull();
    expect(countArrows("FLAMUS", inProgressQuests, 1)).toBe(0);

    // 4. Player-accepted SIDE quest READY_TO_TURN_IN shows arrow on turnInNpcCode when no MAIN quest needs attention
    const sideTurnInWhileMainInProgress = makeQuests({
      MQ1: { status: "IN_PROGRESS" },
      SQ1: {
        giverNpcCode: "gareth",
        turnInNpcCode: "orin",
        status: "READY_TO_TURN_IN",
        progress: 5,
      },
    });
    expect(
      resolveQuestArrowNpcCode("FLAMUS", sideTurnInWhileMainInProgress, 1),
    ).toBe("orin");
    expect(countArrows("FLAMUS", sideTurnInWhileMainInProgress, 1)).toBe(1);

    // 5. MAIN quest AVAILABLE/READY_TO_TURN_IN takes priority over unaccepted SQs & side turn-ins
    const mainOverSide = makeQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "AVAILABLE" },
      SQ1: { status: "READY_TO_TURN_IN", progress: 5 },
      SQ2: { status: "AVAILABLE" },
      SQ3: { status: "AVAILABLE" },
    });
    expect(resolveQuestArrowNpcCode("FLAMUS", mainOverSide, 6)).toBe("bloomer");
    expect(countArrows("FLAMUS", mainOverSide, 6)).toBe(1);

    // 6. MQ7 arrow stays hidden below Lv.15 and appears ONLY on Elder at Lv.15+ after MQ6
    const mq7WaitQuests = makeQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ6: { status: "COMPLETED", progress: 1 },
      MQ7: { status: "LOCKED" },
      SQ3: { status: "AVAILABLE" },
    });
    expect(resolveQuestArrowNpcCode("FLAMUS", mq7WaitQuests, 14)).toBeNull();
    expect(resolveQuestArrowNpcCode("FLAMUS", mq7WaitQuests, 15)).toBe("elder");
    expect(countArrows("FLAMUS", mq7WaitQuests, 15)).toBe(1);
  });

  it("permanently hides Luna's Cat in east_late_night once MQ1 is READY_TO_TURN_IN or COMPLETED", () => {
    const world = loadWorld();
    const east = world.mapsById.east_late_night;
    const lunaCat = east.questObjects.find((o) => o.objectCode === "luna-cat")!;
    const emptyCollected = new Set<string>();

    expect(
      isQuestObjectHidden(
        east.id,
        lunaCat.objectCode,
        lunaCat.questCode,
        lunaCat.x,
        lunaCat.y,
        makeQuests({ MQ1: { status: "LOCKED" } }),
        emptyCollected,
      ),
    ).toBe(false);

    expect(
      isQuestObjectHidden(
        east.id,
        lunaCat.objectCode,
        lunaCat.questCode,
        lunaCat.x,
        lunaCat.y,
        makeQuests({ MQ1: { status: "AVAILABLE" } }),
        emptyCollected,
      ),
    ).toBe(false);

    expect(
      isQuestObjectHidden(
        east.id,
        lunaCat.objectCode,
        lunaCat.questCode,
        lunaCat.x,
        lunaCat.y,
        makeQuests({ MQ1: { status: "IN_PROGRESS" } }),
        emptyCollected,
      ),
    ).toBe(false);

    expect(
      isQuestObjectHidden(
        east.id,
        lunaCat.objectCode,
        lunaCat.questCode,
        lunaCat.x,
        lunaCat.y,
        makeQuests({ MQ1: { status: "READY_TO_TURN_IN", progress: 1 } }),
        emptyCollected,
      ),
    ).toBe(true);

    expect(
      isQuestObjectHidden(
        east.id,
        lunaCat.objectCode,
        lunaCat.questCode,
        lunaCat.x,
        lunaCat.y,
        makeQuests({ MQ1: { status: "COMPLETED", progress: 1 } }),
        emptyCollected,
      ),
    ).toBe(true);

    expect(
      findNearestInteractable(
        east,
        lunaCat.x,
        lunaCat.y,
        14,
        14,
        makeQuests({ MQ1: { status: "COMPLETED", progress: 1 } }),
        emptyCollected,
        false,
      ),
    ).toBeNull();

    // Ruined Watchpost & Temple Gate Torch removed from west_late_night; Ancient Temple Altar Eternal Torch remains
    const west = world.mapsById.west_late_night;
    expect(west.questObjects).toHaveLength(0);
    expect(west.eternalTorches).toHaveLength(0);

    const temple = world.mapsById.ancient_temple;
    const altarTorch = temple.eternalTorches.find((t) => t.torchId === "eternal-torch-altar")!;
    const torchTarget = findNearestInteractable(
      temple,
      altarTorch.x,
      altarTorch.y,
      14,
      14,
      makeQuests({ MQ7: { status: "IN_PROGRESS" } }),
      emptyCollected,
      false,
    );
    expect(torchTarget?.kind).toBe("eternal-torch");
    if (torchTarget?.kind === "eternal-torch") {
      expect(torchTarget.torchId).toBe("eternal-torch-altar");
    }
  });

  it("hides east_late_night monsters and boss whenever MQ1 is present and not yet COMPLETED", () => {
    expect(shouldHideEastLateNightMonsters(undefined)).toBe(false);
    expect(shouldHideEastLateNightMonsters([])).toBe(false);
    expect(
      shouldHideEastLateNightMonsters([{ code: "SQ1", status: "IN_PROGRESS" }]),
    ).toBe(false);

    expect(
      shouldHideEastLateNightMonsters(makeQuests({ MQ1: { status: "LOCKED" } })),
    ).toBe(true);
    expect(
      shouldHideEastLateNightMonsters(makeQuests({ MQ1: { status: "AVAILABLE" } })),
    ).toBe(true);
    expect(
      shouldHideEastLateNightMonsters(makeQuests({ MQ1: { status: "IN_PROGRESS" } })),
    ).toBe(true);
    expect(
      shouldHideEastLateNightMonsters(
        makeQuests({ MQ1: { status: "READY_TO_TURN_IN", progress: 1 } }),
      ),
    ).toBe(true);
    expect(
      shouldHideEastLateNightMonsters(
        makeQuests({ MQ1: { status: "COMPLETED", progress: 1 } }),
      ),
    ).toBe(false);
  });

  it("progressively unlocks maps only when a quest targeting that map has started (IN_PROGRESS/READY_TO_TURN_IN/COMPLETED)", () => {
    expect(resolveUnlockedMapIds(undefined)).toBeNull();
    expect(resolveUnlockedMapIds([])).toBeNull();

    // New player: MQ1 AVAILABLE (not accepted yet) and SQ1 AVAILABLE -> only shivering_candle is unlocked
    const initialSet = resolveUnlockedMapIds(
      makeQuests({
        MQ1: { status: "AVAILABLE" },
        SQ1: { status: "AVAILABLE" },
      }),
    );
    expect(Array.from(initialSet ?? [])).toEqual(["shivering_candle"]);

    // Accepting MQ1 -> unlocks east_late_night
    const afterAcceptMq1 = resolveUnlockedMapIds(
      makeQuests({
        MQ1: { status: "IN_PROGRESS" },
        SQ1: { status: "AVAILABLE" },
      }),
    );
    expect(afterAcceptMq1?.has("shivering_candle")).toBe(true);
    expect(afterAcceptMq1?.has("east_late_night")).toBe(true);
    expect(afterAcceptMq1?.has("west_late_night")).toBe(false);
    expect(afterAcceptMq1?.has("south_late_night")).toBe(false);
    expect(afterAcceptMq1?.has("ancient_temple")).toBe(false);

    // Completing MQ1 & MQ2, accepting MQ3 -> keeps east_late_night and unlocks west_late_night
    const afterAcceptMq3 = resolveUnlockedMapIds(
      makeQuests({
        MQ1: { status: "COMPLETED", progress: 1 },
        MQ2: { status: "COMPLETED", progress: 50 },
        MQ3: { status: "IN_PROGRESS" },
      }),
    );
    expect(afterAcceptMq3?.has("east_late_night")).toBe(true);
    expect(afterAcceptMq3?.has("west_late_night")).toBe(true);
    expect(afterAcceptMq3?.has("south_late_night")).toBe(false);
    expect(afterAcceptMq3?.has("ancient_temple")).toBe(false);

    // Accepting MQ6 -> unlocks south_late_night
    const afterAcceptMq6 = resolveUnlockedMapIds(
      makeQuests({
        MQ1: { status: "COMPLETED", progress: 1 },
        MQ3: { status: "COMPLETED", progress: 50 },
        MQ6: { status: "IN_PROGRESS" },
      }),
    );
    expect(afterAcceptMq6?.has("south_late_night")).toBe(true);
    expect(afterAcceptMq6?.has("ancient_temple")).toBe(false);

    // Accepting SQ4 or MQ7 -> unlocks ancient_temple; also respects explicit targetMap on custom quests
    const customQuests: InteractableQuestSummary[] = [
      ...makeQuests({ SQ4: { status: "IN_PROGRESS" } }),
      {
        code: "SQ_CUSTOM",
        type: "SIDE",
        giverNpcCode: "orin",
        turnInNpcCode: "orin",
        minLevel: 1,
        targetMap: "south_late_night",
        status: "READY_TO_TURN_IN",
        progress: 1,
        targetCount: 1,
      },
    ];
    const afterAcceptSq4 = resolveUnlockedMapIds(customQuests);
    expect(afterAcceptSq4?.has("ancient_temple")).toBe(true);
    expect(afterAcceptSq4?.has("south_late_night")).toBe(true);
  });
});
