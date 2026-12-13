import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BestiaryPanel,
  type BestiaryMonsterEntry,
} from "@/components/game/bestiary-panel";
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

const SAMPLE_MONSTERS: readonly BestiaryMonsterEntry[] = [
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
    isBoss: true,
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

  it("BestiaryPanel switches monster selection, shows Lore & stats, and links to /codex", () => {
    render(
      <BestiaryPanel open={true} monsters={SAMPLE_MONSTERS} onClose={vi.fn()} />,
    );

    expect(
      screen.getByText("A venomous spider that stalks the eastern woods in the night mist."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Warlordz/i }));
    expect(
      screen.getByText("Dark overlord inside the Ancient Temple sanctum."),
    ).toBeInTheDocument();
    expect(screen.getByText("900")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open Codex/i }),
    ).toHaveAttribute("href", "/codex?tab=monsters");
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();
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
    expect(screen.getByText("Hunt East Forest Spiders")).toBeInTheDocument();
    expect(screen.getByText("2/5")).toBeInTheDocument();
    // Unaccepted AVAILABLE side quest is not listed as accepted yet
    expect(screen.queryByText("Clear the Slime Swarm")).not.toBeInTheDocument();
    expect(
      screen.getByText("1 new side quest(s) from NPCs"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();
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
      screen.getByText(/final boss Warlordz Lv\.20/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close Map" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();
  });
});
