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

  it("accepts square transparent PNG data URLs on GM item and rejects empty, non-square, or opaque images", () => {
    // 1x1 transparent RGBA PNG
    const validSquarePng =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const validCustom = createGmItemSchema.safeParse({
      slug: "moon-vial",
      name: "Moon Vial",
      type: "POTION",
      lore: "A custom potion with uploaded sprite.",
      iconKey: validSquarePng,
      buyPrice: 30,
      sellPrice: 15,
      atkBonus: 0,
      defBonus: 0,
      hpRestore: 60,
      manaRestore: 0,
      isShopAvailable: false,
      shopNpcCode: null,
    });
    expect(validCustom.success).toBe(true);

    const emptyIcon = createGmItemSchema.safeParse({
      slug: "moon-vial",
      name: "Moon Vial",
      type: "POTION",
      lore: "A custom potion without a sprite.",
      iconKey: "",
      buyPrice: 30,
      sellPrice: 15,
      atkBonus: 0,
      defBonus: 0,
      hpRestore: 60,
      manaRestore: 0,
      isShopAvailable: false,
      shopNpcCode: null,
    });
    expect(emptyIcon.success).toBe(false);

    // 2x1 RGBA PNG (non-square)
    const nonSquarePngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ]);
    const nonSquare = createGmItemSchema.safeParse({
      slug: "moon-vial",
      name: "Moon Vial",
      type: "POTION",
      lore: "A custom potion with non-square sprite.",
      iconKey: `data:image/png;base64,${nonSquarePngBytes.toString("base64")}`,
      buyPrice: 30,
      sellPrice: 15,
      atkBonus: 0,
      defBonus: 0,
      hpRestore: 60,
      manaRestore: 0,
      isShopAvailable: false,
      shopNpcCode: null,
    });
    expect(nonSquare.success).toBe(false);
    if (!nonSquare.success) {
      expect(formatFirstGmValidationError(nonSquare.error)).toContain("square");
    }

    // 2x2 opaque RGB PNG (colorType = 2, no tRNS)
    const opaquePngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00, 0x02,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ]);
    const opaque = updateGmItemSchema.safeParse({
      id: "item-1",
      name: "Moon Vial",
      type: "POTION",
      lore: "A custom potion with opaque background.",
      iconKey: `data:image/png;base64,${opaquePngBytes.toString("base64")}`,
      buyPrice: 30,
      sellPrice: 15,
      atkBonus: 0,
      defBonus: 0,
      hpRestore: 60,
      manaRestore: 0,
      isShopAvailable: false,
      shopNpcCode: null,
    });
    expect(opaque.success).toBe(false);
    if (!opaque.success) {
      expect(formatFirstGmValidationError(opaque.error)).toContain(
        "transparent",
      );
    }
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
      targetSlug: "snake",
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
      targetSlug: "spider",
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
    expect(buildGmQuestsHref({ q: "Spider", type: "SIDE" })).toBe(
      "/gm/quests?q=Spider&type=SIDE",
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
