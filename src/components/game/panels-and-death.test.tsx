import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CodexPanel,
} from "@/components/game/codex-panel";
import type {
  CodexItemRecord,
  CodexMonsterRecord,
} from "@/lib/queries/codex-queries";
import { DeathOverlay } from "@/components/game/death-overlay";
import {
  QuestPanel,
  type QuestPanelEntry,
} from "@/components/game/quest-panel";
import { WorldMapPanel } from "@/components/game/world-map-panel";

const comeBackToVillageActionMock = vi.fn();

vi.mock("@/app/actions/gameplay-actions", () => ({
  comeBackToVillageAction: (...args: unknown[]) =>
    comeBackToVillageActionMock(...args),
}));

const SAMPLE_MONSTERS: readonly CodexMonsterRecord[] = [
  {
    id: "m-spider",
    slug: "spider",
    name: "Spider",
    category: "WILD_BEAST",
    lore: "A venomous spider that stalks the eastern woods in the night mist.",
    spriteKey: "monster-spider",
    habitatMap: "east_late_night",
    level: 2,
    maxHp: 45,
    atk: 9,
    def: 2,
    speed: 1.4,
    expReward: 25,
    coinMin: 2,
    coinMax: 5,
    dropItemSlug: null,
    dropChance: 0,
    isBoss: false,
  },
  {
    id: "m-warlordz",
    slug: "warlordz",
    name: "Warlordz",
    category: "BOSS",
    lore: "Dark overlord inside the Ancient Temple sanctum.",
    spriteKey: "boss-warlordz",
    habitatMap: "ancient_temple",
    level: 20,
    maxHp: 900,
    atk: 42,
    def: 18,
    speed: 1.2,
    expReward: 1200,
    coinMin: 250,
    coinMax: 350,
    dropItemSlug: "phantomite-shard",
    dropChance: 1,
    isBoss: true,
  },
];

