import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SaveSlotList,
  type SaveSlotSummary,
} from "@/components/saves/save-slot-list";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const startSaveSlotActionMock = vi.fn();
const deleteSaveSlotActionMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock("@/app/actions/save-actions", () => ({
  startSaveSlotAction: (...args: unknown[]) => startSaveSlotActionMock(...args),
  deleteSaveSlotAction: (...args: unknown[]) =>
    deleteSaveSlotActionMock(...args),
}));

const SAMPLE_SLOTS: SaveSlotSummary[] = [
  {
    id: "save-slot-1",
    slotNumber: 1,
    characterName: "Kael",
    pathway: "FLAMUS",
    level: 5,
    coin: 120,
    currentMap: "shivering_candle",
    hasCompletedIntro: true,
    isWorldPurified: false,
    title: null,
    playTimeSeconds: 600,
    updatedAt: "2026-12-01T00:00:00.000Z",
    equippedArmorSlug: "leather-armor",
    equippedWeaponSlug: "iron-longsword",
  },
];

describe("SaveSlotList", () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    startSaveSlotActionMock.mockReset();
    deleteSaveSlotActionMock.mockReset();
  });

  it("renders 5 save scrolls with dynamic character preview and empty silhouettes", () => {
    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="PLAYER" />);

    expect(screen.getByText("SAVE I")).toBeInTheDocument();
    expect(screen.getByText("SAVE II")).toBeInTheDocument();
    expect(screen.getByText("SAVE III")).toBeInTheDocument();
    expect(screen.getByText("SAVE IV")).toBeInTheDocument();
    expect(screen.getByText("SAVE V")).toBeInTheDocument();

    expect(screen.getByText("Kael")).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: /Kael: Nightwood Leather Armor, Iron Longsword/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("img", { name: /Empty save slot/i }),
    ).toHaveLength(4);
  });

  it("shows < GAME START > when clicking an existing save and navigates to /play/[saveId]", async () => {
    const user = userEvent.setup();
    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="PLAYER" />);

    await user.click(
      screen.getByRole("button", { name: /Select Save I: Kael/i }),
    );

    expect(screen.queryByText("SAVE II")).not.toBeInTheDocument();
    const gameStartButton = screen.getByRole("button", {
      name: /GAME START/i,
    });
    expect(gameStartButton).toBeInTheDocument();
    expect(screen.getByText(/Enter Shivering Candle/i)).toBeInTheDocument();

    await user.click(gameStartButton);

    expect(pushMock).toHaveBeenCalledWith("/play/save-slot-1");
    expect(startSaveSlotActionMock).not.toHaveBeenCalled();
  });

  it("initializes an empty save slot upon clicking < GAME START > and navigates to Intro Cutscene", async () => {
    const user = userEvent.setup();
    startSaveSlotActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-slot-2",
      alreadyExists: false,
    });

    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="PLAYER" />);

    await user.click(
      screen.getByRole("button", { name: /Select Save II \(Empty\)/i }),
    );
    expect(
      screen.getByRole("heading", { name: "SAVE II" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/New Journey \(Intro Cutscene\)/i),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /GAME START/i }));

    await waitFor(() => {
      expect(startSaveSlotActionMock).toHaveBeenCalledWith({ slotNumber: 2 });
      expect(pushMock).toHaveBeenCalledWith("/play/save-slot-2");
    });
  });

  it("allows returning from < GAME START > back to the 5 save scrolls", async () => {
    const user = userEvent.setup();
    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="PLAYER" />);

    await user.click(
      screen.getByRole("button", { name: /Select Save I: Kael/i }),
    );
    await user.click(
      screen.getByRole("button", { name: /Back to Save Slots/i }),
    );

    expect(screen.getByText("SAVE I")).toBeInTheDocument();
    expect(screen.getByText("SAVE V")).toBeInTheDocument();
  });

  it("requires dialog confirmation before calling deleteSaveSlotAction", async () => {
    const user = userEvent.setup();
    deleteSaveSlotActionMock.mockResolvedValueOnce({
      ok: true,
      deletedSlotNumber: 1,
    });

    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="PLAYER" />);

    await user.click(screen.getByRole("button", { name: "Delete Save I" }));
    const deleteDialog = screen.getByRole("dialog");
    expect(deleteDialog).toBeInTheDocument();
    expect(
      deleteDialog.querySelector("[data-slot='game-panel']"),
    ).toHaveAttribute("data-variant", "special-paper");
    expect(screen.queryByText(/SaveDeletionLog/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/will be removed from your active list/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Delete Save I\?/i)).not.toBeInTheDocument();

    const confirmBtn = screen.getByRole("button", {
      name: "Confirm Delete Save",
    });
    expect(confirmBtn).toHaveAttribute("data-variant", "red");
    expect(
      screen.getByRole("button", { name: "Cancel" }),
    ).toHaveAttribute("data-variant", "blue");

    await user.click(confirmBtn);

    await waitFor(() => {
      expect(deleteSaveSlotActionMock).toHaveBeenCalledWith({
        saveSlotId: "save-slot-1",
      });
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it("applies compact 5-column mobile landscape layout classes for Save Scrolls, Delete button, and GM banner", () => {
    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="GAME_MASTER" />);

    const grid = document.querySelector(
      "[aria-label='Choose 1 of 5 Save Slots']",
    );
    expect(grid?.className).toContain("[@media(max-height:500px)]:grid-cols-5");
    expect(grid?.className).toContain("[@media(max-height:500px)]:gap-2");

    const preview = screen.getByRole("img", {
      name: /Kael: Nightwood Leather Armor, Iron Longsword/i,
    });
    expect(preview.parentElement?.className).toContain(
      "[@media(max-height:500px)]:max-w-[64px]",
    );

    const deleteButton = screen.getByRole("button", { name: "Delete Save I" });
    expect(deleteButton.className).toContain("[@media(max-height:500px)]:h-7");
    expect(deleteButton.className).toContain("[@media(max-height:500px)]:w-7");

    expect(
      screen.getByText("Signed in as Game Master (Save Slots test mode).").className,
    ).toContain("[@media(max-height:500px)]:hidden");
    expect(screen.getByText("GM Test Mode").className).toContain(
      "[@media(max-height:500px)]:inline",
    );
  });
});
