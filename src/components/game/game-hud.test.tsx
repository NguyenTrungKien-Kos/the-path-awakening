import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GameHud } from "@/components/game/game-hud";

describe("GameHud", () => {
  it("renders character name, title, HP/MN bars, Coin, and triggers left action buttons", () => {
    const onOpenQuest = vi.fn();
    const onOpenInventory = vi.fn();
    const onOpenMap = vi.fn();
    const onOpenCodex = vi.fn();
    const onToggleMute = vi.fn();

    render(
      <GameHud
        characterName="Kael"
        title="Guardian of Shivering Candle"
        pathway="FLAMUS"
        level={15}
        hp={75}
        maxHp={100}
        mana={40}
        maxMana={60}
        coin={125}
        currentMapId="shivering_candle"
        isMuted={false}
        onOpenQuest={onOpenQuest}
        onOpenInventory={onOpenInventory}
        onOpenMap={onOpenMap}
        onOpenCodex={onOpenCodex}
        onToggleMute={onToggleMute}
      />,
    );

    expect(screen.getByText("Kael")).toBeInTheDocument();
    expect(screen.queryByAltText("Kael portrait")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Guardian of Shivering Candle"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Lv.15")).toBeInTheDocument();
    expect(screen.getByText("Flamus")).toBeInTheDocument();
    expect(screen.getByText("75/100")).toBeInTheDocument();
    expect(screen.getByText("40/60")).toBeInTheDocument();
    expect(screen.getByLabelText("Coin balance: 125")).toBeInTheDocument();

    const statusPanel = screen
      .getByTestId("hud-stat-bars")
      .closest("[data-slot='game-panel']");
    expect(statusPanel).toHaveClass(
      "w-72",
      "sm:w-84",
      "ts-hud-status-scale",
      "[@media(max-height:500px)]:w-84",
    );
    expect(statusPanel).not.toHaveClass("sm:min-w-88");
    expect(statusPanel).not.toHaveClass("[@media(max-height:500px)]:w-52");

    const nameRow = screen.getByText("Kael").parentElement?.parentElement;
    expect(nameRow).toHaveClass("[@media(max-height:500px)]:flex-nowrap");

    const hpBar = screen.getByRole("progressbar", { name: "HP Bar" });
    expect(hpBar).toHaveAttribute("aria-valuenow", "75");
    expect(hpBar).toHaveAttribute("aria-valuemax", "100");
    expect(hpBar.closest("[data-slot='game-stat-bar']")).toHaveAttribute(
      "data-color",
      "red",
    );

    const mnBar = screen.getByRole("progressbar", {
      name: "Mana Bar",
    });
    expect(mnBar).toHaveAttribute("aria-valuenow", "40");
    expect(mnBar.closest("[data-slot='game-stat-bar']")).toHaveAttribute(
      "data-color",
      "blue",
    );
    expect(screen.getByTestId("hud-stat-bars").className).toContain("flex-col");

    const questBtn = screen.getByRole("button", { name: /Open Quest Log/i });
    expect(questBtn).toHaveAttribute("data-slot", "game-button");
    expect(questBtn).toHaveAttribute("data-size", "small");
    expect(questBtn).toHaveAttribute("data-variant", "blue");
    expect(questBtn).toHaveClass(
      "[@media(max-height:500px)]:h-[56px]",
      "[@media(max-height:500px)]:w-[58px]",
    );
    expect(questBtn).not.toHaveClass("[@media(max-height:500px)]:size-9");

    const muteBtn = screen.getByRole("button", { name: "Mute game audio" });
    expect(muteBtn).toHaveAttribute("data-variant", "blue");

    const exitLink = screen.getByRole("link", { name: "Exit to Save Slots" });
    expect(exitLink).toHaveAttribute("href", "/saves");
    expect(exitLink).toHaveAttribute("data-variant", "red");

    expect(screen.getByText("Flamus").closest("[data-slot='game-ribbon-title']")).toHaveAttribute(
      "data-color",
      "red",
    );

    const mapNameSpan = screen.getByText("Shivering Candle");
    expect(mapNameSpan).toHaveClass(
      "[@media(max-height:500px)]:max-w-36",
      "[@media(max-height:500px)]:truncate",
    );
    const topRightRow = screen.getByTestId("hud-top-right-row");
    expect(topRightRow).toHaveClass("[@media(max-height:500px)]:flex-nowrap");
    const mapRibbon = mapNameSpan.closest("[data-slot='game-ribbon-title']");
    expect(mapRibbon).not.toBeNull();
    expect(
      Boolean(
        mapRibbon!.compareDocumentPosition(questBtn) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);

    fireEvent.click(questBtn);
    fireEvent.click(
      screen.getByRole("button", { name: /Open Equipment and Inventory/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Open World Map/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Open World Codex/i }),
    );
    fireEvent.click(muteBtn);

    expect(onOpenQuest).toHaveBeenCalledTimes(1);
    expect(onOpenInventory).toHaveBeenCalledTimes(1);
    expect(onOpenMap).toHaveBeenCalledTimes(1);
    expect(onOpenCodex).toHaveBeenCalledTimes(1);
    expect(onToggleMute).toHaveBeenCalledTimes(1);
  });

  it("updates mute aria-label when muted", () => {
    render(
      <GameHud
        characterName="Lyra"
        pathway="NONE"
        level={1}
        hp={100}
        maxHp={100}
        mana={60}
        maxMana={60}
        coin={0}
        currentMapId="shivering_candle"
        isMuted={true}
        onOpenQuest={vi.fn()}
        onOpenInventory={vi.fn()}
        onOpenMap={vi.fn()}
        onOpenCodex={vi.fn()}
        onToggleMute={vi.fn()}
      />,
    );

    expect(screen.getByText("Unawakened")).toBeInTheDocument();
    const unmuteBtn = screen.getByRole("button", { name: "Unmute game audio" });
    expect(unmuteBtn).toBeInTheDocument();
    expect(unmuteBtn).toHaveAttribute("data-variant", "red");
  });

  it("supports overlay HUD layout inside the full-screen 16:9 game stage", () => {
    render(
      <GameHud
        overlay={true}
        characterName="Kael"
        pathway="AQUAMUS"
        level={5}
        hp={120}
        maxHp={120}
        mana={80}
        maxMana={80}
        coin={50}
        currentMapId="east_late_night"
        isMuted={false}
        onOpenQuest={vi.fn()}
        onOpenInventory={vi.fn()}
        onOpenMap={vi.fn()}
        onOpenCodex={vi.fn()}
        onToggleMute={vi.fn()}
      />,
    );

    const header = screen.getByRole("banner", {
      name: "Character status and HUD controls",
    });
    expect(header.className).toContain("pointer-events-none");
    expect(header.className).toContain("relative");
    expect(screen.getByText("Aquamus")).toBeInTheDocument();

    const panels = header.querySelectorAll(":scope > [data-slot='game-panel']");
    expect(panels).toHaveLength(1);
    expect(panels[0]).toHaveAttribute("data-variant", "special-paper");
    expect(panels[0]).toHaveClass(
      "[@media(max-height:500px)]:absolute",
      "[@media(max-height:500px)]:top-0",
      "[@media(max-height:500px)]:left-0",
    );

    const topRightControls = screen.getByTestId("hud-top-right-controls");
    expect(topRightControls.className).toContain("pointer-events-auto");
    expect(topRightControls).toHaveClass(
      "ts-hud-actions-scale",
      "[@media(max-height:500px)]:absolute",
      "[@media(max-height:500px)]:top-0",
      "[@media(max-height:500px)]:right-0",
    );
    expect(topRightControls).not.toHaveAttribute("data-slot", "game-panel");
  });

  it("calls onBeforeExit on plain left-click of Exit to Save Slots", () => {
    const onBeforeExit = vi.fn();
    render(
      <GameHud
        characterName="Kael"
        pathway="FLAMUS"
        level={5}
        hp={100}
        maxHp={100}
        mana={60}
        maxMana={60}
        coin={10}
        currentMapId="shivering_candle"
        isMuted={false}
        onOpenQuest={vi.fn()}
        onOpenInventory={vi.fn()}
        onOpenMap={vi.fn()}
        onOpenCodex={vi.fn()}
        onToggleMute={vi.fn()}
        onBeforeExit={onBeforeExit}
      />,
    );

    const exitLink = screen.getByRole("link", { name: "Exit to Save Slots" });
    fireEvent.click(exitLink, { ctrlKey: true });
    expect(onBeforeExit).not.toHaveBeenCalled();

    fireEvent.click(exitLink, { button: 0 });
    expect(onBeforeExit).toHaveBeenCalledTimes(1);
  });

  it("shows loading state and ignores repeated clicks while isExiting is true", () => {
    const onBeforeExit = vi.fn();
    render(
      <GameHud
        characterName="Kael"
        pathway="FLAMUS"
        level={5}
        hp={100}
        maxHp={100}
        mana={60}
        maxMana={60}
        coin={10}
        currentMapId="shivering_candle"
        isMuted={false}
        isExiting={true}
        onOpenQuest={vi.fn()}
        onOpenInventory={vi.fn()}
        onOpenMap={vi.fn()}
        onOpenCodex={vi.fn()}
        onToggleMute={vi.fn()}
        onBeforeExit={onBeforeExit}
      />,
    );

    const exitLink = screen.getByRole("link", {
      name: "Saving progress and exiting to Save Slots",
    });
    expect(exitLink).toHaveAttribute("aria-disabled", "true");
    expect(exitLink).toHaveAttribute("aria-busy", "true");

    fireEvent.click(exitLink, { button: 0 });
    expect(onBeforeExit).not.toHaveBeenCalled();
  });

  it("renders red notification dots on the top-right corner of Quest, Inventory, and Map icons without a dot on Codex", () => {
    render(
      <GameHud
        characterName="Kael"
        pathway="FLAMUS"
        level={5}
        hp={100}
        maxHp={100}
        mana={60}
        maxMana={60}
        coin={10}
        currentMapId="shivering_candle"
        hasQuestNotification={true}
        hasInventoryNotification={true}
        hasMapNotification={true}
        isMuted={false}
        onOpenQuest={vi.fn()}
        onOpenInventory={vi.fn()}
        onOpenMap={vi.fn()}
        onOpenCodex={vi.fn()}
        onToggleMute={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("status", { name: "New quest notification" }),
    ).toHaveClass("bg-red-500", "-top-0.5", "-right-0.5");
    expect(
      screen.getByRole("status", { name: "New inventory notification" }),
    ).toHaveClass("bg-red-500", "-top-0.5", "-right-0.5");
    expect(
      screen.getByRole("status", { name: "New world map notification" }),
    ).toHaveClass("bg-red-500", "-top-0.5", "-right-0.5");
    expect(
      screen.queryByRole("status", { name: /bestiary|codex/i }),
    ).not.toBeInTheDocument();

    const questBtnWrapper = screen
      .getByRole("button", { name: /Open Quest Log/i })
      .parentElement;
    expect(questBtnWrapper?.querySelector(".bg-amber-400")).toBeNull();
  });

  it("renders music volume buttons and slider and notifies on volume changes", () => {
    const onChangeBgmVolume = vi.fn();
    render(
      <GameHud
        characterName="Kael"
        pathway="FLAMUS"
        level={5}
        hp={100}
        maxHp={100}
        mana={60}
        maxMana={60}
        coin={10}
        currentMapId="shivering_candle"
        isMuted={false}
        bgmVolume={0.5}
        onOpenQuest={vi.fn()}
        onOpenInventory={vi.fn()}
        onOpenMap={vi.fn()}
        onOpenCodex={vi.fn()}
        onToggleMute={vi.fn()}
        onChangeBgmVolume={onChangeBgmVolume}
      />,
    );

    expect(screen.getByTestId("music-volume-value")).toHaveTextContent("50%");

    fireEvent.click(screen.getByRole("button", { name: "Decrease music volume" }));
    expect(onChangeBgmVolume).toHaveBeenLastCalledWith(0.4);

    fireEvent.click(screen.getByRole("button", { name: "Increase music volume" }));
    expect(onChangeBgmVolume).toHaveBeenLastCalledWith(0.6);

    fireEvent.change(screen.getByRole("slider", { name: "Music volume" }), {
      target: { value: "85" },
    });
    expect(onChangeBgmVolume).toHaveBeenLastCalledWith(0.85);
  });

  it("collapses volume controls into a toggleable popover on short landscape viewports and renders Touch Controls toggle", () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query === "(max-height: 500px)",
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      })),
    });

    try {
      const onToggleTouchControls = vi.fn();
      const { rerender } = render(
        <GameHud
          characterName="Kael"
          pathway="FLAMUS"
          level={5}
          hp={100}
          maxHp={100}
          mana={60}
          maxMana={60}
          coin={10}
          currentMapId="shivering_candle"
          isMuted={false}
          bgmVolume={0.5}
          showTouchControlsToggle={true}
          touchControlsEnabled={true}
          onToggleTouchControls={onToggleTouchControls}
          onOpenQuest={vi.fn()}
          onOpenInventory={vi.fn()}
          onOpenMap={vi.fn()}
          onOpenCodex={vi.fn()}
          onToggleMute={vi.fn()}
        />,
      );

      // Volume controls hidden by default on short landscape (<= 500px height)
      expect(
        screen.queryByRole("group", { name: "Music volume controls" }),
      ).not.toBeInTheDocument();

      // Touch controls & volume toggles live in the same horizontal row before Exit
      const topRightRow = screen.getByTestId("hud-top-right-row");
      const volumeToggleBtn = screen.getByRole("button", {
        name: "Toggle music volume controls",
      });
      expect(volumeToggleBtn).toHaveAttribute("aria-expanded", "false");
      expect(volumeToggleBtn).toHaveAttribute("data-size", "small");
      expect(topRightRow).toContainElement(volumeToggleBtn);

      fireEvent.click(volumeToggleBtn);
      expect(volumeToggleBtn).toHaveAttribute("aria-expanded", "true");
      expect(
        screen.getByRole("group", { name: "Music volume controls" }),
      ).toBeInTheDocument();

      fireEvent.click(volumeToggleBtn);
      expect(
        screen.queryByRole("group", { name: "Music volume controls" }),
      ).not.toBeInTheDocument();

      // Touch controls toggle button
      const hideTouchBtn = screen.getByRole("button", {
        name: "Hide touch controls",
      });
      expect(hideTouchBtn).toHaveAttribute("aria-pressed", "true");
      expect(hideTouchBtn).toHaveAttribute("data-size", "small");
      expect(topRightRow).toContainElement(hideTouchBtn);
      const exitLink = screen.getByRole("link", { name: "Exit to Save Slots" });
      expect(
        Boolean(
          hideTouchBtn.compareDocumentPosition(exitLink) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);
      expect(
        Boolean(
          volumeToggleBtn.compareDocumentPosition(exitLink) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);
      fireEvent.click(hideTouchBtn);
      expect(onToggleTouchControls).toHaveBeenCalledTimes(1);

      rerender(
        <GameHud
          characterName="Kael"
          pathway="FLAMUS"
          level={5}
          hp={100}
          maxHp={100}
          mana={60}
          maxMana={60}
          coin={10}
          currentMapId="shivering_candle"
          isMuted={false}
          bgmVolume={0.5}
          showTouchControlsToggle={true}
          touchControlsEnabled={false}
          onToggleTouchControls={onToggleTouchControls}
          onOpenQuest={vi.fn()}
          onOpenInventory={vi.fn()}
          onOpenMap={vi.fn()}
          onOpenCodex={vi.fn()}
          onToggleMute={vi.fn()}
        />,
      );

      const showTouchBtn = screen.getByRole("button", {
        name: "Show touch controls",
      });
      expect(showTouchBtn).toHaveAttribute("aria-pressed", "false");
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });
});
