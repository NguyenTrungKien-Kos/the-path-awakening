import { describe, expect, it } from "vitest";
import {
  applyQuestProgressEvent,
  getGrantedItemFromQuestEvent,
  getTurnInConsumedItems,
  parseRewardItemsJson,
  type QuestPlayerSnapshot,
  type QuestStateSnapshot,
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

  it("progresses MQ2 forest-herb collection and grants Bloomer potion rewards", () => {
    let quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "IN_PROGRESS", progress: 0 },
    });

    for (let i = 0; i < 4; i += 1) {
      const grant = getGrantedItemFromQuestEvent(quests, {
        kind: "INTERACT",
        targetSlug: "forest-herb",
        mapId: "east_late_night",
      });
      expect(grant).toEqual({ itemSlug: "forest-herb", quantity: 1 });
      quests = applyQuestProgressEvent(quests, {
        kind: "INTERACT",
        targetSlug: "forest-herb",
        mapId: "east_late_night",
      }).nextQuests;
    }

    const mq2Ready = quests.find((q) => q.code === "MQ2")!;
    expect(mq2Ready.status).toBe("READY_TO_TURN_IN");
    expect(mq2Ready.progress).toBe(4);

    const turnIn = resolveQuestTurnIn(
      mq2Ready,
      quests,
      makePlayer({ level: 2 }),
      "bloomer",
    );
    expect(turnIn.ok).toBe(true);
    if (!turnIn.ok) return;

    expect(turnIn.consumedItems).toEqual([{ itemSlug: "forest-herb", quantity: 4 }]);
    expect(turnIn.rewardItems).toEqual([
      { itemSlug: "hp-potion", quantity: 2 },
      { itemSlug: "mana-potion", quantity: 2 },
      { itemSlug: "plague-antidote", quantity: 1 },
    ]);
    expect(turnIn.unlockedQuestCodes).toContain("MQ3");
  });

  it("completes MQ3 without consuming phantomite-crystal so MQ4 can use it", () => {
    const quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "COMPLETED", progress: 4 },
      MQ3: { status: "IN_PROGRESS", progress: 0 },
    });

    const progressed = applyQuestProgressEvent(quests, {
      kind: "COLLECT",
      targetSlug: "phantomite-crystal",
      mapId: "west_late_night",
    });
    const mq3Ready = progressed.nextQuests.find((q) => q.code === "MQ3")!;
    expect(mq3Ready.status).toBe("READY_TO_TURN_IN");

    expect(getTurnInConsumedItems("MQ3")).toEqual([]);
    const turnIn = resolveQuestTurnIn(
      mq3Ready,
      progressed.nextQuests,
      makePlayer({ level: 3 }),
      "gareth",
    );
    expect(turnIn.ok).toBe(true);
    if (!turnIn.ok) return;
    expect(turnIn.nextPlayer.coin).toBe(65);
    expect(turnIn.consumedItems).toEqual([]);
    expect(turnIn.unlockedQuestCodes).toContain("MQ4");
  });

  it("progresses MQ4 iron-wood collection and unlocks MQ5 on Elder turn-in", () => {
    const quests = buildTestQuests({
      MQ1: { status: "COMPLETED", progress: 1 },
      MQ2: { status: "COMPLETED", progress: 4 },
      MQ3: { status: "COMPLETED", progress: 1 },
      MQ4: { status: "IN_PROGRESS", progress: 0 },
    });

    const progressed = applyQuestProgressEvent(quests, {
      kind: "COLLECT",
      targetSlug: "iron-wood",
      mapId: "east_late_night",
      amount: 5,
    });
    const mq4Ready = progressed.nextQuests.find((q) => q.code === "MQ4")!;
    expect(mq4Ready.status).toBe("READY_TO_TURN_IN");
    expect(mq4Ready.progress).toBe(5);

    const turnIn = resolveQuestTurnIn(
      mq4Ready,
      progressed.nextQuests,
      makePlayer({ level: 5 }),
      "elder",
    );
    expect(turnIn.ok).toBe(true);
    if (!turnIn.ok) return;
    expect(turnIn.nextPlayer.coin).toBe(90);
    expect(turnIn.consumedItems).toEqual([{ itemSlug: "iron-wood", quantity: 5 }]);
    expect(turnIn.unlockedQuestCodes).toContain("MQ5");
  });
});