const SAMPLE_ITEMS: readonly CodexItemRecord[] = [
  {
    id: "i-hp-potion",
    slug: "hp-potion",
    name: "HP Potion",
    type: "POTION",
    lore: "Restores vitality with glowing forest herbs.",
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
];

const SAMPLE_QUESTS: readonly QuestPanelEntry[] = [
  {
    saveQuestId: "sq-mq1",
    code: "MQ1",
    sortOrder: 1,
    type: "MAIN",
    title: "Luna's Lost Kitten",
    summary: "Find the lost kitten in the East Forest.",
    description: "Find Luna's kitten.",
    giverNpcCode: "luna",
    turnInNpcCode: "luna",
    minLevel: 1,
    targetCount: 1,
    targetMap: "east_late_night",
    rewardCoin: 25,
    rewardExp: 140,
    rewardTitle: null,
    status: "IN_PROGRESS",
    progress: 0,
  },
  {
    saveQuestId: "sq-sq1",
    code: "SQ1",
    sortOrder: 101,
    type: "SIDE",
    title: "Hunt East Forest Spiders",
    summary: "Defeat 5 Spiders.",
    description: "Defeat 5 Spiders.",
    giverNpcCode: "gareth",
    turnInNpcCode: "gareth",
    minLevel: 1,
    targetCount: 5,
    targetMap: "east_late_night",
    rewardCoin: 45,
    rewardExp: 360,
    rewardTitle: null,
    status: "IN_PROGRESS",
    progress: 2,
  },
  {
    saveQuestId: "sq-sq2",
    code: "SQ2",
    sortOrder: 102,
    type: "SIDE",
    title: "Clear the Slime Swarm",
    summary: "Defeat 6 Green Slimes.",
    description: "Defeat 6 Slimes.",
    giverNpcCode: "bloomer",
    turnInNpcCode: "bloomer",
    minLevel: 3,
    targetCount: 6,
    targetMap: "east_late_night",
    rewardCoin: 60,
    rewardExp: 540,
    rewardTitle: null,
    status: "AVAILABLE",
    progress: 0,
  },
];

describe("Task 4.4 panels and DeathOverlay", () => {
  beforeEach(() => {
    comeBackToVillageActionMock.mockReset();
  });

  it("CodexPanel switches monsters, tabs to items locally, and stays inside the game dialog", () => {
    render(
      <CodexPanel
        open={true}
        monsters={SAMPLE_MONSTERS}
        items={SAMPLE_ITEMS}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByText("A venomous spider that stalks the eastern woods in the night mist."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Warlordz/i }));
    expect(
      screen.getByText("Dark overlord inside the Ancient Temple sanctum."),
    ).toBeInTheDocument();
    expect(screen.getByText("900")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Items\b/i }));
    expect(
      screen.getByText("Restores vitality with glowing forest herbs."),
    ).toBeInTheDocument();
    expect(screen.getByText("25 Coin")).toBeInTheDocument();

    expect(
      screen.queryByRole("link", { name: /Open Codex/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/without leaving your adventure/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/monsters ·/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Showing /i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "World Codex" }),
    ).toHaveClass("[@media(max-height:500px)]:text-base");
    const dialogClasses = screen.getByRole("dialog").className.split(/\s+/);
    expect(dialogClasses).toEqual(
      expect.arrayContaining([
        "max-h-[90dvh]",
        "w-[calc(100vw-1rem)]",
        "overflow-y-auto",
        "overscroll-contain",
        "sm:max-w-5xl",
        "[@media(max-height:500px)]:w-[min(38rem,82vw)]",
        "[@media(max-height:500px)]:max-w-[82vw]",
        "[@media(max-height:500px)]:max-h-[78dvh]",
      ]),
    );
    expect(
      screen.getByRole("dialog").querySelector(".ts-modal-zoom"),
    ).toBeNull();
    expect(dialogClasses).not.toContain("max-h-[92vh]");
    expect(
      screen
        .getByRole("heading", { name: "World Codex" })
        .closest("[data-slot='game-ribbon-title']"),
    ).toBeNull();
  });

  it("QuestPanel separates Main Quests above and accepted Side Quests below", () => {
    render(
      <QuestPanel
        open={true}
        quests={SAMPLE_QUESTS}
        playerPathway="FLAMUS"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Luna's Lost Kitten")).toBeInTheDocument();
    expect(screen.getByText("Find Luna's kitten.")).toBeInTheDocument();
    expect(screen.getByText("Hunt East Forest Spiders")).toBeInTheDocument();
    expect(screen.getByText("2/5")).toBeInTheDocument();
    // Unaccepted AVAILABLE side quest is not listed as accepted yet
    expect(screen.queryByText("Clear the Slime Swarm")).not.toBeInTheDocument();
    expect(
      screen.getByText("1 new side quest(s) from NPCs"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();
    expect(
      screen.getByText("Main Quests").closest(".overflow-y-auto"),
    ).toHaveClass("ts-quest-scroll");
    expect(
      screen.getByRole("dialog").querySelector("[data-slot='game-panel']"),
    ).toHaveClass("ts-mobile-frame");
    expect(screen.getByRole("dialog")).toHaveClass(
      "[@media(max-height:500px)]:w-[min(36rem,82vw)]",
      "[@media(max-height:500px)]:max-w-[82vw]",
      "[@media(max-height:500px)]:max-h-[82dvh]",
      "[@media(max-height:500px)]:overflow-hidden",
    );
  });

  it("QuestPanel uses non-scrolling tabbed 2x2 grid pagination on short mobile landscape viewports", () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query === "(max-height: 500px)",
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      })),
    });

    const sevenMainPlusSide: QuestPanelEntry[] = [
      ...Array.from({ length: 7 }, (_, idx) => ({
        ...SAMPLE_QUESTS[0]!,
        saveQuestId: `sq-mq-${idx + 1}`,
        code: `MQ${idx + 1}`,
        sortOrder: idx + 1,
        title: `Main Quest ${idx + 1}`,
      })),
      SAMPLE_QUESTS[1]!,
    ];

    try {
      render(
        <QuestPanel
          open={true}
          quests={sevenMainPlusSide}
          playerPathway="FLAMUS"
          onClose={vi.fn()}
        />,
      );

      const mobileView = screen.getByTestId("mobile-quest-view");
      expect(mobileView).toHaveClass("overflow-hidden");
      expect(
        screen.getByRole("dialog").querySelector(".ts-quest-scroll"),
      ).toBeNull();

      // Page 1 shows MQ1..MQ4 in a 2-column grid (no vertical scroll)
      expect(screen.getByText("Main Quest 1")).toBeInTheDocument();
      expect(screen.getByText("Main Quest 4")).toBeInTheDocument();
      expect(screen.queryByText("Main Quest 5")).not.toBeInTheDocument();
      expect(screen.getByText("1/2")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Next quest page" }));
      expect(screen.getByText("2/2")).toBeInTheDocument();
      expect(screen.getByText("Main Quest 5")).toBeInTheDocument();
      expect(screen.getByText("Main Quest 7")).toBeInTheDocument();
      expect(screen.queryByText("Main Quest 1")).not.toBeInTheDocument();

      // Switching to Side tab shows accepted side quests cleanly
      fireEvent.click(screen.getByRole("tab", { name: /Side \(1\)/i }));
      expect(screen.getByText("Hunt East Forest Spiders")).toBeInTheDocument();
      expect(screen.queryByText("Main Quest 5")).not.toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it("DeathOverlay renders 'You Have Fallen' and revives via Come Back button", async () => {
    const onRevivedMock = vi.fn();
    comeBackToVillageActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-1",
      hp: 100,
      mana: 60,
      currentMap: "shivering_candle",
      posX: 240,
      posY: 192,
    });

    render(
      <DeathOverlay
        open={true}
        saveSlotId="save-1"
        onRevived={onRevivedMock}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "You Have Fallen" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Your flame of life was extinguished/i),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("alertdialog").querySelector("[data-slot='game-panel']"),
    ).toHaveAttribute("data-variant", "special-paper");

    const comeBackBtn = screen.getByRole("button", { name: /Come Back/i });
    expect(comeBackBtn).toHaveAttribute("data-variant", "red");
    expect(screen.getByRole("alertdialog")).toHaveClass("overflow-y-auto");

    await act(async () => {
      fireEvent.click(comeBackBtn);
    });

    expect(comeBackToVillageActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
    });
    expect(onRevivedMock).toHaveBeenCalledWith({
      hp: 100,
      mana: 60,
      currentMap: "shivering_candle",
      posX: 240,
      posY: 192,
    });
  });

  it("WorldMapPanel renders explored regions and updates details on tile selection", () => {
    render(
      <WorldMapPanel
        open={true}
        currentMapId="shivering_candle"
        playerLevel={12}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("dialog").querySelector("[data-slot='game-panel']"),
    ).toHaveAttribute("data-variant", "wood-table");

    fireEvent.click(screen.getByRole("button", { name: /Ancient Temple/i }));
    expect(
      screen.getByRole("button", { name: /Ancient Temple/i }),
    ).toHaveClass("[@media(max-height:500px)]:min-h-11");
    expect(
      screen.getByText(/final boss Warlordz Lv\.20/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close Map" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();
  });
});
