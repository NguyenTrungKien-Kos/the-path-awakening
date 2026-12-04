import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  VnDialogueModal,
  type VnDialogueStep,
} from "@/components/game/vn-dialogue-modal";

const SAMPLE_STEPS: readonly VnDialogueStep[] = [
  {
    npcCode: "elder",
    npcName: "Già Làng",
    contextKey: "intro_greeting",
    stepOrder: 2,
    speaker: "Già Làng",
    portraitKey: "portrait-elder",
    text: "Hãy lắng nghe tiếng gọi bên trong mình.",
  },
  {
    npcCode: "elder",
    npcName: "Già Làng",
    contextKey: "intro_greeting",
    stepOrder: 1,
    speaker: "Già Làng",
    portraitKey: "portrait-elder",
    text: "Chào mừng con đến với Shivering Candle.",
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
        npcName="Già Làng"
        steps={SAMPLE_STEPS}
        typingIntervalMs={0}
        onComplete={onCompleteMock}
        onClose={onCloseMock}
      />,
    );

    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(
      screen.getByText("Chào mừng con đến với Shivering Candle."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Tiếp theo/i }));

    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(
      screen.getByText("Hãy lắng nghe tiếng gọi bên trong mình."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));
    expect(onCompleteMock).toHaveBeenCalledTimes(1);
  });

  it("reveals typing text on Hiện nhanh and opens shop when hasShop is true", () => {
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
            text: "Ta luôn dự trữ thuốc hồi máu.",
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

    fireEvent.click(screen.getByRole("button", { name: /Hiện nhanh/i }));
    expect(
      screen.getByText("Ta luôn dự trữ thuốc hồi máu."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Mở Cửa Hàng/i }));
    expect(onOpenShopMock).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });
});
