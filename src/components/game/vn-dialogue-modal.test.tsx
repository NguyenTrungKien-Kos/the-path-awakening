import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  VnDialogueModal,
  type VnDialogueStep,
} from "@/components/game/vn-dialogue-modal";

const SAMPLE_STEPS: readonly VnDialogueStep[] = [
  {
    npcCode: "elder",
    npcName: "Village Elder",
    contextKey: "intro_greeting",
    stepOrder: 2,
    speaker: "Village Elder",
    portraitKey: "portrait-elder",
    text: "Listen to the calling within yourself.",
  },
  {
    npcCode: "elder",
    npcName: "Village Elder",
    contextKey: "intro_greeting",
    stepOrder: 1,
    speaker: "Village Elder",
    portraitKey: "portrait-elder",
    text: "Welcome to Shivering Candle, child.",
  },
];

describe("VnDialogueModal", () => {
  it("orders steps by stepOrder, advances through DB dialogue, and invokes onComplete", () => {
    const onCompleteMock = vi.fn();
    const onCloseMock = vi.fn();

    render(
      <VnDialogueModal
        open={true}
        npcCode="elder"
        npcName="Village Elder"
        steps={SAMPLE_STEPS}
        typingIntervalMs={0}
        onComplete={onCompleteMock}
        onClose={onCloseMock}
      />,
    );

    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(
      screen.getByText("Welcome to Shivering Candle, child."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "Village Elder" }),
    ).not.toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass(
      "[@media(max-height:500px)]:top-auto",
      "[@media(max-height:500px)]:w-[min(32rem,76vw)]",
      "[@media(max-height:500px)]:max-w-[76vw]",
      "[@media(max-height:500px)]:max-h-[44dvh]",
      "[@media(max-height:500px)]:translate-y-0",
    );
    const outerPanel = dialog.querySelector("[data-slot='game-panel']");
    expect(outerPanel).toHaveAttribute("data-variant", "banner");
    expect(outerPanel).toHaveClass("ts-mobile-frame");
    expect(outerPanel).not.toHaveClass("ts-modal-zoom");
    expect(outerPanel).not.toHaveClass("[@media(max-height:500px)]:w-[42rem]");
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeInTheDocument();

    const textBox = screen
      .getByText("Welcome to Shivering Candle, child.")
      .closest("[data-slot='game-panel']");
    expect(textBox).toHaveClass("min-h-28", "[@media(max-height:500px)]:min-h-10");

    fireEvent.click(screen.getByRole("button", { name: /Next/i }));

    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(
      screen.getByText("Listen to the calling within yourself."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Continue/i }));
    expect(onCompleteMock).toHaveBeenCalledTimes(1);
  });

  it("reveals typing text on Skip Typing and opens shop when hasShop is true", () => {
    vi.useFakeTimers();
    const onOpenShopMock = vi.fn();

    render(
      <VnDialogueModal
        open={true}
        npcCode="bloomer"
        npcName="Bloomer"
        steps={[
          {
            npcCode: "bloomer",
            npcName: "Bloomer",
            contextKey: "idle",
            stepOrder: 1,
            speaker: "Bloomer",
            portraitKey: "portrait-bloomer",
            text: "I always keep healing potions stocked.",
          },
        ]}
        hasShop={true}
        typingIntervalMs={20}
        onOpenShop={onOpenShopMock}
        onComplete={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(40);
    });

    expect(
      screen.queryByRole("button", { name: /Reveal All/i }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
    expect(
      screen.getByText("I always keep healing potions stocked."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open Shop/i }));
    expect(onOpenShopMock).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });
});
