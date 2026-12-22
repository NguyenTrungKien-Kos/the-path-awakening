import { existsSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
  GameSlotFrame,
  GameStatBar,
  getAvatarByIndex,
  getBarFillSprite,
  getRibbonSprite,
  getSmallButtonSprite,
  getSmallSquareButtonSprite,
  getTinyButtonSprite,
  NPC_AVATAR_MAP,
  resolveTinySwordsAvatar,
  TINY_SWORDS_AVATARS,
  TINY_SWORDS_BAR_BASES,
  TINY_SWORDS_BIG_BUTTONS,
  TINY_SWORDS_CURSORS,
  TINY_SWORDS_ICONS,
  TINY_SWORDS_PANELS,
  TINY_SWORDS_SLOTS,
  type GameButtonVariant,
  type GamePanelVariant,
  type GameRibbonColor,
  type GameRibbonSize,
} from "@/components/ui/tiny-swords";

function publicPath(assetUrl: string): string {
  return path.join(process.cwd(), "public", assetUrl.replace(/^\//, ""));
}

describe("Tiny Swords UI Assets & Avatar Mapping", () => {
  it("resolves every exported asset file in public/assets/ui/tiny-swords/", () => {
    const urls: string[] = [
      ...Object.values(TINY_SWORDS_PANELS).map((p) => p.src),
      ...Object.values(TINY_SWORDS_SLOTS).map((s) => s.src),
      TINY_SWORDS_BIG_BUTTONS.blue.regular.src,
      TINY_SWORDS_BIG_BUTTONS.blue.pressed.src,
      TINY_SWORDS_BIG_BUTTONS.red.regular.src,
      TINY_SWORDS_BIG_BUTTONS.red.pressed.src,
      getSmallButtonSprite("blue", "round", false),
      getSmallButtonSprite("blue", "round", true),
      getSmallButtonSprite("blue", "square", false),
      getSmallButtonSprite("blue", "square", true),
      getSmallButtonSprite("red", "round", false),
      getSmallButtonSprite("red", "round", true),
      getSmallButtonSprite("red", "square", false),
      getSmallButtonSprite("red", "square", true),
      getSmallSquareButtonSprite("green", false),
      getSmallSquareButtonSprite("green", true),
      getTinyButtonSprite("blue", "round"),
      getTinyButtonSprite("blue", "square"),
      getTinyButtonSprite("red", "round"),
      getTinyButtonSprite("red", "square"),
      TINY_SWORDS_BAR_BASES.big.src,
      TINY_SWORDS_BAR_BASES.small.src,
      getBarFillSprite("big", "red"),
      getBarFillSprite("big", "blue"),
      getBarFillSprite("big", "purple"),
      getBarFillSprite("big", "green"),
      getBarFillSprite("small", "red"),
      getBarFillSprite("small", "blue"),
      getBarFillSprite("small", "purple"),
      getBarFillSprite("small", "green"),
      ...Object.values(TINY_SWORDS_CURSORS),
      ...Object.values(TINY_SWORDS_ICONS),
      ...TINY_SWORDS_AVATARS,
    ];

    for (const size of ["big", "small", "tag"] as const) {
      for (const color of ["blue", "red", "yellow", "purple", "black"] as const) {
        urls.push(getRibbonSprite(size, color));
      }
    }

    for (const url of urls) {
      expect(existsSync(publicPath(url)), `Missing asset: ${url}`).toBe(true);
    }
  });

  it("maps all 5 village NPCs and player portraits to distinct Tiny Swords avatars", () => {
    const npcCodes = ["elder", "luna", "bloomer", "gareth", "orin", "player"] as const;
    const resolved = npcCodes.map((code) => resolveTinySwordsAvatar(code));
    expect(new Set(resolved).size).toBe(npcCodes.length);

    expect(resolveTinySwordsAvatar("portrait-elder")).toBe(NPC_AVATAR_MAP.elder);
    expect(resolveTinySwordsAvatar("npc-luna")).toBe(NPC_AVATAR_MAP.luna);
    expect(resolveTinySwordsAvatar("unknown-portrait", "orin")).toBe(NPC_AVATAR_MAP.orin);
    expect(resolveTinySwordsAvatar("unknown-key")).toBe(getAvatarByIndex(1));
    expect(getAvatarByIndex(-5)).toBe(TINY_SWORDS_AVATARS[0]);
    expect(getAvatarByIndex(99)).toBe(TINY_SWORDS_AVATARS[24]);
  });
});

describe("GamePanel", () => {
  it.each<GamePanelVariant>(["banner", "regular-paper", "special-paper", "wood-table"])(
    "renders %s variant with 9-slice border-image metadata",
    (variant) => {
      render(
        <GamePanel variant={variant} data-testid={`panel-${variant}`}>
          Panel Body
        </GamePanel>,
      );

      const panel = screen.getByTestId(`panel-${variant}`);
      expect(panel).toHaveAttribute("data-slot", "game-panel");
      expect(panel).toHaveAttribute("data-variant", variant);
      expect(panel.style.borderImageSource).toContain(TINY_SWORDS_PANELS[variant].src);
      expect(panel).toHaveTextContent("Panel Body");
    },
  );

  it("supports scale and asChild composition", () => {
    render(
      <GamePanel variant="special-paper" scale="lg" asChild>
        <section aria-label="Quest Details">Inside Section</section>
      </GamePanel>,
    );

    const section = screen.getByRole("region", { name: "Quest Details" });
    expect(section).toHaveAttribute("data-scale", "lg");
    expect(section).toHaveTextContent("Inside Section");
  });
});

describe("GameButton", () => {
  it.each<GameButtonVariant>(["blue", "red"])(
    "toggles big %s button between regular and pressed sprites on pointer & keyboard interaction",
    async (variant) => {
      const user = userEvent.setup();
      const onClick = vi.fn();

      render(
        <GameButton variant={variant} size="big" onClick={onClick}>
          Confirm
        </GameButton>,
      );

      const button = screen.getByRole("button", { name: "Confirm" });
      expect(button).toHaveAttribute("data-state", "regular");
      expect(button.style.borderImageSource).toContain(`big-${variant}-regular.png`);

      fireEvent.pointerDown(button, { button: 0 });
      expect(button).toHaveAttribute("data-state", "pressed");
      expect(button.style.borderImageSource).toContain(`big-${variant}-pressed.png`);

      fireEvent.pointerUp(button, { button: 0 });
      expect(button).toHaveAttribute("data-state", "regular");
      expect(button.style.borderImageSource).toContain(`big-${variant}-regular.png`);

      fireEvent.keyDown(button, { key: "Enter" });
      expect(button).toHaveAttribute("data-state", "pressed");
      fireEvent.keyUp(button, { key: "Enter" });
      expect(button).toHaveAttribute("data-state", "regular");

      await user.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    },
  );

  it("renders small round/square and tiny variants and honors controlled pressed & disabled states", () => {
    const { rerender } = render(
      <GameButton variant="blue" size="small" shape="round" pressed aria-label="Sound">
        S
      </GameButton>,
    );

    const btn = screen.getByRole("button", { name: "Sound" });
    expect(btn).toHaveAttribute("data-shape", "round");
    expect(btn).toHaveAttribute("data-state", "pressed");
    expect(btn.style.backgroundImage).toContain("small-blue-round-pressed.png");

    rerender(
      <GameButton variant="red" size="tiny" shape="square" disabled aria-label="Close">
        X
      </GameButton>,
    );

    const tinyBtn = screen.getByRole("button", { name: "Close" });
    expect(tinyBtn).toBeDisabled();
    expect(tinyBtn).toHaveAttribute("data-state", "regular");
    expect(tinyBtn.className).toContain("ts-cursor-not-allowed");
    expect(tinyBtn.style.backgroundImage).toContain("tiny-red-square.png");
  });
});

describe("GameStatBar", () => {
  it("renders HP (red), Mana (blue), Boss (purple), and Stamina (green) bars with clamped fill width", () => {
    render(
      <div>
        <GameStatBar value={75} max={100} tone="hp" label="HP" />
        <GameStatBar value={30} max={60} tone="mana" label="MP" />
        <GameStatBar value={250} max={200} tone="boss" size="small" label="Warlordz" />
        <GameStatBar value={-10} max={100} tone="stamina" size="small" label="Stamina" />
      </div>,
    );

    const bars = screen.getAllByRole("progressbar");
    expect(bars).toHaveLength(4);

    expect(bars[0]).toHaveAttribute("aria-valuenow", "75");
    expect(bars[0].closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-color", "red");
    expect(
      bars[0].querySelector("[data-slot='game-stat-bar-fill']")?.getAttribute("style"),
    ).toContain("width: 75%");
    expect(
      bars[0].querySelector("[data-slot='game-stat-bar-fill']")?.getAttribute("style"),
    ).toContain("big-bar-fill-red.png");

    expect(bars[1]).toHaveAttribute("aria-valuenow", "30");
    expect(bars[1].closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-color", "blue");
    expect(
      bars[1].querySelector("[data-slot='game-stat-bar-fill']")?.getAttribute("style"),
    ).toContain("width: 50%");

    // Clamped upper bound
    expect(bars[2]).toHaveAttribute("aria-valuenow", "200");
    expect(bars[2].closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-color", "purple");
    expect(
      bars[2].querySelector("[data-slot='game-stat-bar-fill']")?.getAttribute("style"),
    ).toContain("small-bar-fill-purple.png");

    // Clamped lower bound
    expect(bars[3]).toHaveAttribute("aria-valuenow", "0");
    expect(bars[3].closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-color", "green");
    expect(
      bars[3].querySelector("[data-slot='game-stat-bar-fill']")?.getAttribute("style"),
    ).toContain("width: 0%");
  });

  it("handles max=0 gracefully without NaN", () => {
    render(<GameStatBar value={10} max={0} tone="exp" label="EXP" />);
    const bar = screen.getByRole("progressbar", { name: "EXP" });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(bar.closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-percent", "0");
  });
});

describe("GameRibbonTitle", () => {
  it.each<GameRibbonColor>(["blue", "red", "yellow", "purple", "black"])(
    "renders %s ribbon across sizes",
    (color) => {
      const sizes: GameRibbonSize[] = ["big", "small", "tag"];
      render(
        <div>
          {sizes.map((size) => (
            <GameRibbonTitle
              key={size}
              color={color}
              size={size}
              as={size === "tag" ? "span" : "h2"}
            >
              {`${color}-${size}`}
            </GameRibbonTitle>
          ))}
        </div>,
      );

      for (const size of sizes) {
        const el = screen.getByText(`${color}-${size}`);
        expect(el).toHaveAttribute("data-color", color);
        expect(el).toHaveAttribute("data-size", size);
        expect(el.style.borderImageSource).toContain(getRibbonSprite(size, color));
      }
    },
  );
});

describe("GameSlotFrame", () => {
  it("renders static and interactive slot frames with selected reticle and badge", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <div>
        <GameSlotFrame variant="banner" size="sm" badge="x3">
          <span>Herb</span>
        </GameSlotFrame>
        <GameSlotFrame
          variant="wood-table"
          size="lg"
          selected
          badge="Lv.5"
          aria-label="Equipped Sword"
          onClick={onSelect}
        >
          <span>Blade</span>
        </GameSlotFrame>
      </div>,
    );

    const staticSlot = screen.getByText("Herb").closest("[data-slot='game-slot-frame']");
    expect(staticSlot?.tagName).toBe("DIV");
    expect(staticSlot).toHaveAttribute("data-variant", "banner");
    expect(staticSlot).toHaveTextContent("x3");

    const interactiveSlot = screen.getByRole("button", { name: "Equipped Sword" });
    expect(interactiveSlot).toHaveAttribute("data-variant", "wood-table");
    expect(interactiveSlot).toHaveAttribute("data-selected", "true");
    expect(interactiveSlot).toHaveAttribute("aria-pressed", "true");
    expect(interactiveSlot.style.borderImageSource).toContain(
      TINY_SWORDS_SLOTS["wood-table"].src,
    );

    await user.click(interactiveSlot);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
