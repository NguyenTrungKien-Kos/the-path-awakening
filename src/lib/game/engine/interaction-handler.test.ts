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

    // Ruined Watchpost & Temple Gate Eternal Torch in redesigned west_late_night
    const west = world.mapsById.west_late_night;
    const watchpost = west.questObjects.find((o) => o.objectCode === "guard-post-ruin")!;
    const gateTorch = west.eternalTorches.find((t) => t.torchId === "temple-gate-torch")!;

    const ruinTarget = findNearestInteractable(
      west,
      watchpost.x,
      watchpost.y,
      14,
      14,
      makeQuests({ MQ3: { status: "IN_PROGRESS" } }),
      emptyCollected,
      false,
    );
    expect(ruinTarget?.kind).toBe("quest-object");
    if (ruinTarget?.kind === "quest-object") {
      expect(ruinTarget.objectCode).toBe("guard-post-ruin");
    }

    const torchTarget = findNearestInteractable(
      west,
      gateTorch.x,
      gateTorch.y,
      14,
      14,
      makeQuests({ MQ3: { status: "IN_PROGRESS" } }),
      emptyCollected,
      false,
    );
    expect(torchTarget?.kind).toBe("eternal-torch");
    if (torchTarget?.kind === "eternal-torch") {
      expect(torchTarget.torchId).toBe("temple-gate-torch");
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
});
