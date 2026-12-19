import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChapterCompleteBanner } from "@/components/game/chapter-complete-banner";

describe("ChapterCompleteBanner", () => {
  it("displays Shivering Candle completion message, Guardian title, Lv.20+ stats, and dismiss action", () => {
    const onDismiss = vi.fn();

    render(
      <ChapterCompleteBanner
        open={true}
        characterName="Kaelen"
        title="Guardian of Shivering Candle"
        pathway="FLAMUS"
        level={20}
        coin={1250}
        onDismiss={onDismiss}
      />,
    );

    expect(
      screen.getByText(/CHAPTER I COMPLETE — SHIVERING CANDLE/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("dialog").querySelector("[data-slot='game-panel']"),
    ).toHaveAttribute("data-variant", "banner");
    expect(
      screen
        .getByText(/CHAPTER I COMPLETE — SHIVERING CANDLE/i)
        .closest("[data-slot='game-ribbon-title']"),
    ).toHaveAttribute("data-color", "yellow");
    expect(screen.getByText(/Congratulations, Kaelen!/i)).toBeInTheDocument();
    expect(
      screen.getByText("Guardian of Shivering Candle"),
    ).toBeInTheDocument();
    expect(screen.getByText("Lv.20")).toBeInTheDocument();
    expect(screen.getByText("1250 Coin")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open Codex/i }),
    ).toHaveAttribute("href", "/codex");
    expect(
      screen.getByRole("dialog").querySelector("[data-slot='game-panel']"),
    ).toHaveClass("ts-mobile-frame");

    fireEvent.click(
      screen.getByRole("button", { name: /Continue Exploring Shivering Candle/i }),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
