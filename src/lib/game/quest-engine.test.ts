import { describe, expect, it } from "vitest";
import {
  applyOptimisticQuestCompletion,
  applyQuestProgressEvent,
  getGrantedItemFromQuestEvent,
  getTurnInConsumedItems,
  parseRewardItemsJson,
  type QuestPlayerSnapshot,
  type QuestStateSnapshot,
  resolveMq6PathwayForging,
  resolveQuestTurnIn,
  validateAcceptQuest,
} from "@/lib/game/quest-engine";
import { SEED_QUESTS } from "@/lib/game/seed-catalog";

function buildTestQuests(
  overrides: Partial<Record<string, Partial<QuestStateSnapshot>>> = {},
): QuestStateSnapshot[] {
  return SEED_QUESTS.map((q) => {
    const base: QuestStateSnapshot = {
      code: q.code,
      type: q.type,
      title: q.title,
      giverNpcCode: q.giverNpcCode,
      turnInNpcCode: q.turnInNpcCode,
      minLevel: q.minLevel,
      prerequisiteQuestCode: q.prerequisiteQuestCode,
      objectiveType: q.objectiveType,
      targetSlug: q.targetSlug,
      targetCount: q.targetCount,
      targetMap: q.targetMap,
      rewardCoin: q.rewardCoin,
      rewardExp: q.rewardExp,
      rewardTitle: q.rewardTitle,
      rewardItems: parseRewardItemsJson(q.rewardItemsJson),
      status: q.code === "MQ1" ? "AVAILABLE" : "LOCKED",
      progress: 0,
    };
    return { ...base, ...overrides[q.code] };
  });
}

function makePlayer(
  overrides: Partial<QuestPlayerSnapshot> = {},
): QuestPlayerSnapshot {
  return {
    pathway: "FLAMUS",
    level: 1,
    exp: 0,
    hp: 100,
    maxHp: 100,
    mana: 60,
    maxMana: 60,
    baseAtk: 10,
    baseDef: 5,
    coin: 0,
    title: null,
    isWorldPurified: false,
    ...overrides,
  };
}

