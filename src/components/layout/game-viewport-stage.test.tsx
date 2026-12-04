import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";

describe("GameViewportStage", () => {
  it("renders a fixed 16:9 non-scrolling stage container", () => {
    render(
      <GameViewportStage>
        <div>Game Content</div>
      </GameViewportStage>,
    );

    const stage = screen.getByTestId("game-viewport-stage");
    expect(stage).toHaveAttribute("data-aspect-ratio", "16:9");
    expect(stage.className).toContain("overflow-hidden");
    expect(stage.className).toContain("w-[min(100vw,calc(100dvh*16/9))]");
    expect(stage.className).toContain("h-[min(100dvh,calc(100vw*9/16))]");
    expect(screen.getByText("Game Content")).toBeInTheDocument();
  });
});
