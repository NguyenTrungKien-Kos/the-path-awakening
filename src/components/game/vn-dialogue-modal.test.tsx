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

    const portraitImg = screen.getByRole("img", { name: "Village Elder" });
    expect(portraitImg).toHaveAttribute(
      "src",
      "/assets/ui/tiny-swords/avatars/avatar-14.png",
    );
    expect(portraitImg.closest("[data-slot='game-panel']")).toHaveAttribute(
      "data-variant",
      "banner",
    );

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

    fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
    expect(
      screen.getByText("I always keep healing potions stocked."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open Shop/i }));
    expect(onOpenShopMock).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });
});
