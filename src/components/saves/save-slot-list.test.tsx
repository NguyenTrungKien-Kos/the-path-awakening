import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SaveSlotList, type SaveSlotSummary } from "@/components/saves/save-slot-list";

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
  deleteSaveSlotAction: (...args: unknown[]) => deleteSaveSlotActionMock(...args),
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
  },
];

describe("SaveSlotList", () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    startSaveSlotActionMock.mockReset();
    deleteSaveSlotActionMock.mockReset();
  });

  it("renders Save I through Save V and shows Game Start for completed intro slots", () => {
    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="PLAYER" />);

    expect(screen.getByText("Save I")).toBeInTheDocument();
    expect(screen.getByText("Save II")).toBeInTheDocument();
    expect(screen.getByText("Save III")).toBeInTheDocument();
    expect(screen.getByText("Save IV")).toBeInTheDocument();
    expect(screen.getByText("Save V")).toBeInTheDocument();

    expect(screen.getByText("Kael")).toBeInTheDocument();
    const startLink = screen.getByRole("link", { name: "Game Start" });
    expect(startLink).toHaveAttribute("href", "/play/save-slot-1");
  });

  it("starts an empty save slot and navigates to /play/[saveId]", async () => {
    const user = userEvent.setup();
    startSaveSlotActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-slot-2",
      alreadyExists: false,
    });

    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="PLAYER" />);

    await user.click(screen.getByRole("button", { name: "Bắt đầu Save II" }));

    await waitFor(() => {
      expect(startSaveSlotActionMock).toHaveBeenCalledWith({ slotNumber: 2 });
      expect(pushMock).toHaveBeenCalledWith("/play/save-slot-2");
    });
  });

  it("requires dialog confirmation before calling deleteSaveSlotAction", async () => {
    const user = userEvent.setup();
    deleteSaveSlotActionMock.mockResolvedValueOnce({
      ok: true,
      deletedSlotNumber: 1,
    });

    render(<SaveSlotList slots={SAMPLE_SLOTS} userRole="PLAYER" />);

    await user.click(screen.getByRole("button", { name: "Xóa Save I" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/SaveDeletionLog/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Xác nhận xóa Save" }));

    await waitFor(() => {
      expect(deleteSaveSlotActionMock).toHaveBeenCalledWith({
        saveSlotId: "save-slot-1",
      });
      expect(refreshMock).toHaveBeenCalled();
    });
  });
});
