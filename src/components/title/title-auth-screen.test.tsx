import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TitleAuthScreen } from "@/components/title/title-auth-screen";
import { TitleScreenBackdrop } from "@/components/title/title-screen-backdrop";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("TitleAuthScreen", () => {
  it("renders THE PATH AWAKENING and login form without Codex link or bottom corner taglines", () => {
    render(<TitleAuthScreen mode="login" />);

    expect(
      screen.getByRole("heading", { name: "THE PATH AWAKENING" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("EMAIL")).toBeInTheDocument();
    expect(screen.getByLabelText("PASSWORD")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "LOGIN" })).toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /Codex/i })).not.toBeInTheDocument();
    expect(
      screen.queryByText("The Path Awakening · Shivering Candle"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("2D Pixel Dark Fantasy RPG"),
    ).not.toBeInTheDocument();

    const form = screen.getByRole("button", { name: "LOGIN" }).closest("form");
    const scrollWrapper = form?.closest('[data-slot="game-panel"]')?.parentElement;
    expect(scrollWrapper).toHaveClass(
      "items-center",
      "justify-center",
      "sm:flex-1",
      "[@media(max-height:500px)]:flex-none",
    );
    expect(scrollWrapper).not.toHaveClass("flex-1");
    expect(scrollWrapper).not.toHaveClass("sm:justify-start");

    const layoutContainer = scrollWrapper?.parentElement;
    expect(layoutContainer).toHaveClass(
      "justify-center",
      "gap-4",
      "sm:justify-between",
      "sm:gap-0",
      "[@media(max-height:500px)]:justify-center",
      "[@media(max-height:500px)]:gap-2",
    );

    const stage = screen.getByTestId("game-viewport-stage");
    const stageClasses = stage.className.split(/\s+/);
    expect(stageClasses).toContain("min-h-dvh");
    expect(stageClasses).toContain("md:overflow-hidden");
    expect(stageClasses).not.toContain("overflow-hidden");
    expect(stageClasses).toContain("md:w-[min(100vw,calc(100dvh*16/9))]");
    expect(stageClasses).toContain("md:h-[min(100dvh,calc(100vw*9/16))]");
    expect(screen.getAllByRole("button", { name: "LOGIN" })).toHaveLength(1);
  });

  it("keeps TitleScreenBackdrop locked to 16:9 GameViewportStage by default", () => {
    render(
      <TitleScreenBackdrop>
        <div>Save Slots</div>
      </TitleScreenBackdrop>,
    );

    const stage = screen.getByTestId("game-viewport-stage");
    const stageClasses = stage.className.split(/\s+/);
    expect(stage).toHaveAttribute("data-aspect-ratio", "16:9");
    expect(stageClasses).toContain("overflow-hidden");
    expect(stageClasses).toContain("w-[min(100vw,calc(100dvh*16/9))]");
    expect(stageClasses).toContain("h-[min(100dvh,calc(100vw*9/16))]");
  });
});
