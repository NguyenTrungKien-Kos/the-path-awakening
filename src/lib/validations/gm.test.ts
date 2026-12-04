import { describe, expect, it } from "vitest";
import {
  buildGmDialoguesHref,
  buildGmItemsHref,
  buildGmMonstersHref,
  buildGmPlayersHref,
  buildGmQuestsHref,
  createGmDialogueSchema,
  createGmItemSchema,
  createSideQuestSchema,
  deleteGmDialogueSchema,
  deleteGmItemSchema,
  deleteSideQuestSchema,
  formatFirstGmValidationError,
  gmTestLevelSchema,
  gmTeleportMapSchema,
  parseDeletionSnapshot,
  parseGmDialoguesSearchParams,
  parseGmItemsSearchParams,
  parseGmMonstersSearchParams,
  parseGmPlayersSearchParams,
  parseGmQuestsSearchParams,
  updateGmDialogueSchema,
  updateGmItemSchema,
  updateGmMonsterSchema,
  updateGmQuestSchema,
} from "@/lib/validations/gm";

describe("gm validations and searchParams helpers", () => {
  it("validates GM item creation and rejects shop item without shopNpcCode", () => {
    const valid = createGmItemSchema.safeParse({
      slug: "sunfire-elixir",
      name: "Sunfire Elixir",
      type: "POTION",
      lore: "High-grade healing potion brewed by Healer Bloomer.",
      iconKey: "item-hp-potion",
      buyPrice: 75,
      sellPrice: 35,
      atkBonus: 0,
      defBonus: 0,
      hpRestore: 120,
      manaRestore: 40,
      isShopAvailable: true,
      shopNpcCode: "bloomer",
    });

    expect(valid.success).toBe(true);

    const missingShopNpc = createGmItemSchema.safeParse({
      slug: "sunfire-elixir",
      name: "Sunfire Elixir",
      type: "POTION",
      lore: "High-grade healing potion brewed by Healer Bloomer.",
      iconKey: "item-hp-potion",
      buyPrice: 75,
      sellPrice: 35,
      atkBonus: 0,
      defBonus: 0,
      hpRestore: 120,
      manaRestore: 40,
      isShopAvailable: true,
      shopNpcCode: null,
    });

    expect(missingShopNpc.success).toBe(false);
    if (!missingShopNpc.success) {
      expect(formatFirstGmValidationError(missingShopNpc.error)).toContain(
        "Shop NPC",
      );
    }
  });

  it("rejects invalid slug, negative price, and unknown sprite key on GM item", () => {
    const badSlug = createGmItemSchema.safeParse({
      slug: "Bad Slug!",
      name: "Test Sword",
      type: "WEAPON",
      lore: "Valid lore description at least 4 chars.",
      iconKey: "item-rusty-sword",
      buyPrice: 10,
      sellPrice: 5,
      atkBonus: 5,
      defBonus: 0,
      hpRestore: 0,
      manaRestore: 0,
      isShopAvailable: false,
      shopNpcCode: null,
    });
    expect(badSlug.success).toBe(false);

    const badPrice = updateGmItemSchema.safeParse({
      id: "item-1",
      name: "Test Sword",
      type: "WEAPON",
      lore: "Valid lore description at least 4 chars.",
      iconKey: "unknown-sprite",
      buyPrice: -5,
      sellPrice: 5,
      atkBonus: 5,
      defBonus: 0,
      hpRestore: 0,
      manaRestore: 0,
      isShopAvailable: false,
      shopNpcCode: null,
    });
    expect(badPrice.success).toBe(false);

    expect(deleteGmItemSchema.safeParse({ id: "" }).success).toBe(false);
  });

  it("validates quest updates and SIDE quest creation while blocking MQ prefix", () => {
    const validUpdate = updateGmQuestSchema.safeParse({
      id: "quest-1",
      title: "Hunt East Forest Wolves",
      summary: "Slay 5 Shadow Wolves along the East Forest edge.",
      description: "Wolves are encroaching on Shivering Candle at night.",
      minLevel: 2,
      targetCount: 5,
      rewardCoin: 60,
      rewardExp: 420,
      rewardTitle: null,
    });
    expect(validUpdate.success).toBe(true);

    const validSide = createSideQuestSchema.safeParse({
      code: "sq5",
      title: "South Forest Patrol",
      summary: "Defeat wild beasts near the Aquamus spring.",
      description: "Help Gareth scout the southern forest to keep the village safe.",
      minLevel: 5,
      targetCount: 4,
      rewardCoin: 80,
      rewardExp: 650,
      rewardTitle: "",
      giverNpcCode: "gareth",
      turnInNpcCode: "gareth",
      objectiveType: "KILL",
      targetSlug: "moss-boar",
      targetMap: "south_late_night",
    });
    expect(validSide.success).toBe(true);
    if (validSide.success) {
      expect(validSide.data.code).toBe("SQ5");
    }

    const mqPrefix = createSideQuestSchema.safeParse({
      code: "MQ8",
      title: "Fake Quest",
      summary: "MQ prefix must not be allowed.",
      description: "Verifies blocking MQ prefix when creating a side quest.",
      minLevel: 1,
      targetCount: 1,
      rewardCoin: 10,
      rewardExp: 10,
      giverNpcCode: "elder",
      turnInNpcCode: "elder",
      objectiveType: "KILL",
      targetSlug: "shadow-wolf",
      targetMap: "east_late_night",
    });
    expect(mqPrefix.success).toBe(false);

    expect(deleteSideQuestSchema.safeParse({ id: "  " }).success).toBe(false);
  });

  it("parses and builds GM items and quests searchParams cleanly", () => {
    expect(
      parseGmItemsSearchParams({
        q: "  Sword  ",
        type: "WEAPON",
        shop: "SHOP",
        page: "2",
      }),
    ).toEqual({
      q: "Sword",
      type: "WEAPON",
      shop: "SHOP",
      page: 2,
    });

    expect(
      parseGmItemsSearchParams({
        type: "INVALID",
        shop: "UNKNOWN",
        page: "-1",
      }),
    ).toEqual({
      q: "",
      type: "ALL",
      shop: "ALL",
      page: 1,
    });

    expect(
      buildGmItemsHref({ q: "HP", type: "POTION", shop: "SHOP", page: 2 }),
    ).toBe("/gm/items?q=HP&type=POTION&shop=SHOP&page=2");
    expect(buildGmItemsHref({})).toBe("/gm/items");

    expect(
      parseGmQuestsSearchParams({ q: "  Luna ", type: "MAIN" }),
    ).toEqual({ q: "Luna", type: "MAIN" });
    expect(buildGmQuestsHref({ q: "Wolf", type: "SIDE" })).toBe(
      "/gm/quests?q=Wolf&type=SIDE",
    );
  });

  it("validates NPC dialogue CRUD schemas and monster stats with coinMax >= coinMin", () => {
    const validDialogue = createGmDialogueSchema.safeParse({
      npcCode: "elder",
      contextKey: "mq1_available",
      stepOrder: 4,
      speaker: "Village Elder",
      text: "Beware the eastern mist, child.",
    });
    expect(validDialogue.success).toBe(true);

    const invalidContext = createGmDialogueSchema.safeParse({
      npcCode: "elder",
      contextKey: "Bad Context!",
      stepOrder: 1,
      speaker: "Village Elder",
      text: "Valid text content.",
    });
    expect(invalidContext.success).toBe(false);

    expect(
      updateGmDialogueSchema.safeParse({
        id: "dlg-1",
        stepOrder: 2,
        speaker: "Luna",
        text: "Thank you for rescuing my kitten!",
      }).success,
    ).toBe(true);
    expect(deleteGmDialogueSchema.safeParse({ id: "" }).success).toBe(false);

    const validMonster = updateGmMonsterSchema.safeParse({
      id: "mon-1",
      maxHp: 180,
      atk: 25,
      def: 8,
      speed: 75,
      expReward: 120,
      coinMin: 15,
      coinMax: 30,
      lore: "Monster lurking inside the Ancient Temple.",
    });
    expect(validMonster.success).toBe(true);

    const badCoins = updateGmMonsterSchema.safeParse({
      id: "mon-1",
      maxHp: 180,
      atk: 25,
      def: 8,
      speed: 75,
      expReward: 120,
      coinMin: 40,
      coinMax: 20,
      lore: "Monster lurking inside the Ancient Temple.",
    });
    expect(badCoins.success).toBe(false);
    if (!badCoins.success) {
      expect(formatFirstGmValidationError(badCoins.error)).toContain(
        "Maximum Coin",
      );
    }

    expect(
      parseGmDialoguesSearchParams({ npc: "luna", q: "  kitten " }),
    ).toEqual({ npc: "luna", q: "kitten" });
    expect(parseGmDialoguesSearchParams({ npc: "unknown" })).toEqual({
      npc: "ALL",
      q: "",
    });
    expect(buildGmDialoguesHref({ npc: "orin", q: "sword" })).toBe(
      "/gm/dialogues?npc=orin&q=sword",
    );

    expect(
      parseGmMonstersSearchParams({ q: "Goblin", category: "BOSS" }),
    ).toEqual({ q: "Goblin", category: "BOSS" });
    expect(buildGmMonstersHref({ category: "SLIME" })).toBe(
      "/gm/monsters?category=SLIME",
    );
  });

  it("parses /gm/players searchParams, deletion snapshots, and GM in-game test schemas", () => {
    expect(
      parseGmPlayersSearchParams({
        q: "  player@demo.com ",
        role: "PLAYER",
        page: "2",
        logPage: "3",
      }),
    ).toEqual({
      q: "player@demo.com",
      role: "PLAYER",
      page: 2,
      logPage: 3,
    });

    expect(
      parseGmPlayersSearchParams({
        role: "ADMIN",
        page: "0",
        logPage: "-2",
      }),
    ).toEqual({
      q: "",
      role: "ALL",
      page: 1,
      logPage: 1,
    });

    expect(
      buildGmPlayersHref({ q: "Aria", role: "PLAYER", page: 2, logPage: 3 }),
    ).toBe("/gm/players?q=Aria&role=PLAYER&page=2&logPage=3");
    expect(buildGmPlayersHref({})).toBe("/gm/players");

    const parsedSnapshot = parseDeletionSnapshot({
      characterName: "Kael",
      slotNumber: 1,
      pathway: "FLAMUS",
      level: 15,
      coin: 320,
      inventories: [
        {
          itemSlug: "pathway-blade",
          itemName: "Pathway Blade",
          itemType: "WEAPON",
          quantity: 1,
          isEquipped: true,
          infusedPathway: "FLAMUS",
        },
      ],
      quests: [
        {
          questCode: "MQ1",
          questTitle: "Luna's Lost Kitten",
          questType: "MAIN",
          status: "COMPLETED",
          progress: 1,
          completedAt: null,
        },
      ],
    });

    expect(parsedSnapshot).not.toBeNull();
    expect(parsedSnapshot?.inventories).toHaveLength(1);
    expect(parsedSnapshot?.quests[0]?.questCode).toBe("MQ1");
    expect(parseDeletionSnapshot("invalid")).toBeNull();

    expect(
      gmTestLevelSchema.safeParse({ saveSlotId: "s-1", targetLevel: 15 })
        .success,
    ).toBe(true);
    expect(
      gmTestLevelSchema.safeParse({ saveSlotId: "s-1", targetLevel: 99 })
        .success,
    ).toBe(false);
    expect(
      gmTeleportMapSchema.safeParse({
        saveSlotId: "s-1",
        targetMap: "ancient_temple",
      }).success,
    ).toBe(true);
    expect(
      gmTeleportMapSchema.safeParse({
        saveSlotId: "s-1",
        targetMap: "unknown_map",
      }).success,
    ).toBe(false);
  });
});
