import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GmIngameBar } from "@/components/game/gm-ingame-bar";
import { DeletedSaveModal } from "@/components/gm/deleted-save-modal";
import { GmPlayersManager } from "@/components/gm/gm-players-manager";
import { GM_BANNER_MODAL_STYLE } from "@/components/gm/gm-ui";

const routerRefreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: routerRefreshMock,
  }),
}));

const gmSetTestLevelActionMock = vi.fn();
const gmTeleportMapActionMock = vi.fn();
const gmDeletePlayerSaveActionMock = vi.fn();
const gmDeletePlayerAccountActionMock = vi.fn();

vi.mock("@/app/actions/gm-ingame-actions", () => ({
  gmSetTestLevelAction: (...args: unknown[]) =>
    gmSetTestLevelActionMock(...args),
  gmTeleportMapAction: (...args: unknown[]) => gmTeleportMapActionMock(...args),
}));

vi.mock("@/app/actions/gm-player-actions", () => ({
  gmDeletePlayerSaveAction: (...args: unknown[]) =>
    gmDeletePlayerSaveActionMock(...args),
  gmDeletePlayerAccountAction: (...args: unknown[]) =>
    gmDeletePlayerAccountActionMock(...args),
}));

describe("DeletedSaveModal and GmIngameBar", () => {
  beforeEach(() => {
    routerRefreshMock.mockReset();
    gmSetTestLevelActionMock.mockReset();
    gmTeleportMapActionMock.mockReset();
    gmDeletePlayerSaveActionMock.mockReset();
    gmDeletePlayerAccountActionMock.mockReset();
  });

  it("renders full snapshotJson details inside DeletedSaveModal", () => {
    render(
      <DeletedSaveModal
        open={true}
        onOpenChange={vi.fn()}
        log={{
          id: "log-1",
          slotNumber: 2,
          characterName: "Kael",
          pathway: "FLAMUS",
          level: 16,
          coin: 420,
          title: "Guardian of Shivering Candle",
          deletedAt: "2026-12-04T03:00:00.000Z",
          ownerName: "Player One",
          ownerEmail: "player@pathawakening.demo",
          snapshotJson: {
            characterName: "Kael",
            slotNumber: 2,
            pathway: "FLAMUS",
            level: 16,
            exp: 240,
            hp: 370,
            maxHp: 370,
            mana: 180,
            maxMana: 180,
            baseAtk: 55,
            baseDef: 35,
            coin: 420,
            currentMap: "ancient_temple",
            isWorldPurified: true,
            title: "Guardian of Shivering Candle",
            playTimeSeconds: 3720,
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
                questCode: "MQ7",
                questTitle: "The Eternal Flame & Warlordz",
                questType: "MAIN",
                status: "COMPLETED",
                progress: 1,
                completedAt: "2026-12-04T02:50:00.000Z",
              },
            ],
          },
        }}
      />,
    );

    expect(screen.getByText(/Deleted Save Snapshot: Kael/i)).toBeInTheDocument();
    expect(screen.getByText("Save II")).toBeInTheDocument();
    expect(screen.getByText("Flamus")).toBeInTheDocument();
    expect(screen.getByText("420 Coin")).toBeInTheDocument();
    expect(screen.getByText("Pathway Blade")).toBeInTheDocument();
    expect(screen.getByText("Equipped")).toBeInTheDocument();
    expect(screen.getByText("MQ7")).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();

    const modalPanel = document.querySelector<HTMLElement>(
      "[data-slot='game-panel']",
    );
    expect(modalPanel).toHaveAttribute("data-variant", "banner");
    expect(modalPanel).toHaveClass("ts-mobile-frame");
    expect(modalPanel?.style.borderImageWidth).toBe(
      GM_BANNER_MODAL_STYLE.borderImageWidth,
    );
    expect(modalPanel?.style.borderWidth).toBe(
      GM_BANNER_MODAL_STYLE.borderWidth,
    );
    expect(
      document.querySelector("[data-slot='game-ribbon-title']"),
    ).not.toBeNull();
  });

  it("teleports between maps, boosts Lv.15/20, and links to /gm in GmIngameBar", async () => {
    const user = userEvent.setup();
    const onTeleported = vi.fn();
    const onLevelAdjusted = vi.fn();

    gmTeleportMapActionMock.mockResolvedValue({
      ok: true,
      currentMap: "ancient_temple",
    });
    gmSetTestLevelActionMock.mockResolvedValue({
      ok: true,
      level: 15,
      exp: 0,
      hp: 352,
      maxHp: 352,
      mana: 172,
      maxMana: 172,
      baseAtk: 52,
      baseDef: 33,
    });

    render(
      <GmIngameBar
        saveSlotId="save-gm-1"
        currentMapId="shivering_candle"
        currentLevel={1}
        onTeleported={onTeleported}
        onLevelAdjusted={onLevelAdjusted}
      />,
    );

    expect(screen.getByRole("link", { name: /Open \/gm/i })).toHaveAttribute(
      "href",
      "/gm",
    );

    await user.click(screen.getByRole("button", { name: "Ancient Temple" }));
    await waitFor(() => {
      expect(gmTeleportMapActionMock).toHaveBeenCalledWith({
        saveSlotId: "save-gm-1",
        targetMap: "ancient_temple",
      });
      expect(onTeleported).toHaveBeenCalledWith("ancient_temple");
    });

    await user.click(screen.getByRole("button", { name: "Lv.15" }));
    await waitFor(() => {
      expect(gmSetTestLevelActionMock).toHaveBeenCalledWith({
        saveSlotId: "save-gm-1",
        targetLevel: 15,
      });
      expect(onLevelAdjusted).toHaveBeenCalledWith(
        expect.objectContaining({ level: 15, maxHp: 352 }),
      );
    });
  });

  it("defaults to collapsed on touch or short landscape viewports and bounds expanded height", async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query === "(pointer: coarse)" || query === "(max-height: 500px)",
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      })),
    });

    try {
      render(
        <GmIngameBar
          saveSlotId="save-gm-touch"
          currentMapId="shivering_candle"
          currentLevel={5}
          embedded={true}
          onTeleported={vi.fn()}
          onLevelAdjusted={vi.fn()}
        />,
      );

      expect(
        screen.queryByText("Teleport Across 5 Regions"),
      ).not.toBeInTheDocument();

      const expandBtn = screen.getByRole("button", {
        name: "Expand GM Test toolbar",
      });
      await user.click(expandBtn);

      expect(screen.getByText("Teleport Across 5 Regions")).toBeInTheDocument();
      const aside = screen.getByRole("complementary", {
        name: "Game Master Test Toolbar",
      });
      expect(aside).toHaveClass(
        "max-w-[calc(100vw-2rem)]",
        "max-h-[65dvh]",
        "overflow-y-auto",
      );
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it("defaults to collapsed on tall touch devices and expanded on desktop fine-pointer viewports", () => {
    const originalMatchMedia = window.matchMedia;
    let isCoarse = true;

    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query === "(pointer: coarse)" && isCoarse,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      })),
    });

    try {
      const { unmount } = render(
        <GmIngameBar
          saveSlotId="save-gm-tablet"
          currentMapId="shivering_candle"
          currentLevel={5}
          embedded={true}
          onTeleported={vi.fn()}
          onLevelAdjusted={vi.fn()}
        />,
      );

      expect(
        screen.queryByText("Teleport Across 5 Regions"),
      ).not.toBeInTheDocument();
      unmount();

      isCoarse = false;
      render(
        <GmIngameBar
          saveSlotId="save-gm-desktop"
          currentMapId="shivering_candle"
          currentLevel={5}
          embedded={true}
          onTeleported={vi.fn()}
          onLevelAdjusted={vi.fn()}
        />,
      );

      expect(screen.getByText("Teleport Across 5 Regions")).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it("transforms Accounts and Deleted Save Logs tables into single-DOM responsive cards on < md", () => {
    render(
      <GmPlayersManager
        players={[
          {
            id: "user-1",
            name: "Player One",
            email: "player@pathawakening.demo",
            role: "PLAYER",
            createdAt: "2026-12-01T00:00:00.000Z",
            deletionCount: 1,
            saveSlots: [
              {
                id: "save-1",
                slotNumber: 1,
                characterName: "Aldric",
                pathway: "AQUAMUS",
                level: 10,
                coin: 250,
                currentMap: "shivering_candle",
                isWorldPurified: false,
              },
            ],
          },
        ]}
        deletionLogs={[
          {
            id: "log-1",
            slotNumber: 2,
            characterName: "Kael",
            pathway: "FLAMUS",
            level: 16,
            coin: 420,
            title: "Guardian of Shivering Candle",
            deletedAt: "2026-12-04T03:00:00.000Z",
            ownerName: "Player One",
            ownerEmail: "player@pathawakening.demo",
            snapshotJson: {},
          },
        ]}
        q=""
        role="ALL"
        page={1}
        totalPlayerPages={1}
        totalPlayerCount={1}
        logPage={1}
        totalLogPages={1}
        totalLogCount={1}
      />,
    );

    expect(screen.getAllByText("Aldric", { exact: false })).toHaveLength(1);
    expect(screen.getAllByText("Kael")).toHaveLength(1);

    const tables = document.querySelectorAll("table");
    expect(tables).toHaveLength(2);
    for (const table of tables) {
      expect(table.className).toContain("block");
      expect(table.className).toContain("md:table");
      expect(table.querySelector("thead")?.className).toContain(
        "hidden md:table-header-group",
      );
      expect(table.querySelector("tbody")?.className).toContain(
        "md:table-row-group",
      );
    }

    const accountLabels = Array.from(
      tables[0].querySelectorAll("tbody td[data-label]"),
    ).map((cell) => cell.getAttribute("data-label"));
    expect(accountLabels).toEqual(["Role", "Active Save Slots", "Deleted"]);

    const logLabels = Array.from(
      tables[1].querySelectorAll("tbody td[data-label]"),
    ).map((cell) => cell.getAttribute("data-label"));
    expect(logLabels).toEqual([
      "Account",
      "Slot & Level",
      "Pathway & Coin",
      "Deleted At",
    ]);
  });

  it("allows GM to delete a specific player Save Slot via Tiny Swords confirmation modal", async () => {
    const user = userEvent.setup();
    gmDeletePlayerSaveActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-1",
      message:
        "Deleted Save I (Aldric) of player@pathawakening.demo and recorded snapshot in SaveDeletionLog.",
    });

    render(
      <GmPlayersManager
        players={[
          {
            id: "user-1",
            name: "Player One",
            email: "player@pathawakening.demo",
            role: "PLAYER",
            createdAt: "2026-12-01T00:00:00.000Z",
            deletionCount: 0,
            saveSlots: [
              {
                id: "save-1",
                slotNumber: 1,
                characterName: "Aldric",
                pathway: "AQUAMUS",
                level: 10,
                coin: 250,
                currentMap: "shivering_candle",
                isWorldPurified: false,
              },
            ],
          },
        ]}
        deletionLogs={[]}
        q=""
        role="ALL"
        page={1}
        totalPlayerPages={1}
        totalPlayerCount={1}
        logPage={1}
        totalLogPages={1}
        totalLogCount={0}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Delete Save I (Aldric) for player@pathawakening.demo",
      }),
    );

    expect(
      screen.getByText("Delete Player Save Slot"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/A full character snapshot will be recorded in SaveDeletionLog/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Save Slot" }));

    await waitFor(() => {
      expect(gmDeletePlayerSaveActionMock).toHaveBeenCalledWith({
        saveSlotId: "save-1",
      });
      expect(screen.getByRole("status")).toHaveTextContent(
        "Deleted Save I (Aldric)",
      );
      expect(routerRefreshMock).toHaveBeenCalled();
    });
  });

  it("requires email confirmation to delete a PLAYER account and disables deletion for GAME_MASTER accounts", async () => {
    const user = userEvent.setup();
    gmDeletePlayerAccountActionMock.mockResolvedValueOnce({
      ok: true,
      userId: "user-1",
      message: "Deleted player account player@pathawakening.demo.",
    });

    render(
      <GmPlayersManager
        players={[
          {
            id: "gm-1",
            name: "Grand Master",
            email: "gm@pathawakening.demo",
            role: "GAME_MASTER",
            createdAt: "2026-12-01T00:00:00.000Z",
            deletionCount: 0,
            saveSlots: [],
          },
          {
            id: "user-1",
            name: "Player One",
            email: "player@pathawakening.demo",
            role: "PLAYER",
            createdAt: "2026-12-01T00:00:00.000Z",
            deletionCount: 1,
            saveSlots: [],
          },
        ]}
        deletionLogs={[]}
        q=""
        role="ALL"
        page={1}
        totalPlayerPages={1}
        totalPlayerCount={2}
        logPage={1}
        totalLogPages={1}
        totalLogCount={0}
      />,
    );

    const gmDeleteBtn = screen.getByRole("button", {
      name: "Delete account gm@pathawakening.demo",
    });
    expect(gmDeleteBtn).toBeDisabled();

    await user.click(
      screen.getByRole("button", {
        name: "Delete account player@pathawakening.demo",
      }),
    );

    expect(
      screen.getByText("Delete Player Account"),
    ).toBeInTheDocument();

    const confirmSubmitBtn = screen.getByRole("button", {
      name: "Delete Account",
    });
    expect(confirmSubmitBtn).toBeDisabled();

    const emailInput = screen.getByPlaceholderText("player@pathawakening.demo");
    await user.type(emailInput, "player@pathawakening.demo");
    expect(confirmSubmitBtn).toBeEnabled();

    await user.click(confirmSubmitBtn);

    await waitFor(() => {
      expect(gmDeletePlayerAccountActionMock).toHaveBeenCalledWith({
        userId: "user-1",
        confirmEmail: "player@pathawakening.demo",
      });
      expect(screen.getByRole("status")).toHaveTextContent(
        "Deleted player account player@pathawakening.demo.",
      );
      expect(routerRefreshMock).toHaveBeenCalled();
    });
  });
});
