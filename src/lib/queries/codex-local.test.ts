import { describe, expect, it } from "vitest";
import { queryLocalCodexEntries } from "@/lib/queries/codex-local";
import type {
  CodexItemRecord,
  CodexMonsterRecord,
} from "@/lib/queries/codex-queries";

const SAMPLE_MONSTERS: readonly CodexMonsterRecord[] = Array.from(
  { length: 8 },
  (_, index) => ({
    id: `m-${index + 1}`,
    slug: index === 7 ? "warlordz" : `slime-${index + 1}`,
    name: index === 7 ? "Warlordz" : `Slime ${index + 1}`,
    category: index === 7 ? "BOSS" : "SLIME",
    lore: index === 7 ? "Ancient temple overlord." : "Corrupted forest slime.",
    spriteKey: index === 7 ? "boss-warlordz" : "monster-slime",
    habitatMap: index === 7 ? "ancient_temple" : "east_late_night",
    level: index + 1,
    maxHp: 50 + index * 20,
    atk: 8 + index,
    def: 2 + index,
    speed: 1.2,
    expReward: 20 + index * 10,
    coinMin: 3,
    coinMax: 8,
    dropItemSlug: null,
    dropChance: 0,
    isBoss: index === 7,
  }),
);

const SAMPLE_ITEMS: readonly CodexItemRecord[] = [
  {
    id: "i-1",
    slug: "hp-potion",
    name: "HP Potion",
    type: "POTION",
    lore: "Restores HP quickly.",
    iconKey: "item-hp-potion",
    buyPrice: 25,
    sellPrice: 10,
    atkBonus: 0,
    defBonus: 0,
    hpRestore: 50,
    manaRestore: 0,
    isShopAvailable: true,
    shopNpcCode: "bloomer",
    isStoryProtected: false,
  },
  {
    id: "i-2",
    slug: "rusty-sword",
    name: "Rusty Sword",
    type: "WEAPON",
    lore: "A weathered iron blade.",
    iconKey: "item-rusty-sword",
    buyPrice: 40,
    sellPrice: 15,
    atkBonus: 6,
    defBonus: 0,
    hpRestore: 0,
    manaRestore: 0,
    isShopAvailable: true,
    shopNpcCode: "orin",
    isStoryProtected: false,
  },
];

describe("queryLocalCodexEntries", () => {
  it("paginates monsters and clamps out-of-range page numbers", () => {
    const result = queryLocalCodexEntries(
      SAMPLE_MONSTERS,
      SAMPLE_ITEMS,
      { tab: "monsters", q: "", category: "ALL", page: 99 },
      6,
    );

    expect(result.totalCount).toBe(8);
    expect(result.totalPages).toBe(2);
    expect(result.page).toBe(2);
    expect(result.monsters).toHaveLength(2);
    expect(result.tabCounts).toEqual({ monsters: 8, items: 2 });
  });

  it("filters items by search query and item type", () => {
    const result = queryLocalCodexEntries(
      SAMPLE_MONSTERS,
      SAMPLE_ITEMS,
      { tab: "items", q: "Vitality", category: "POTION", page: 1 },
      6,
    );
    expect(result.totalCount).toBe(0);

    const match = queryLocalCodexEntries(
      SAMPLE_MONSTERS,
      SAMPLE_ITEMS,
      { tab: "items", q: "hp", category: "POTION", page: 1 },
      6,
    );
    expect(match.totalCount).toBe(1);
    expect(match.items[0]?.slug).toBe("hp-potion");
  });
});