describe("Quest Engine (MQ1 - MQ4 progression)", () => {
  it("blocks MAIN quests when Pathway is NONE and unlocks MQ1 -> MQ2 after rescuing Luna's cat", () => {
    const quests = buildTestQuests();
    const mq1 = quests.find((q) => q.code === "MQ1")!;

    expect(
      validateAcceptQuest(mq1, quests, 1, "NONE", "luna").ok,
    ).toBe(false);
    expect(
      validateAcceptQuest(mq1, quests, 1, "FLAMUS", "luna").ok,
    ).toBe(true);

    // Accept MQ1 and interact with luna-cat in east_late_night
    const activeQuests = buildTestQuests({ MQ1: { status: "IN_PROGRESS" } });
    const progressed = applyQuestProgressEvent(activeQuests, {
      kind: "INTERACT",
      targetSlug: "luna-cat",
      mapId: "east_late_night",
    });
    const mq1Ready = progressed.nextQuests.find((q) => q.code === "MQ1")!;
    expect(mq1Ready.progress).toBe(1);
    expect(mq1Ready.status).toBe("READY_TO_TURN_IN");

    const turnIn = resolveQuestTurnIn(
      mq1Ready,
      progressed.nextQuests,
      makePlayer(),
      "luna",
    );
    expect(turnIn.ok).toBe(true);
    if (!turnIn.ok) return;

    expect(turnIn.nextPlayer.coin).toBe(25);
    expect(turnIn.nextPlayer.level).toBe(2);
    expect(turnIn.levelsGained).toBe(1);
    expect(turnIn.unlockedQuestCodes).toContain("MQ2");
  });

  it("progresses MQ2 by defeating 50 Green Slimes or Spiders (1 herb each, only in MQ2) and grants Bloomer potion rewards", () => {
    let quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "IN_PROGRESS", progress: 0 },
    });

    for (let i = 0; i < 50; i += 1) {
      const targetSlug = i % 2 === 0 ? "green-slime" : "spider";
      const grant = getGrantedItemFromQuestEvent(quests, {
        kind: "KILL",
        targetSlug,
        mapId: "east_late_night",
      });
      expect(grant).toEqual({ itemSlug: "forest-herb", quantity: 1 });
      quests = applyQuestProgressEvent(quests, {
        kind: "KILL",
        targetSlug,
        mapId: "east_late_night",
      }).nextQuests;
    }

    const mq2Ready = quests.find((q) => q.code === "MQ2")!;
    expect(mq2Ready.status).toBe("READY_TO_TURN_IN");
    expect(mq2Ready.progress).toBe(50);

    // Extra slime/spider kills after MQ2 is READY_TO_TURN_IN or when only SQ1/SQ2 is active do NOT grant forest-herb
    expect(
      getGrantedItemFromQuestEvent(quests, {
        kind: "KILL",
        targetSlug: "spider",
        mapId: "east_late_night",
      }),
    ).toBeNull();
    expect(
      getGrantedItemFromQuestEvent(
        buildTestQuests({
          MQ1: { status: "COMPLETED", progress: 1 },
          MQ2: { status: "COMPLETED", progress: 50 },
          SQ1: { status: "IN_PROGRESS", progress: 0 },
          SQ2: { status: "IN_PROGRESS", progress: 0 },
        }),
        {
          kind: "KILL",
          targetSlug: "spider",
          mapId: "east_late_night",
        },
      ),
    ).toBeNull();

    const turnIn = resolveQuestTurnIn(
      mq2Ready,
      quests,
      makePlayer({ level: 2 }),
      "bloomer",
    );
    expect(turnIn.ok).toBe(true);
    if (!turnIn.ok) return;

    expect(turnIn.consumedItems).toEqual([{ itemSlug: "forest-herb", quantity: 50 }]);
    expect(turnIn.rewardItems).toEqual([
      { itemSlug: "hp-potion", quantity: 2 },
      { itemSlug: "mana-potion", quantity: 2 },
      { itemSlug: "plague-antidote", quantity: 1 },
    ]);
    expect(turnIn.unlockedQuestCodes).toContain("MQ3");
  });

  it("defeats 50 Corrupted Goblins in MQ3, grants phantomite-crystal ONLY on the 50th kill, and preserves it on turn-in", () => {
    let quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "COMPLETED", progress: 50 },
      MQ3: { status: "IN_PROGRESS", progress: 0 },
    });

    for (let i = 1; i <= 49; i += 1) {
      const grant = getGrantedItemFromQuestEvent(quests, {
        kind: "KILL",
        targetSlug: "corrupted-goblin",
        mapId: "west_late_night",
      });
      expect(grant).toBeNull();
      quests = applyQuestProgressEvent(quests, {
        kind: "KILL",
        targetSlug: "corrupted-goblin",
        mapId: "west_late_night",
      }).nextQuests;
      expect(quests.find((q) => q.code === "MQ3")?.status).toBe("IN_PROGRESS");
    }

    // 50th Corrupted Goblin kill grants phantomite-crystal and marks READY_TO_TURN_IN
    const fiftiethGrant = getGrantedItemFromQuestEvent(quests, {
      kind: "KILL",
      targetSlug: "corrupted-goblin",
      mapId: "west_late_night",
    });
    expect(fiftiethGrant).toEqual({ itemSlug: "phantomite-crystal", quantity: 1 });

    const progressed = applyQuestProgressEvent(quests, {
      kind: "KILL",
      targetSlug: "corrupted-goblin",
      mapId: "west_late_night",
    });
    const mq3Ready = progressed.nextQuests.find((q) => q.code === "MQ3")!;
    expect(mq3Ready.progress).toBe(50);
    expect(mq3Ready.status).toBe("READY_TO_TURN_IN");

    expect(getTurnInConsumedItems("MQ3")).toEqual([]);
    const turnIn = resolveQuestTurnIn(
      mq3Ready,
      progressed.nextQuests,
      makePlayer({ level: 4 }),
      "gareth",
    );
    expect(turnIn.ok).toBe(true);
    if (!turnIn.ok) return;
    expect(turnIn.nextPlayer.coin).toBe(65);
    expect(turnIn.consumedItems).toEqual([]);
    expect(turnIn.unlockedQuestCodes).toContain("MQ4");
  });

  it("defeats 100 Green Slimes or Spiders in MQ4 (1 iron-wood each, only in MQ4) and unlocks MQ5 on Elder turn-in", () => {
    let quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "COMPLETED", progress: 50 },
      MQ3: { status: "COMPLETED", progress: 50 },
      MQ4: { status: "IN_PROGRESS", progress: 0 },
    });

    for (let i = 0; i < 100; i += 1) {
      const targetSlug = i % 2 === 0 ? "green-slime" : "spider";
      const grant = getGrantedItemFromQuestEvent(quests, {
        kind: "KILL",
        targetSlug,
        mapId: "east_late_night",
      });
      expect(grant).toEqual({ itemSlug: "iron-wood", quantity: 1 });
      quests = applyQuestProgressEvent(quests, {
        kind: "KILL",
        targetSlug,
        mapId: "east_late_night",
      }).nextQuests;
    }

    const mq4Ready = quests.find((q) => q.code === "MQ4")!;
    expect(mq4Ready.status).toBe("READY_TO_TURN_IN");
    expect(mq4Ready.progress).toBe(100);

    // No iron-wood granted after MQ4 is READY_TO_TURN_IN
    expect(
      getGrantedItemFromQuestEvent(quests, {
        kind: "KILL",
        targetSlug: "spider",
        mapId: "east_late_night",
      }),
    ).toBeNull();

    const turnIn = resolveQuestTurnIn(
      mq4Ready,
      quests,
      makePlayer({ level: 6 }),
      "elder",
    );
    expect(turnIn.ok).toBe(true);
    if (!turnIn.ok) return;
    expect(turnIn.nextPlayer.coin).toBe(90);
    expect(turnIn.consumedItems).toEqual([{ itemSlug: "iron-wood", quantity: 100 }]);
    expect(turnIn.unlockedQuestCodes).toContain("MQ5");
  });

  it("defeats The Big Wrecker in MQ5, rewards knights-blade & guardian-plate, and unlocks MQ6", () => {
    const quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "COMPLETED", progress: 50 },
      MQ3: { status: "COMPLETED", progress: 50 },
      MQ4: { status: "COMPLETED", progress: 100 },
      MQ5: { status: "IN_PROGRESS", progress: 0 },
    });

    const progressed = applyQuestProgressEvent(quests, {
      kind: "DEFEAT_BOSS",
      targetSlug: "the-big-wrecker",
      mapId: "east_late_night",
    });
    const mq5Ready = progressed.nextQuests.find((q) => q.code === "MQ5")!;
    expect(mq5Ready.status).toBe("READY_TO_TURN_IN");

    const turnIn = resolveQuestTurnIn(
      mq5Ready,
      progressed.nextQuests,
      makePlayer({ level: 8 }),
      "gareth",
    );
    expect(turnIn.ok).toBe(true);
    if (!turnIn.ok) return;
    expect(turnIn.nextPlayer.coin).toBe(140);
    expect(turnIn.rewardItems).toEqual([
      { itemSlug: "knights-blade", quantity: 1 },
      { itemSlug: "guardian-plate", quantity: 1 },
    ]);
    expect(turnIn.unlockedQuestCodes).toContain("MQ6");
  });

  it("forges Pathway Blade in MQ6 with infusedPathway and locks MQ7 until Level 15", () => {
    const forgeCheck = resolveMq6PathwayForging("AQUAMUS");
    expect(forgeCheck.ok).toBe(true);
    if (forgeCheck.ok) {
      expect(forgeCheck.plan.purifiedCrystalSlug).toBe("blank-crystal");
      expect(forgeCheck.plan.forgedWeaponSlug).toBe("pathway-blade");
      expect(forgeCheck.plan.infusedPathway).toBe("AQUAMUS");
    }

    const quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "COMPLETED", progress: 50 },
      MQ3: { status: "COMPLETED", progress: 50 },
      MQ4: { status: "COMPLETED", progress: 100 },
      MQ5: { status: "COMPLETED", progress: 1 },
      MQ6: { status: "IN_PROGRESS", progress: 0 },
    });

    // Interacting with sacred-spring in south_late_night completes MQ6 objective
    const progressed = applyQuestProgressEvent(quests, {
      kind: "INTERACT",
      targetSlug: "sacred-spring",
      mapId: "south_late_night",
    });
    const mq6Ready = progressed.nextQuests.find((q) => q.code === "MQ6")!;
    expect(mq6Ready.status).toBe("READY_TO_TURN_IN");

    // Player at Lv.11 -> MQ7 stays locked after MQ6 turn-in
    const turnInLowLevel = resolveQuestTurnIn(
      mq6Ready,
      progressed.nextQuests,
      makePlayer({ level: 11, pathway: "AQUAMUS" }),
      "orin",
    );
    expect(turnInLowLevel.ok).toBe(true);
    if (!turnInLowLevel.ok) return;
    expect(turnInLowLevel.forgedWeapon).toEqual({
      slug: "pathway-blade",
      infusedPathway: "AQUAMUS",
      purifiedCrystalSlug: "blank-crystal",
    });
    expect(turnInLowLevel.unlockedQuestCodes).not.toContain("MQ7");

    // Verify MQ7 Level 15 gate
    const mq7Locked = progressed.nextQuests.find((q) => q.code === "MQ7")!;
    const completedMq6Quests = progressed.nextQuests.map((q) =>
      q.code === "MQ6" ? { ...q, status: "COMPLETED" as const } : q,
    );
    expect(
      validateAcceptQuest(mq7Locked, completedMq6Quests, 14, "AQUAMUS", "elder")
        .ok,
    ).toBe(false);
    expect(
      validateAcceptQuest(mq7Locked, completedMq6Quests, 15, "AQUAMUS", "elder")
        .ok,
    ).toBe(true);
  });

  it("purifies world, grants Guardian title on MQ7 Warlordz defeat, and unlocks new region at Lv.20", () => {
    const quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "COMPLETED", progress: 50 },
      MQ3: { status: "COMPLETED", progress: 50 },
      MQ4: { status: "COMPLETED", progress: 100 },
      MQ5: { status: "COMPLETED", progress: 1 },
      MQ6: { status: "COMPLETED", progress: 1 },
      MQ7: { status: "IN_PROGRESS", progress: 0 },
    });

    const progressed = applyQuestProgressEvent(quests, {
      kind: "DEFEAT_BOSS",
      targetSlug: "warlordz",
      mapId: "ancient_temple",
    });
    const mq7Ready = progressed.nextQuests.find((q) => q.code === "MQ7")!;
    expect(mq7Ready.status).toBe("READY_TO_TURN_IN");

    // Turn in at Lv.15: purifies torches & grants title, reaches ~Lv.17 (<20)
    const turnIn15 = resolveQuestTurnIn(
      mq7Ready,
      progressed.nextQuests,
      makePlayer({ level: 15 }),
      "elder",
    );
    expect(turnIn15.ok).toBe(true);
    if (!turnIn15.ok) return;
    expect(turnIn15.nextPlayer.isWorldPurified).toBe(true);
    expect(turnIn15.nextPlayer.title).toBe("Guardian of Shivering Candle");
    expect(turnIn15.nextPlayer.coin).toBe(500);
    expect(turnIn15.newRegionUnlocked).toBe(false);

    // Turn in at Lv.19 (+3200 EXP reaches Lv.20+): unlocks new region milestone
    const turnIn20 = resolveQuestTurnIn(
      mq7Ready,
      progressed.nextQuests,
      makePlayer({ level: 19 }),
      "elder",
    );
    expect(turnIn20.ok).toBe(true);
    if (!turnIn20.ok) return;
    expect(turnIn20.nextPlayer.level).toBeGreaterThanOrEqual(20);
    expect(turnIn20.newRegionUnlocked).toBe(true);
    expect(turnIn20.newRegionMessage).toContain("Level 20");
  });

  it("computes optimistic quest completion and follow-up unlocks matching server turn-in rules", () => {
    const prereqByCode = Object.fromEntries(
      SEED_QUESTS.map((q) => [q.code, q.prerequisiteQuestCode]),
    );
    const quests = buildTestQuests({
      MQ1: { status: "READY_TO_TURN_IN", progress: 1 },
      MQ2: { status: "LOCKED", progress: 0 },
      SQ1: { status: "IN_PROGRESS", progress: 2 },
    });

    const optimistic = applyOptimisticQuestCompletion(
      quests,
      "MQ1",
      makePlayer({ level: 1, exp: 0 }),
      prereqByCode,
    );

    expect(optimistic.nextQuests.find((q) => q.code === "MQ1")?.status).toBe(
      "COMPLETED",
    );
    expect(optimistic.nextQuests.find((q) => q.code === "MQ2")?.status).toBe(
      "AVAILABLE",
    );
    expect(optimistic.nextQuests.find((q) => q.code === "SQ1")?.status).toBe(
      "IN_PROGRESS",
    );

    // Completing MQ6 at Lv.14 where +1450 EXP levels up to 15+ unlocks MQ7 immediately
    const mq6Quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "COMPLETED", progress: 50 },
      MQ3: { status: "COMPLETED", progress: 50 },
      MQ4: { status: "COMPLETED", progress: 100 },
      MQ5: { status: "COMPLETED", progress: 1 },
      MQ6: { status: "READY_TO_TURN_IN", progress: 1 },
      MQ7: { status: "LOCKED", progress: 0 },
    });
    const mq6Optimistic = applyOptimisticQuestCompletion(
      mq6Quests,
      "MQ6",
      makePlayer({ level: 14, exp: 0 }),
      prereqByCode,
    );
    expect(mq6Optimistic.nextLevel).toBeGreaterThanOrEqual(15);
    expect(mq6Optimistic.nextQuests.find((q) => q.code === "MQ7")?.status).toBe(
      "AVAILABLE",
    );
  });
});
