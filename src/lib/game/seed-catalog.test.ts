import { describe, expect, it } from "vitest";
import {
  MAP_IDS,
  NPC_CODES,
  SEED_ITEMS,
  SEED_MONSTERS,
  SEED_QUESTS,
} from "@/lib/game/seed-catalog";
import { SEED_DIALOGUES } from "@/lib/game/seed-dialogues";

describe("world seed catalog integrity", () => {
  it("defines all 16 unique items with valid shop and combat values", () => {
    expect(SEED_ITEMS).toHaveLength(16);
    const slugs = new Set(SEED_ITEMS.map((item) => item.slug));
    expect(slugs.size).toBe(16);

    const expectedSlugs = [
      "rusty-sword",
      "iron-longsword",
      "knights-blade",
      "pathway-blade",
      "traveler-tunic",
      "leather-armor",
      "guardian-plate",
      "hp-potion",
      "mana-potion",
      "plague-antidote",
      "forest-herb",
      "phantomite-crystal",
      "iron-wood",
      "empty-flask",
      "sacred-water-flask",
      "blank-crystal",
    ];
    for (const slug of expectedSlugs) {
      expect(slugs.has(slug)).toBe(true);
    }

    for (const item of SEED_ITEMS) {
      expect(item.buyPrice).toBeGreaterThanOrEqual(0);
      expect(item.sellPrice).toBeGreaterThanOrEqual(0);
      if (item.isShopAvailable) {
        expect(item.shopNpcCode).toBeTruthy();
        expect(item.buyPrice).toBeGreaterThan(0);
      }
    }
  });

  it("defines all 7 monsters and bosses with valid drops and stats", () => {
    expect(SEED_MONSTERS).toHaveLength(7);
    const slugs = new Set(SEED_MONSTERS.map((monster) => monster.slug));
    expect(slugs.size).toBe(7);

    const expectedMonsters = [
      "spider",
      "snake",
      "green-slime",
      "corrupted-goblin",
      "goblin-stalker",
      "the-big-wrecker",
      "warlordz",
    ];
    for (const slug of expectedMonsters) {
      expect(slugs.has(slug)).toBe(true);
    }

    const itemSlugs = new Set(SEED_ITEMS.map((item) => item.slug));
    const mapIds = new Set<string>(Object.values(MAP_IDS));

    for (const monster of SEED_MONSTERS) {
      expect(mapIds.has(monster.habitatMap)).toBe(true);
      expect(monster.maxHp).toBeGreaterThan(0);
      expect(monster.coinMin).toBeLessThanOrEqual(monster.coinMax);
      expect(monster.dropChance).toBeGreaterThanOrEqual(0);
      expect(monster.dropChance).toBeLessThanOrEqual(1);
      if (monster.dropItemSlug) {
        expect(itemSlugs.has(monster.dropItemSlug)).toBe(true);
      }
    }
  });

  it("defines 7 main quests (MQ1-MQ7) and 4 side quests (SQ1-SQ4) with valid references", () => {
    expect(SEED_QUESTS).toHaveLength(11);
    const mainQuests = SEED_QUESTS.filter((q) => q.type === "MAIN");
    const sideQuests = SEED_QUESTS.filter((q) => q.type === "SIDE");
    expect(mainQuests).toHaveLength(7);
    expect(sideQuests).toHaveLength(4);

    const codes = new Set(SEED_QUESTS.map((q) => q.code));
    const npcCodes = new Set<string>(Object.values(NPC_CODES));
    const itemSlugs = new Set(SEED_ITEMS.map((item) => item.slug));

    for (const quest of SEED_QUESTS) {
      expect(npcCodes.has(quest.giverNpcCode)).toBe(true);
      expect(npcCodes.has(quest.turnInNpcCode)).toBe(true);
      if (quest.prerequisiteQuestCode) {
        expect(codes.has(quest.prerequisiteQuestCode)).toBe(true);
      }
      if (quest.rewardItemsJson) {
        for (const reward of quest.rewardItemsJson) {
          expect(itemSlugs.has(reward.itemSlug)).toBe(true);
          expect(reward.quantity).toBeGreaterThan(0);
        }
      }
    }

    const mq2 = SEED_QUESTS.find((q) => q.code === "MQ2");
    expect(mq2?.objectiveType).toBe("KILL");
    expect(mq2?.targetSlug).toBe("green-slime,spider");
    expect(mq2?.targetCount).toBe(50);

    const mq3 = SEED_QUESTS.find((q) => q.code === "MQ3");
    expect(mq3?.objectiveType).toBe("KILL");
    expect(mq3?.targetSlug).toBe("corrupted-goblin");
    expect(mq3?.targetCount).toBe(50);

    const mq4 = SEED_QUESTS.find((q) => q.code === "MQ4");
    expect(mq4?.objectiveType).toBe("KILL");
    expect(mq4?.targetSlug).toBe("green-slime,spider");
    expect(mq4?.targetCount).toBe(100);

    const spider = SEED_MONSTERS.find((m) => m.slug === "spider");
    expect(spider?.dropItemSlug).toBeNull();
    expect(spider?.dropChance).toBe(0);

    const greenSlime = SEED_MONSTERS.find((m) => m.slug === "green-slime");
    expect(greenSlime?.dropItemSlug).toBeNull();
    expect(greenSlime?.dropChance).toBe(0);

    const corruptedGoblin = SEED_MONSTERS.find((m) => m.slug === "corrupted-goblin");
    expect(corruptedGoblin?.dropItemSlug).toBeNull();
    expect(corruptedGoblin?.dropChance).toBe(0);

    const mq7 = SEED_QUESTS.find((q) => q.code === "MQ7");
    expect(mq7?.minLevel).toBe(15);
    expect(mq7?.rewardTitle).toBe("Guardian of Shivering Candle");
  });

  it("defines unique dialogues for all 5 NPCs across 3 Pathways and MQ1-MQ7", () => {
    const npcCodes = new Set(SEED_DIALOGUES.map((d) => d.npcCode));
    expect(npcCodes.size).toBe(5);

    const keys = new Set(
      SEED_DIALOGUES.map((d) => `${d.npcCode}:${d.contextKey}:${d.stepOrder}`),
    );
    expect(keys.size).toBe(SEED_DIALOGUES.length);

    const contexts = new Set(SEED_DIALOGUES.map((d) => d.contextKey));
    expect(contexts.has("pathway_awaken_flamus")).toBe(true);
    expect(contexts.has("pathway_awaken_aquamus")).toBe(true);
    expect(contexts.has("pathway_awaken_bloomus")).toBe(true);
    for (const mq of ["mq1_start", "mq2_start", "mq3_start", "mq4_start", "mq5_start", "mq6_start", "mq7_start"]) {
      expect(contexts.has(mq)).toBe(true);
    }
  });
});
