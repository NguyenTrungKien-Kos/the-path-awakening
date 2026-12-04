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

const comeBackToVillageActionMock = vi.fn();

vi.mock("@/app/actions/gameplay-actions", () => ({
  comeBackToVillageAction: (...args: unknown[]) =>
    comeBackToVillageActionMock(...args),
}));

const SAMPLE_MONSTERS: readonly BestiaryMonsterEntry[] = [
  {
    id: "m-wolf",
    slug: "shadow-wolf",
    name: "Sói Bóng Đêm",
    category: "WILD_BEAST",
    lore: "Loài sói săn mồi trong sương đêm rừng Đông.",
    spriteKey: "monster-shadow-wolf",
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
    lore: "Chúa tể hắc ám trong đại điện Đền Thờ Cổ.",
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
    title: "Bé Mèo Của Luna",
    summary: "Tìm bé mèo đi lạc ở rừng Đông.",
    description: "Tìm bé mèo của Luna.",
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
    title: "Săn Sói Rừng Đông",
    summary: "Hạ 5 Sói Bóng Đêm.",
    description: "Hạ 5 Sói Bóng Đêm.",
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
    title: "Dọn Sạch Bầy Slime",
    summary: "Hạ 6 Slime Lục Nhầy.",
    description: "Hạ 6 Slime.",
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
      screen.getByText("Loài sói săn mồi trong sương đêm rừng Đông."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Warlordz/i }));
    expect(
      screen.getByText("Chúa tể hắc ám trong đại điện Đền Thờ Cổ."),
    ).toBeInTheDocument();
    expect(screen.getByText("900")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Mở Bách Khoa/i }),
    ).toHaveAttribute("href", "/codex?tab=monsters");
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

    expect(screen.getByText("Bé Mèo Của Luna")).toBeInTheDocument();
    expect(screen.getByText("Săn Sói Rừng Đông")).toBeInTheDocument();
    expect(screen.getByText("2/5")).toBeInTheDocument();
    // Unaccepted AVAILABLE side quest is not listed as accepted yet
    expect(screen.queryByText("Dọn Sạch Bầy Slime")).not.toBeInTheDocument();
    expect(
      screen.getByText("1 nhiệm vụ phụ mới từ NPC"),
    ).toBeInTheDocument();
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

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Come Back/i }));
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
});
