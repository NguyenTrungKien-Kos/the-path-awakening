import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireGameMaster,
  mockUserCount,
  mockSaveSlotFindMany,
  mockSaveDeletionLogCount,
  mockQuestFindMany,
  mockSaveQuestGroupBy,
} = vi.hoisted(() => ({
  mockRequireGameMaster: vi.fn(),
  mockUserCount: vi.fn(),
  mockSaveSlotFindMany: vi.fn(),
  mockSaveDeletionLogCount: vi.fn(),
  mockQuestFindMany: vi.fn(),
  mockSaveQuestGroupBy: vi.fn(),
}));

vi.mock("@/lib/dal", () => ({
  requireGameMaster: mockRequireGameMaster,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { count: mockUserCount },
    saveSlot: { findMany: mockSaveSlotFindMany },
    saveDeletionLog: { count: mockSaveDeletionLogCount },
    quest: { findMany: mockQuestFindMany },
    saveQuest: { groupBy: mockSaveQuestGroupBy },
    npcDialogue: { findMany: vi.fn(() => new Promise(() => {})) },
    monster: { findMany: vi.fn(() => new Promise(() => {})) },
  },
}));

vi.mock("@/components/gm/gm-analytics-charts", () => ({
  GmAnalyticsCharts: () => <div data-testid="gm-analytics-charts-stub" />,
}));

import GmDashboardPage, { GmDashboardContent } from "@/app/gm/page";
import GmDialoguesPage from "@/app/gm/dialogues/page";
import GmMonstersPage from "@/app/gm/monsters/page";
import GmPlayersPage from "@/app/gm/players/page";

describe("GM pages copy and KPI labels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders updated GM Dashboard header, KPI cards, and Data Charts ribbon", async () => {
    mockRequireGameMaster.mockResolvedValue({
      id: "gm-1",
      role: "GAME_MASTER",
    });
    mockUserCount.mockResolvedValue(12);
    mockSaveSlotFindMany.mockResolvedValue([
      { pathway: "FLAMUS", level: 20, isWorldPurified: true },
      { pathway: "NONE", level: 3, isWorldPurified: false },
    ]);
    mockSaveDeletionLogCount.mockResolvedValue(13);
    mockQuestFindMany.mockResolvedValue([
      { id: "q1", code: "MQ1", title: "Luna's Lost Cat" },
    ]);
    mockSaveQuestGroupBy.mockResolvedValue([
      { questId: "q1", _count: { _all: 1 } },
    ]);

    render(<GmDashboardPage />);
    expect(
      screen.getByRole("heading", { name: "Game Master Control Center" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Monitor Pathway distribution, progression across the 7 main quests in Shivering Candle, character levels, and deleted save logs.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/directly from PostgreSQL/i),
    ).not.toBeInTheDocument();

    const content = await GmDashboardContent();
    render(content);

    expect(screen.getByText("Deleted Saves")).toBeInTheDocument();
    expect(
      screen.queryByText("Deleted Saves (Audit Log)"),
    ).not.toBeInTheDocument();

    expect(screen.getByText("Completed All Main Quests")).toBeInTheDocument();
    expect(
      screen.queryByText("Ancient Temple Purified"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Completed MQ7 & defeated Boss Warlordz/i),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Data Charts" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Data Visualization (Analytics)"),
    ).not.toBeInTheDocument();
  });

  it("renders updated headers on NPC Dialogue Manager, Monsters Manager, and Players pages", () => {
    const emptyParams = Promise.resolve({});

    render(
      <>
        <GmDialoguesPage searchParams={emptyParams} />
        <GmMonstersPage searchParams={emptyParams} />
        <GmPlayersPage searchParams={emptyParams} />
      </>,
    );

    expect(
      screen.getByRole("heading", { name: "NPC Dialogue Manager" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\(Visual Novel\)/i)).not.toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Monsters Manager" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Monster & Bestiary Manager"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Balance HP, ATK, DEF, speed, Coin drops, EXP, and update Lore of various monsters.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "Search, filter, and manage active Save Slots or player accounts, and inspect full snapshots of deleted saves.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/paginate accounts/i)).not.toBeInTheDocument();
  });
});
