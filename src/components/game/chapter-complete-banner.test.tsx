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
        title="Người Bảo Hộ Shivering Candle"
        pathway="FLAMUS"
        level={20}
        coin={1250}
        onDismiss={onDismiss}
      />,
    );

    expect(
      screen.getByText(/HOÀN THÀNH CHƯƠNG I — SHIVERING CANDLE/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Chúc mừng Kaelen!/i)).toBeInTheDocument();
    expect(
      screen.getByText("Người Bảo Hộ Shivering Candle"),
    ).toBeInTheDocument();
    expect(screen.getByText("Lv.20")).toBeInTheDocument();
    expect(screen.getByText("1250 Coin")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Xem Bách Khoa/i }),
    ).toHaveAttribute("href", "/codex");

    fireEvent.click(
      screen.getByRole("button", { name: /Tiếp tục khám phá Shivering Candle/i }),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
