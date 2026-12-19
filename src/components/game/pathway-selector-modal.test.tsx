import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PathwaySelectorModal } from "@/components/game/pathway-selector-modal";

const awakenPathwayActionMock = vi.fn();

vi.mock("@/app/actions/gameplay-actions", () => ({
  awakenPathwayAction: (...args: unknown[]) =>
    awakenPathwayActionMock(...args),
}));

describe("PathwaySelectorModal", () => {
  beforeEach(() => {
    awakenPathwayActionMock.mockReset();
  });

  it("displays all 3 Pathway Sparks, updates lore & skill stats on click, and submits selection", async () => {
    const onAwakenedMock = vi.fn();
    awakenPathwayActionMock.mockResolvedValueOnce({
      ok: true,
      saveSlotId: "save-1",
      pathway: "AQUAMUS",
      unlockedQuestCode: "MQ1",
    });

    render(
      <PathwaySelectorModal
        open={true}
        saveSlotId="save-1"
        onAwakened={onAwakenedMock}
      />,
    );

    const confirmBtn = screen.getByRole("button", {
      name: /Confirm Awakening/i,
    });
    expect(confirmBtn).toBeDisabled();

    const radiogroup = screen.getByRole("radiogroup", {
      name: "Choose a Pathway Spark emblem",
    });
    expect(radiogroup).toHaveClass(
      "grid-cols-3",
      "[@media(max-height:500px)]:gap-2",
    );

    const flamusRadio = screen.getByRole("radio", { name: /Flamus/i });
    const aquamusRadio = screen.getByRole("radio", { name: /Aquamus/i });
    const bloomusRadio = screen.getByRole("radio", { name: /Bloomus/i });

    expect(flamusRadio).toBeInTheDocument();
    expect(aquamusRadio).toBeInTheDocument();
    expect(bloomusRadio).toBeInTheDocument();
    expect(
      flamusRadio.querySelector("[data-slot='game-panel']"),
    ).toHaveAttribute("data-variant", "special-paper");
    expect(
      flamusRadio.querySelector("[data-slot='game-ribbon-title']"),
    ).toHaveAttribute("data-color", "red");

    fireEvent.click(flamusRadio);
    expect(flamusRadio).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/Flamus — First Flame/i)).toBeInTheDocument();
    expect(screen.getByText(/20 Mana/i)).toBeInTheDocument();

    fireEvent.click(bloomusRadio);
    expect(bloomusRadio).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/Bloomus — Seed Grow/i)).toBeInTheDocument();
    expect(screen.getByText(/18 Mana/i)).toBeInTheDocument();

    fireEvent.click(aquamusRadio);
    expect(aquamusRadio).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/Aquamus — High Flow/i)).toBeInTheDocument();
    expect(screen.getByText(/16 Mana/i)).toBeInTheDocument();
    expect(confirmBtn).toBeEnabled();

    await act(async () => {
      fireEvent.click(confirmBtn);
    });

    expect(awakenPathwayActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      pathway: "AQUAMUS",
    });
    expect(onAwakenedMock).toHaveBeenCalledWith("AQUAMUS");
  });

  it("renders inline alert when awakenPathwayAction returns an error", async () => {
    const onAwakenedMock = vi.fn();
    awakenPathwayActionMock.mockResolvedValueOnce({
      ok: false,
      error: "This character has already awakened a Pathway and cannot choose again.",
    });

    render(
      <PathwaySelectorModal
        open={true}
        saveSlotId="save-1"
        onAwakened={onAwakenedMock}
      />,
    );

    fireEvent.click(screen.getByRole("radio", { name: /Flamus/i }));

    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Confirm Awakening/i }),
      );
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This character has already awakened a Pathway and cannot choose again.",
    );
    expect(onAwakenedMock).not.toHaveBeenCalled();
  });
});
