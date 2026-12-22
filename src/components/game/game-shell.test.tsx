import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameCanvasProps } from "@/components/game/game-canvas";
import { GameShell } from "@/components/game/game-shell";

let latestCanvasProps: GameCanvasProps | null = null;
const pushMock = vi.fn();
const refreshMock = vi.fn();
const saveCheckpointActionMock = vi.fn();
const reportQuestProgressActionMock = vi.fn();
const acceptQuestActionMock = vi.fn();
const completeQuestActionMock = vi.fn();
const deliverCrystalToOrinActionMock = vi.fn();

vi.mock("next/dynamic", () => ({
  default: () => {
    return function MockDynamicCanvas(props: GameCanvasProps) {
      latestCanvasProps = props;
      return <div data-testid="mock-game-canvas" />;
    };
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock("@/app/actions/gameplay-actions", () => ({
  saveCheckpointAction: (...args: unknown[]) =>
    saveCheckpointActionMock(...args),
}));

vi.mock("@/app/actions/quest-actions", () => ({
  reportQuestProgressAction: (...args: unknown[]) =>
    reportQuestProgressActionMock(...args),
  acceptQuestAction: (...args: unknown[]) => acceptQuestActionMock(...args),
  completeQuestAction: (...args: unknown[]) => completeQuestActionMock(...args),
  deliverCrystalToOrinAction: (...args: unknown[]) =>
    deliverCrystalToOrinActionMock(...args),
}));

const BASE_SAVE = {
  id: "save-1",
  slotNumber: 1,
  characterName: "Kael",
  title: null,
  pathway: "FLAMUS" as const,
  level: 10,
  exp: 0,
  hp: 150,
  maxHp: 150,
  mana: 90,
  maxMana: 90,
  baseAtk: 20,
  baseDef: 10,
  coin: 50,
  currentMap: "south_late_night",
  posX: 160,
  posY: 160,
  isWorldPurified: false,
};

describe("GameShell Boss Bar, Controls & Auto-Save", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T00:35:00.000"));
    latestCanvasProps = null;
    pushMock.mockReset();
    refreshMock.mockReset();
    saveCheckpointActionMock.mockReset();
    reportQuestProgressActionMock.mockReset();
    acceptQuestActionMock.mockReset();
    completeQuestActionMock.mockReset();
    deliverCrystalToOrinActionMock.mockReset();
    saveCheckpointActionMock.mockResolvedValue({
      ok: true,
      saveSlotId: "save-1",
      currentMap: "south_late_night",
      posX: 160,
      posY: 160,
      level: 10,
      exp: 0,
      hp: 150,
      maxHp: 150,
      mana: 90,
      maxMana: 90,
      baseAtk: 20,
      baseDef: 10,
      coin: 50,
      playTimeSeconds: 0,
      levelsGained: 0,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders BigBar + Ribbon_Red Boss HP bar and [E] interaction prompt without controls guide, Save Checkpoint, or Auto-save panel", () => {
    render(
      <GameShell
        initialSave={BASE_SAVE}
        initialInventory={[]}
        initialQuests={[]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    expect(screen.queryByText(/WASD \/ Arrows/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Approach an NPC/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Save Checkpoint/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Auto-sav/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Active Boss Health" }),
    ).not.toBeInTheDocument();

    act(() => {
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 10,
        exp: 0,
        hp: 150,
        maxHp: 150,
        mana: 90,
        maxMana: 90,
        coin: 50,
        currentMapId: "south_late_night",
        posX: 160,
        posY: 160,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [1, 2.6, 11],
        activeBuffs: {
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        },
        activeBoss: {
          slug: "the-big-wrecker",
          name: "The Big Wrecker",
          level: 10,
          hp: 320,
          maxHp: 500,
        },
      });
      latestCanvasProps?.onNearbyTargetChange?.({
        kind: "npc",
        npcCode: "elder",
        displayName: "Village Elder",
        distancePx: 12,
      });
    });

    const bossRegion = screen.getByRole("region", { name: "Active Boss Health" });
    expect(bossRegion).toHaveClass(
      "ts-hud-boss-position",
      "w-64",
      "sm:w-80",
      "[@media(max-height:500px)]:w-80",
    );
    expect(bossRegion).not.toHaveClass("[@media(max-height:500px)]:top-14");
    expect(bossRegion).not.toHaveClass("[@media(max-height:500px)]:w-52");
    expect(bossRegion).toHaveTextContent("The Big Wrecker (Lv.10)");
    expect(bossRegion).toHaveTextContent("320/500");
    expect(bossRegion.querySelector("img")).toBeNull();

    const bossPanel = bossRegion.querySelector("[data-slot='game-panel']");
    const bossRibbon = screen
      .getByText("The Big Wrecker (Lv.10)")
      .closest("[data-slot='game-ribbon-title']");
    expect(bossPanel).not.toBeNull();
    expect(bossPanel).toHaveClass("ts-hud-boss-scale");
    expect(bossRibbon).not.toBeNull();
    expect(bossRibbon).toHaveClass("whitespace-nowrap");
    expect(bossPanel).toContainElement(bossRibbon as HTMLElement);
    expect(bossRibbon?.parentElement).toHaveClass("flex", "justify-center");

    const bossBar = screen.getByRole("progressbar", { name: "The Big Wrecker HP Bar" });
    expect(bossBar.closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-size", "big");
    expect(bossBar.closest("[data-slot='game-stat-bar']")).toHaveAttribute("data-color", "red");

    expect(
      screen.queryByRole("button", { name: "[E] Talk to Village Elder" }),
    ).not.toBeInTheDocument();

    act(() => {
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 20,
        exp: 0,
        hp: 250,
        maxHp: 250,
        mana: 120,
        maxMana: 120,
        coin: 50,
        currentMapId: "warlordz_sanctum",
        posX: 160,
        posY: 160,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [1, 2.6, 11],
        activeBuffs: {
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        },
        activeBoss: {
          slug: "warlordz",
          name: "Warlordz",
          level: 20,
          hp: 628,
          maxHp: 1200,
        },
      });
    });

    const warlordzRegion = screen.getByRole("region", { name: "Active Boss Health" });
    expect(warlordzRegion).toHaveTextContent("Warlordz (Lv.20)");
    expect(warlordzRegion).toHaveTextContent("628/1200");
    expect(warlordzRegion.querySelector("img")).toBeNull();
  });

  it("automatically saves latest progress, coin, EXP, and play time after changes without any manual button", async () => {
    saveCheckpointActionMock.mockResolvedValue({
      ok: true,
      saveSlotId: "save-1",
      currentMap: "south_late_night",
      posX: 215,
      posY: 185,
      level: 10,
      exp: 35,
      hp: 132,
      maxHp: 150,
      mana: 78,
      maxMana: 90,
      baseAtk: 20,
      baseDef: 10,
      coin: 65,
      playTimeSeconds: 2,
      levelsGained: 0,
    });

    render(
      <GameShell
        initialSave={BASE_SAVE}
        initialInventory={[]}
        initialQuests={[]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    await act(async () => {
      vi.advanceTimersByTime(1000);
      latestCanvasProps?.onExpEarned?.(35);
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 10,
        exp: 35,
        hp: 132,
        maxHp: 150,
        mana: 78,
        maxMana: 90,
        coin: 65,
        currentMapId: "south_late_night",
        posX: 215,
        posY: 185,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [1, 2.6, 11],
        activeBuffs: {
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        },
        activeBoss: null,
      });
    });

    expect(saveCheckpointActionMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(3500);
      await Promise.resolve();
    });

    expect(saveCheckpointActionMock).toHaveBeenCalledTimes(1);
    expect(saveCheckpointActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      currentMap: "south_late_night",
      posX: 215,
      posY: 185,
      hp: 132,
      mana: 78,
      coinGained: 15,
      expGained: 35,
      playTimeDeltaSeconds: 4,
    });
  });

  it("serializes overlapping saves and immediately persists newer progress made while saving", async () => {
    let resolveFirstSave!: (value: unknown) => void;
    const firstSavePromise = new Promise((resolve) => {
      resolveFirstSave = resolve;
    });

    saveCheckpointActionMock
      .mockImplementationOnce(() => firstSavePromise)
      .mockResolvedValueOnce({
        ok: true,
        saveSlotId: "save-1",
        currentMap: "south_late_night",
        posX: 280,
        posY: 220,
        level: 10,
        exp: 25,
        hp: 120,
        maxHp: 150,
        mana: 80,
        maxMana: 90,
        baseAtk: 20,
        baseDef: 10,
        coin: 75,
        playTimeSeconds: 2,
        levelsGained: 0,
      });

    render(
      <GameShell
        initialSave={BASE_SAVE}
        initialInventory={[]}
        initialQuests={[]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    // Move and trigger debounce auto-save
    await act(async () => {
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 10,
        exp: 0,
        hp: 140,
        maxHp: 150,
        mana: 85,
        maxMana: 90,
        coin: 60,
        currentMapId: "south_late_night",
        posX: 200,
        posY: 170,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [1, 2.6, 11],
        activeBuffs: {
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        },
        activeBoss: null,
      });
      vi.advanceTimersByTime(3500);
    });

    expect(saveCheckpointActionMock).toHaveBeenCalledTimes(1);

    // While first save is in-flight, player earns more EXP, coins, and moves again
    await act(async () => {
      vi.advanceTimersByTime(1000);
      latestCanvasProps?.onExpEarned?.(25);
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 10,
        exp: 25,
        hp: 120,
        maxHp: 150,
        mana: 80,
        maxMana: 90,
        coin: 75,
        currentMapId: "south_late_night",
        posX: 280,
        posY: 220,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [1, 2.6, 11],
        activeBuffs: {
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        },
        activeBoss: null,
      });
    });

    // Should NOT start a concurrent save while first is in-flight
    expect(saveCheckpointActionMock).toHaveBeenCalledTimes(1);

    // Resolve first save -> should immediately flush the newer state with deltas only for the new progress
    await act(async () => {
      resolveFirstSave({
        ok: true,
        saveSlotId: "save-1",
        currentMap: "south_late_night",
        posX: 200,
        posY: 170,
        level: 10,
        exp: 0,
        hp: 140,
        maxHp: 150,
        mana: 85,
        maxMana: 90,
        baseAtk: 20,
        baseDef: 10,
        coin: 60,
        playTimeSeconds: 1,
        levelsGained: 0,
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(saveCheckpointActionMock).toHaveBeenCalledTimes(2);
    expect(saveCheckpointActionMock).toHaveBeenNthCalledWith(2, {
      saveSlotId: "save-1",
      currentMap: "south_late_night",
      posX: 280,
      posY: 220,
      hp: 120,
      mana: 80,
      coinGained: 15,
      expGained: 25,
      playTimeDeltaSeconds: 1,
    });
  });

  it("flushes unsaved progress before navigating when clicking Exit to Save Slots", async () => {
    saveCheckpointActionMock.mockResolvedValue({
      ok: true,
      saveSlotId: "save-1",
      currentMap: "south_late_night",
      posX: 195,
      posY: 165,
      level: 10,
      exp: 0,
      hp: 150,
      maxHp: 150,
      mana: 90,
      maxMana: 90,
      baseAtk: 20,
      baseDef: 10,
      coin: 55,
      playTimeSeconds: 1,
      levelsGained: 0,
    });

    render(
      <GameShell
        initialSave={BASE_SAVE}
        initialInventory={[]}
        initialQuests={[]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    await act(async () => {
      vi.advanceTimersByTime(1000);
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 10,
        exp: 0,
        hp: 150,
        maxHp: 150,
        mana: 90,
        maxMana: 90,
        coin: 55,
        currentMapId: "south_late_night",
        posX: 195,
        posY: 165,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [1, 2.6, 11],
        activeBuffs: {
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        },
        activeBoss: null,
      });
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("link", { name: "Exit to Save Slots" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(saveCheckpointActionMock).toHaveBeenCalledTimes(1);
    expect(saveCheckpointActionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        saveSlotId: "save-1",
        revalidateSaves: true,
      }),
    );
    expect(pushMock).toHaveBeenCalledWith("/saves");
  });

  it("pauses gameplay, shows saving status, and navigates to /saves after exit timeout if checkpoint hangs", async () => {
    saveCheckpointActionMock.mockImplementation(() => new Promise(() => {}));

    render(
      <GameShell
        initialSave={BASE_SAVE}
        initialInventory={[]}
        initialQuests={[]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    act(() => {
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 10,
        exp: 0,
        hp: 150,
        maxHp: 150,
        mana: 90,
        maxMana: 90,
        coin: 55,
        currentMapId: "south_late_night",
        posX: 195,
        posY: 165,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [1, 2.6, 11],
        activeBuffs: {
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        },
        activeBoss: null,
      });
    });

    fireEvent.click(screen.getByRole("link", { name: "Exit to Save Slots" }));

    expect(latestCanvasProps?.paused).toBe(true);
    expect(
      screen.getByText(/Saving progress & returning to Save Slots/i),
    ).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(2000);
      await Promise.resolve();
    });

    expect(pushMock).toHaveBeenCalledWith("/saves");
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("never shows red notification dots on HUD icons after quest, inventory, or map updates and opens all 4 panels", async () => {
    reportQuestProgressActionMock.mockResolvedValue({
      ok: true,
      updatedQuests: [
        {
          code: "SQ2",
          progress: 6,
          status: "READY_TO_TURN_IN",
        },
      ],
      grantedItem: {
        itemSlug: "forest-herb",
        quantity: 1,
      },
    });

    render(
      <GameShell
        initialSave={BASE_SAVE}
        initialInventory={[]}
        initialQuests={[
          {
            saveQuestId: "sq-sq2",
            code: "SQ2",
            sortOrder: 9,
            type: "SIDE",
            title: "Clear the Slime Swamp",
            summary: "Defeat 6 Green Slimes.",
            description: "Defeat 6 Green Slimes.",
            giverNpcCode: "bloomer",
            turnInNpcCode: "bloomer",
            minLevel: 2,
            targetCount: 6,
            targetMap: "east_late_night",
            rewardCoin: 40,
            rewardExp: 100,
            rewardTitle: null,
            status: "IN_PROGRESS",
            progress: 5,
          },
        ]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    await act(async () => {
      await latestCanvasProps?.onMonstersDefeated?.([
        {
          slug: "green-slime",
          name: "Green Slime",
          category: "SLIME",
          isBoss: false,
          expReward: 25,
          droppedItemSlug: null,
        },
      ]);
      latestCanvasProps?.onHudUpdate?.({
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 10,
        exp: 0,
        hp: 150,
        maxHp: 150,
        mana: 90,
        maxMana: 90,
        coin: 50,
        currentMapId: "east_late_night",
        posX: 160,
        posY: 160,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [1, 2.6, 11],
        activeBuffs: {
          whirlpool: 0,
          regen: 0,
          flameCloak: 0,
          waterGlide: 0,
          thornBarrage: 0,
        },
        activeBoss: null,
      });
    });

    expect(
      screen.queryByRole("status", { name: "New quest notification" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: "New inventory notification" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: "New world map notification" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: /bestiary|codex/i }),
    ).not.toBeInTheDocument();
    expect(document.querySelector(".bg-red-500")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open Quest Log" }));
    expect(
      screen.getByRole("heading", { name: /Quest Log/i }),
    ).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    fireEvent.click(
      screen.getByRole("button", { name: "Open Equipment and Inventory" }),
    );
    expect(
      screen.getByRole("heading", { name: /Equipment & Inventory/i }),
    ).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "Open World Map" }));
    expect(
      screen.getByRole("heading", { name: /World Map/i }),
    ).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    fireEvent.click(
      screen.getByRole("button", { name: "Open World Codex" }),
    );
    expect(
      screen.getByRole("heading", { name: "World Codex" }),
    ).toBeInTheDocument();
  });

  it("updates quest statuses immediately on accept and turn-in before server actions resolve and rolls back on failure", async () => {
    let resolveAccept!: (value: unknown) => void;
    let resolveComplete!: (value: unknown) => void;
    acceptQuestActionMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAccept = resolve;
        }),
    );
    completeQuestActionMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveComplete = resolve;
        }),
    );

    render(
      <GameShell
        initialSave={{ ...BASE_SAVE, level: 2, currentMap: "shivering_candle" }}
        initialInventory={[]}
        initialQuests={[
          {
            saveQuestId: "sq-mq1",
            code: "MQ1",
            sortOrder: 1,
            type: "MAIN",
            title: "Luna's Lost Cat",
            summary: "Find Luna's cat.",
            description: "Find Luna's cat.",
            giverNpcCode: "luna",
            turnInNpcCode: "luna",
            minLevel: 1,
            targetCount: 1,
            targetMap: "east_late_night",
            rewardCoin: 25,
            rewardExp: 140,
            rewardTitle: null,
            status: "READY_TO_TURN_IN",
            progress: 1,
          },
          {
            saveQuestId: "sq-mq2",
            code: "MQ2",
            sortOrder: 2,
            type: "MAIN",
            title: "Mysterious Slime & Herbs",
            summary: "Defeat 50 Green Slimes.",
            description: "Defeat 50 Green Slimes.",
            giverNpcCode: "bloomer",
            turnInNpcCode: "bloomer",
            minLevel: 2,
            targetCount: 50,
            targetMap: "east_late_night",
            rewardCoin: 40,
            rewardExp: 240,
            rewardTitle: null,
            status: "LOCKED",
            progress: 0,
          },
        ]}
        shopItems={[]}
        monsters={[]}
        dialogues={[
          {
            npcCode: "luna",
            npcName: "Luna",
            contextKey: "mq1_complete",
            stepOrder: 1,
            speaker: "Luna",
            portraitKey: "portrait-luna",
            text: "Thank you!",
          },
          {
            npcCode: "bloomer",
            npcName: "Healer Bloomer",
            contextKey: "mq2_start",
            stepOrder: 1,
            speaker: "Healer Bloomer",
            portraitKey: "portrait-bloomer",
            text: "Gather herbs.",
          },
        ]}
      />,
    );

    // Turn in MQ1 to Luna
    act(() => {
      latestCanvasProps?.onInteractTarget?.({
        kind: "npc",
        npcCode: "luna",
        displayName: "Luna",
        distancePx: 10,
      });
    });
    fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
    fireEvent.click(screen.getByRole("button", { name: /Complete MQ1/i }));

    // BEFORE completeQuestAction resolves, MQ1 is COMPLETED and MQ2 is AVAILABLE
    expect(
      latestCanvasProps?.quests?.find((q) => q.code === "MQ1")?.status,
    ).toBe("COMPLETED");
    expect(
      latestCanvasProps?.quests?.find((q) => q.code === "MQ2")?.status,
    ).toBe("AVAILABLE");

    await act(async () => {
      resolveComplete({
        ok: true,
        saveSlotId: "save-1",
        questCode: "MQ1",
        level: 3,
        exp: 40,
        hp: 165,
        maxHp: 165,
        mana: 100,
        maxMana: 100,
        baseAtk: 22,
        baseDef: 11,
        coin: 75,
        title: null,
        isWorldPurified: false,
        levelsGained: 1,
        unlockedQuestCodes: ["MQ2"],
        rewardItems: [],
        forgedWeapon: null,
        newRegionUnlocked: false,
        newRegionMessage: null,
      });
      await Promise.resolve();
    });

    // Accept MQ2 from Bloomer; status becomes IN_PROGRESS before server resolves, then rolls back if server fails
    act(() => {
      latestCanvasProps?.onInteractTarget?.({
        kind: "npc",
        npcCode: "bloomer",
        displayName: "Healer Bloomer",
        distancePx: 10,
      });
    });
    fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
    fireEvent.click(screen.getByRole("button", { name: /Accept MQ2/i }));

    expect(
      latestCanvasProps?.quests?.find((q) => q.code === "MQ2")?.status,
    ).toBe("IN_PROGRESS");

    await act(async () => {
      resolveAccept({ ok: false, error: "Server rejected" });
      await Promise.resolve();
    });

    expect(
      latestCanvasProps?.quests?.find((q) => q.code === "MQ2")?.status,
    ).toBe("AVAILABLE");
  });

  it("wires HUD mute toggle to GameCanvas without rendering music volume slider", () => {
    render(
      <GameShell
        initialSave={BASE_SAVE}
        initialInventory={[]}
        initialQuests={[]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    expect(latestCanvasProps?.externalBgmVolume).toBe(0.5);
    expect(
      screen.queryByRole("group", { name: "Music volume controls" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("slider", { name: "Music volume" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mute game audio" }));
    expect(latestCanvasProps?.externalMuted).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Unmute game audio" }));
    expect(latestCanvasProps?.externalMuted).toBe(false);
  });

  it("renders MobileTouchControls on touch landscape, resets virtualInputRef on blur/visibilitychange, and pauses + auto-saves on LandscapeGate portrait block", async () => {
    let isPortrait = false;
    const listeners = new Set<() => void>();
    const originalMatchMedia = window.matchMedia;

    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches:
          query === "(pointer: coarse)" ||
          query === "(hover: none)" ||
          query === "(max-width: 1023px)" ||
          (query === "(orientation: portrait)" && isPortrait),
        media: query,
        onchange: null,
        addEventListener: (_event: string, cb: () => void) => {
          listeners.add(cb);
        },
        removeEventListener: (_event: string, cb: () => void) => {
          listeners.delete(cb);
        },
        addListener: (cb: () => void) => {
          listeners.add(cb);
        },
        removeListener: (cb: () => void) => {
          listeners.delete(cb);
        },
        dispatchEvent: () => true,
      })),
    });

    try {
      render(
        <GameShell
          initialSave={BASE_SAVE}
          initialInventory={[]}
          initialQuests={[]}
          shopItems={[]}
          monsters={[]}
          dialogues={[
            {
              id: "d1",
              npcCode: "elder",
              npcName: "Village Elder",
              contextKey: "default",
              stepOrder: 1,
              speaker: "Village Elder",
              portraitKey: "npc-elder",
              text: "Hold fast against the night.",
            },
          ]}
          isGameMaster={true}
        />,
      );

      expect(latestCanvasProps?.isTouchMode).toBe(true);
      expect(latestCanvasProps?.virtualInputRef?.current).toBeTruthy();
      expect(latestCanvasProps?.paused).toBe(false);

      // HUD container applies safe-area-hud
      const hudRegion = screen.getByRole("banner", {
        name: "Character status and HUD controls",
      }).parentElement;
      expect(hudRegion?.className).toContain("safe-area-hud");

      // Touch controls visible on touch landscape
      expect(
        screen.getByRole("group", { name: "Mobile touch controls" }),
      ).toBeInTheDocument();

      // Circular E interact button is removed on mobile; canvas tap-to-interact triggers dialogue
      expect(screen.queryByRole("button", { name: /Interact/i })).toBeNull();
      act(() => {
        latestCanvasProps?.onInteractTarget?.({
          kind: "npc",
          npcCode: "elder",
          displayName: "Village Elder",
          distancePx: 10,
        });
      });

      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(latestCanvasProps?.paused).toBe(true);

      // Close dialogue so game resumes
      fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
      expect(latestCanvasProps?.paused).toBe(false);

      // Simulate held virtual input then window blur -> resets virtualInputRef
      latestCanvasProps!.virtualInputRef!.current!.right = true;
      act(() => {
        fireEvent(window, new Event("blur"));
      });
      expect(latestCanvasProps!.virtualInputRef!.current!.right).toBe(false);

      // Earn EXP so there is pending progress to flush when portrait blocks
      act(() => {
        latestCanvasProps?.onExpEarned?.(25);
      });
      saveCheckpointActionMock.mockClear();

      // Rotate device to portrait -> LandscapeGate blocks, pauses GameCanvas, hides touch controls, flushes auto-save
      isPortrait = true;
      latestCanvasProps!.virtualInputRef!.current!.up = true;
      await act(async () => {
        for (const cb of listeners) {
          cb();
        }
        await Promise.resolve();
      });

      expect(screen.getByTestId("landscape-gate-overlay")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Back to login" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: /Back to GM Console/i }),
      ).not.toBeInTheDocument();
      expect(latestCanvasProps?.paused).toBe(true);
      expect(latestCanvasProps!.virtualInputRef!.current!.up).toBe(false);
      expect(
        screen.queryByRole("group", { name: "Mobile touch controls" }),
      ).toBeNull();
      expect(saveCheckpointActionMock).toHaveBeenCalledTimes(1);

      // Play time must not accumulate while LandscapeGate blocks portrait mode
      saveCheckpointActionMock.mockClear();
      await act(async () => {
        vi.advanceTimersByTime(10000);
        await Promise.resolve();
      });
      expect(saveCheckpointActionMock).not.toHaveBeenCalled();

      // Rotate back to landscape -> unblocks & restores touch controls
      isPortrait = false;
      act(() => {
        for (const cb of listeners) {
          cb();
        }
      });

      expect(
        screen.queryByTestId("landscape-gate-overlay"),
      ).not.toBeInTheDocument();
      expect(latestCanvasProps?.paused).toBe(false);
      expect(
        screen.getByRole("group", { name: "Mobile touch controls" }),
      ).toBeInTheDocument();

      // Touch controls stay active automatically on touch devices without a HUD toggle button
      const gmBarWrapper = screen.getByTestId("gm-ingame-bar-wrapper");
      expect(gmBarWrapper).toHaveClass("left-1/2", "-translate-x-1/2", "items-center");
      expect(gmBarWrapper).not.toHaveClass("right-3");
      expect(
        screen.getByRole("button", { name: "Expand GM Test toolbar" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /touch controls/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Toggle music volume controls" }),
      ).not.toBeInTheDocument();

      // After unblocking, advancing 4s in landscape + clicking Exit flushes only ~4s (not the 10s spent blocked in portrait)
      await act(async () => {
        vi.advanceTimersByTime(4000);
        latestCanvasProps?.onExpEarned?.(10);
        await Promise.resolve();
      });
      await act(async () => {
        fireEvent.click(screen.getByRole("link", { name: "Exit to Save Slots" }));
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(saveCheckpointActionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          playTimeDeltaSeconds: 4,
        }),
      );
    } finally {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it("plays ui-interact, ui-confirm, and ui-close SFX for in-game HUD and modal interactions while keeping GM toolbar silent", async () => {
    const uiSoundSpy = vi.fn();
    acceptQuestActionMock.mockResolvedValue({
      ok: true,
      questCode: "MQ1",
      status: "IN_PROGRESS",
      grantedItemSlug: null,
    });

    render(
      <GameShell
        initialSave={{ ...BASE_SAVE, currentMap: "shivering_candle", pathway: "FLAMUS" }}
        initialInventory={[
          {
            saveInventoryId: "inv-sword",
            itemId: "item-sword",
            slug: "rusty-sword",
            name: "Rusty Sword",
            type: "WEAPON",
            lore: "A worn blade.",
            iconKey: "item-rusty-sword",
            quantity: 1,
            isEquipped: false,
            infusedPathway: "NONE",
            atkBonus: 4,
            defBonus: 0,
            hpRestore: 0,
            manaRestore: 0,
          },
        ]}
        initialQuests={[
          {
            saveQuestId: "sq-mq1",
            code: "MQ1",
            sortOrder: 1,
            type: "MAIN",
            title: "Luna's Lost Cat",
            summary: "Find Luna's cat.",
            description: "Find Luna's cat.",
            giverNpcCode: "luna",
            turnInNpcCode: "luna",
            minLevel: 1,
            targetCount: 1,
            targetMap: "east_late_night",
            rewardCoin: 20,
            rewardExp: 50,
            rewardTitle: null,
            status: "AVAILABLE",
            progress: 0,
          },
        ]}
        shopItems={[]}
        monsters={[]}
        codexItems={[]}
        dialogues={[
          {
            id: "dlg-luna-1",
            npcCode: "luna",
            npcName: "Luna",
            contextKey: "mq1_start",
            stepOrder: 1,
            speaker: "Luna",
            portraitKey: "portrait-luna",
            text: "Please find my cat!",
          },
          {
            id: "dlg-gareth-1",
            npcCode: "gareth",
            npcName: "Guard Gareth",
            contextKey: "idle",
            stepOrder: 1,
            speaker: "Guard Gareth",
            portraitKey: "portrait-gareth",
            text: "Stay safe out there.",
          },
        ]}
        isGameMaster={true}
      />,
    );

    act(() => {
      latestCanvasProps?.onUiSoundReady?.(uiSoundSpy);
    });

    // GM toolbar button must stay silent
    fireEvent.click(
      screen.getByRole("button", { name: /GM Test toolbar/i }),
    );
    expect(uiSoundSpy).not.toHaveBeenCalled();

    // Open & close Quest, Inventory, Map, Codex HUD panels
    const panelButtons = [
      "Open Quest Log",
      "Open Equipment and Inventory",
      "Open World Map",
      "Open World Codex",
    ];
    for (const label of panelButtons) {
      uiSoundSpy.mockClear();
      fireEvent.click(screen.getByRole("button", { name: label }));
      expect(uiSoundSpy).toHaveBeenCalledWith("ui-interact");

      uiSoundSpy.mockClear();
      fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
      expect(uiSoundSpy).toHaveBeenCalledWith("ui-close");
    }

    // Interact with Luna -> accept quest plays ui-confirm
    act(() => {
      latestCanvasProps?.onInteractTarget?.({
        kind: "npc",
        npcCode: "luna",
        displayName: "Luna",
        distancePx: 10,
      });
    });
    uiSoundSpy.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
    expect(uiSoundSpy).toHaveBeenCalledWith("ui-interact");

    uiSoundSpy.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Accept MQ1/i }));
      await Promise.resolve();
    });
    expect(uiSoundSpy).toHaveBeenCalledWith("ui-confirm");

    // Interact with Gareth (idle chat) -> finishing chat plays ui-close
    act(() => {
      latestCanvasProps?.onInteractTarget?.({
        kind: "npc",
        npcCode: "gareth",
        displayName: "Guard Gareth",
        distancePx: 10,
      });
    });
    fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
    uiSoundSpy.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /Close|Continue/i }));
    expect(uiSoundSpy).toHaveBeenCalledWith("ui-close");

    // Exit to Save Slots plays ui-close
    uiSoundSpy.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole("link", { name: "Exit to Save Slots" }));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(uiSoundSpy).toHaveBeenCalledWith("ui-close");
  });

  it("reports KILL once for MQ2 green-slime defeats and syncs granted Nightwood Herb into inventory", async () => {
    reportQuestProgressActionMock.mockReset();
    reportQuestProgressActionMock.mockResolvedValue({
      ok: true,
      updatedQuests: [
        { code: "MQ2", progress: 1, status: "IN_PROGRESS" },
      ],
      grantedItem: { itemSlug: "forest-herb", quantity: 1 },
    });

    render(
      <GameShell
        initialSave={{ ...BASE_SAVE, currentMap: "east_late_night" }}
        initialInventory={[]}
        initialQuests={[
          {
            saveQuestId: "sq-mq2",
            code: "MQ2",
            sortOrder: 2,
            type: "MAIN",
            title: "Mysterious Slime & Herbs",
            summary: "Defeat 50 Green Slimes.",
            description: "Defeat 50 Green Slimes.",
            giverNpcCode: "bloomer",
            turnInNpcCode: "bloomer",
            minLevel: 2,
            targetCount: 50,
            targetMap: "east_late_night",
            rewardCoin: 40,
            rewardExp: 240,
            rewardTitle: null,
            status: "IN_PROGRESS",
            progress: 0,
          },
        ]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    await act(async () => {
      await latestCanvasProps?.onMonstersDefeated?.([
        {
          slug: "green-slime",
          name: "Green Slime",
          category: "SLIME",
          isBoss: false,
          expReward: 38,
          droppedItemSlug: null,
        },
      ]);
    });

    expect(reportQuestProgressActionMock).toHaveBeenCalledTimes(1);
    expect(reportQuestProgressActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      eventKind: "KILL",
      targetSlug: "green-slime",
      mapId: "east_late_night",
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Open Equipment and Inventory" }),
    );
    const herbSlot = screen.getByRole("button", { name: "Select Nightwood Herb" });
    expect(herbSlot).toBeInTheDocument();
    fireEvent.click(herbSlot);
    expect(screen.getByText("Nightwood Herb")).toBeInTheDocument();
  });

  it("reports KILL for spider defeats during MQ4 and syncs granted Ironwood into inventory", async () => {
    reportQuestProgressActionMock.mockReset();
    reportQuestProgressActionMock.mockResolvedValue({
      ok: true,
      updatedQuests: [
        { code: "MQ4", progress: 1, status: "IN_PROGRESS" },
      ],
      grantedItem: { itemSlug: "iron-wood", quantity: 1 },
    });

    render(
      <GameShell
        initialSave={{ ...BASE_SAVE, currentMap: "east_late_night" }}
        initialInventory={[]}
        initialQuests={[
          {
            saveQuestId: "sq-mq4",
            code: "MQ4",
            sortOrder: 4,
            type: "MAIN",
            title: "Fortify Shivering Candle",
            summary: "Defeat 100 Green Slimes or Spiders.",
            description: "Defeat 100 Green Slimes or Spiders.",
            giverNpcCode: "elder",
            turnInNpcCode: "elder",
            minLevel: 6,
            targetCount: 100,
            targetMap: "east_late_night",
            rewardCoin: 90,
            rewardExp: 580,
            rewardTitle: null,
            status: "IN_PROGRESS",
            progress: 0,
          },
        ]}
        shopItems={[]}
        monsters={[]}
        dialogues={[]}
      />,
    );

    await act(async () => {
      await latestCanvasProps?.onMonstersDefeated?.([
        {
          slug: "spider",
          name: "Spider",
          category: "WILD_BEAST",
          isBoss: false,
          expReward: 32,
          droppedItemSlug: null,
        },
      ]);
    });

    expect(reportQuestProgressActionMock).toHaveBeenCalledTimes(1);
    expect(reportQuestProgressActionMock).toHaveBeenCalledWith({
      saveSlotId: "save-1",
      eventKind: "KILL",
      targetSlug: "spider",
      mapId: "east_late_night",
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Open Equipment and Inventory" }),
    );
    const ironWoodSlot = screen.getByRole("button", { name: "Select Ironwood" });
    expect(ironWoodSlot).toBeInTheDocument();
    fireEvent.click(ironWoodSlot);
    expect(screen.getByText("Ironwood")).toBeInTheDocument();
  });

  it("shows small Mission Complete ribbon at boss bar position for 5s and plays mission-complete music on MQ and SQ completion", async () => {
    vi.useFakeTimers();
    try {
      const uiSoundSpy = vi.fn();
      completeQuestActionMock.mockResolvedValue({
        ok: true,
        saveSlotId: "save-1",
        questCode: "MQ1",
        level: 2,
        exp: 40,
        hp: 150,
        maxHp: 150,
        mana: 100,
        maxMana: 100,
        baseAtk: 20,
        baseDef: 10,
        coin: 75,
        title: null,
        isWorldPurified: false,
        levelsGained: 0,
        unlockedQuestCodes: [],
        rewardItems: [],
        forgedWeapon: null,
        newRegionUnlocked: false,
        newRegionMessage: null,
      });

      const { rerender } = render(
        <GameShell
          initialSave={{ ...BASE_SAVE, level: 2, currentMap: "shivering_candle" }}
          initialInventory={[]}
          initialQuests={[
            {
              saveQuestId: "sq-mq1",
              code: "MQ1",
              sortOrder: 1,
              type: "MAIN",
              title: "Luna's Lost Cat",
              summary: "Find Luna's cat.",
              description: "Find Luna's cat.",
              giverNpcCode: "luna",
              turnInNpcCode: "luna",
              minLevel: 1,
              targetCount: 1,
              targetMap: "east_late_night",
              rewardCoin: 25,
              rewardExp: 140,
              rewardTitle: null,
              status: "READY_TO_TURN_IN",
              progress: 1,
            },
            {
              saveQuestId: "sq-sq1",
              code: "SQ1",
              sortOrder: 8,
              type: "SIDE",
              title: "Spider Silk",
              summary: "Defeat 10 Spiders.",
              description: "Defeat 10 Spiders.",
              giverNpcCode: "gareth",
              turnInNpcCode: "gareth",
              minLevel: 3,
              targetCount: 10,
              targetMap: "east_late_night",
              rewardCoin: 30,
              rewardExp: 100,
              rewardTitle: null,
              status: "READY_TO_TURN_IN",
              progress: 10,
            },
          ]}
          shopItems={[]}
          monsters={[]}
          dialogues={[
            {
              npcCode: "luna",
              npcName: "Luna",
              contextKey: "mq1_complete",
              stepOrder: 1,
              speaker: "Luna",
              portraitKey: "portrait-luna",
              text: "Thank you!",
            },
            {
              npcCode: "gareth",
              npcName: "Guard Gareth",
              contextKey: "sq1_complete",
              stepOrder: 1,
              speaker: "Guard Gareth",
              portraitKey: "portrait-gareth",
              text: "Great work!",
            },
          ]}
        />,
      );

      act(() => {
        latestCanvasProps?.onUiSoundReady?.(uiSoundSpy);
      });

      // 1) Complete Main Quest (MQ1)
      act(() => {
        latestCanvasProps?.onInteractTarget?.({
          kind: "npc",
          npcCode: "luna",
          displayName: "Luna",
          distancePx: 10,
        });
      });
      fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /Complete MQ1/i }));
        await Promise.resolve();
      });

      const ribbonWrapper = screen.getByTestId("mission-complete-ribbon");
      expect(ribbonWrapper).toBeInTheDocument();
      expect(ribbonWrapper).toHaveClass("ts-hud-boss-position");
      const ribbonTitle = screen
        .getByText("Mission Complete")
        .closest("[data-slot='game-ribbon-title']");
      expect(ribbonTitle).toHaveAttribute("data-size", "small");
      expect(ribbonTitle).toHaveAttribute("data-color", "yellow");
      expect(uiSoundSpy).toHaveBeenCalledWith("mission-complete");
      expect(
        uiSoundSpy.mock.calls.filter((call) => call[0] === "mission-complete"),
      ).toHaveLength(1);

      // Still visible at 4999ms, vanishes at 5000ms
      act(() => {
        vi.advanceTimersByTime(4999);
      });
      expect(screen.getByTestId("mission-complete-ribbon")).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(
        screen.queryByTestId("mission-complete-ribbon"),
      ).not.toBeInTheDocument();

      // 2) Complete Side Quest (SQ1)
      uiSoundSpy.mockClear();
      completeQuestActionMock.mockResolvedValueOnce({
        ok: true,
        saveSlotId: "save-1",
        questCode: "SQ1",
        level: 3,
        exp: 40,
        hp: 165,
        maxHp: 165,
        mana: 105,
        maxMana: 105,
        baseAtk: 22,
        baseDef: 12,
        coin: 105,
        title: null,
        isWorldPurified: false,
        levelsGained: 1,
        unlockedQuestCodes: [],
        rewardItems: [],
        forgedWeapon: null,
        newRegionUnlocked: false,
        newRegionMessage: null,
      });

      act(() => {
        latestCanvasProps?.onInteractTarget?.({
          kind: "npc",
          npcCode: "gareth",
          displayName: "Guard Gareth",
          distancePx: 10,
        });
      });
      fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /Complete SQ1/i }));
        await Promise.resolve();
      });

      expect(screen.getByTestId("mission-complete-ribbon")).toBeInTheDocument();
      expect(uiSoundSpy).toHaveBeenCalledWith("mission-complete");
      expect(
        uiSoundSpy.mock.calls.filter((call) => call[0] === "mission-complete"),
      ).toHaveLength(1);

      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(
        screen.queryByTestId("mission-complete-ribbon"),
      ).not.toBeInTheDocument();
      void rerender;
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows Ready for turn-in mission ribbon silently at boss bar position for 5s when a quest becomes READY_TO_TURN_IN", async () => {
    vi.useFakeTimers();
    try {
      const uiSoundSpy = vi.fn();

      render(
        <GameShell
          initialSave={{
            ...BASE_SAVE,
            level: 4,
            currentMap: "east_late_night",
          }}
          initialInventory={[]}
          initialQuests={[
            {
              saveQuestId: "sq-sq2",
              code: "SQ2",
              sortOrder: 9,
              type: "SIDE",
              title: "Clear the Slime Swamp",
              summary: "Defeat 6 Green Slimes.",
              description: "Defeat 6 Green Slimes.",
              giverNpcCode: "bloomer",
              turnInNpcCode: "bloomer",
              minLevel: 2,
              targetCount: 6,
              targetMap: "east_late_night",
              rewardCoin: 40,
              rewardExp: 100,
              rewardTitle: null,
              status: "IN_PROGRESS",
              progress: 4,
            },
          ]}
          shopItems={[]}
          monsters={[]}
          dialogues={[]}
        />,
      );

      act(() => {
        latestCanvasProps?.onUiSoundReady?.(uiSoundSpy);
      });

      // Partial progress (5/6 IN_PROGRESS) should NOT show the ribbon
      reportQuestProgressActionMock.mockResolvedValueOnce({
        ok: true,
        updatedQuests: [
          {
            code: "SQ2",
            progress: 5,
            status: "IN_PROGRESS",
          },
        ],
        grantedItem: null,
      });

      await act(async () => {
        await latestCanvasProps?.onMonstersDefeated?.([
          {
            slug: "green-slime",
            name: "Green Slime",
            category: "SLIME",
            isBoss: false,
            expReward: 25,
            droppedItemSlug: null,
          },
        ]);
      });

      expect(
        screen.queryByTestId("ready-turn-in-ribbon"),
      ).not.toBeInTheDocument();

      // Completing objective (6/6 READY_TO_TURN_IN) shows the ribbon silently for 5s
      reportQuestProgressActionMock.mockResolvedValueOnce({
        ok: true,
        updatedQuests: [
          {
            code: "SQ2",
            progress: 6,
            status: "READY_TO_TURN_IN",
          },
        ],
        grantedItem: null,
      });

      await act(async () => {
        await latestCanvasProps?.onMonstersDefeated?.([
          {
            slug: "green-slime",
            name: "Green Slime",
            category: "SLIME",
            isBoss: false,
            expReward: 25,
            droppedItemSlug: null,
          },
        ]);
      });

      const ribbonWrapper = screen.getByTestId("ready-turn-in-ribbon");
      expect(ribbonWrapper).toBeInTheDocument();
      expect(ribbonWrapper).toHaveClass("ts-hud-boss-position");
      const ribbonTitle = screen
        .getByText("Ready for turn-in mission")
        .closest("[data-slot='game-ribbon-title']");
      expect(ribbonTitle).toHaveAttribute("data-size", "small");
      expect(ribbonTitle).toHaveAttribute("data-color", "yellow");
      expect(uiSoundSpy).not.toHaveBeenCalled();

      // Still visible at 4999ms, vanishes at 5000ms
      act(() => {
        vi.advanceTimersByTime(4999);
      });
      expect(screen.getByTestId("ready-turn-in-ribbon")).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(
        screen.queryByTestId("ready-turn-in-ribbon"),
      ).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("plays mission-complete once when MQ7 completes alongside opening Shivering Candle panel, and once when ChapterCompleteBanner later opens at Lv.20", async () => {
    vi.useFakeTimers();
    try {
      const uiSoundSpy = vi.fn();
      completeQuestActionMock.mockResolvedValueOnce({
        ok: true,
        saveSlotId: "save-1",
        questCode: "MQ7",
        level: 20,
        exp: 0,
        hp: 400,
        maxHp: 400,
        mana: 220,
        maxMana: 220,
        baseAtk: 70,
        baseDef: 45,
        coin: 900,
        title: "Guardian of Shivering Candle",
        isWorldPurified: true,
        levelsGained: 0,
        unlockedQuestCodes: [],
        rewardItems: [],
        forgedWeapon: null,
        newRegionUnlocked: true,
        newRegionMessage: "Shivering Candle purified!",
      });

      const mq7Props = {
        initialSave: {
          ...BASE_SAVE,
          level: 20,
          currentMap: "shivering_candle",
          isWorldPurified: false,
        },
        initialInventory: [],
        initialQuests: [
          {
            saveQuestId: "sq-mq7",
            code: "MQ7",
            sortOrder: 7,
            type: "MAIN" as const,
            title: "Warlordz of the Ancient Temple",
            summary: "Defeat Warlordz.",
            description: "Defeat Warlordz.",
            giverNpcCode: "elder",
            turnInNpcCode: "elder",
            minLevel: 15,
            targetCount: 1,
            targetMap: "ancient_temple",
            rewardCoin: 400,
            rewardExp: 1200,
            rewardTitle: "Guardian of Shivering Candle",
            status: "READY_TO_TURN_IN" as const,
            progress: 1,
          },
        ],
        shopItems: [],
        monsters: [],
        dialogues: [
          {
            npcCode: "elder",
            npcName: "Village Elder",
            contextKey: "mq7_complete",
            stepOrder: 1,
            speaker: "Village Elder",
            portraitKey: "portrait-elder",
            text: "Shivering Candle is saved!",
          },
        ],
      };

      const { unmount } = render(<GameShell {...mq7Props} />);

      act(() => {
        latestCanvasProps?.onUiSoundReady?.(uiSoundSpy);
      });

      act(() => {
        latestCanvasProps?.onInteractTarget?.({
          kind: "npc",
          npcCode: "elder",
          displayName: "Village Elder",
          distancePx: 10,
        });
      });
      fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /Complete MQ7/i }));
        await Promise.resolve();
      });

      // Shivering Candle victory panel opens and music plays exactly once (not twice)
      expect(
        screen.getByText(/CHAPTER I COMPLETE — SHIVERING CANDLE/i),
      ).toBeInTheDocument();
      expect(
        uiSoundSpy.mock.calls.filter((call) => call[0] === "mission-complete"),
      ).toHaveLength(1);

      unmount();

      // Case 2: MQ7 finished at Lv.18 -> plays once on turn-in, then once again when Lv.20 opens ChapterCompleteBanner
      const uiSoundSpyDeferred = vi.fn();
      completeQuestActionMock.mockResolvedValueOnce({
        ok: true,
        saveSlotId: "save-1",
        questCode: "MQ7",
        level: 18,
        exp: 0,
        hp: 360,
        maxHp: 360,
        mana: 200,
        maxMana: 200,
        baseAtk: 60,
        baseDef: 40,
        coin: 900,
        title: "Guardian of Shivering Candle",
        isWorldPurified: true,
        levelsGained: 0,
        unlockedQuestCodes: [],
        rewardItems: [],
        forgedWeapon: null,
        newRegionUnlocked: false,
        newRegionMessage: "Reach Level 20.",
      });

      render(
        <GameShell
          {...mq7Props}
          initialSave={{
            ...BASE_SAVE,
            level: 18,
            currentMap: "shivering_candle",
            isWorldPurified: false,
          }}
        />,
      );

      act(() => {
        latestCanvasProps?.onUiSoundReady?.(uiSoundSpyDeferred);
      });

      act(() => {
        latestCanvasProps?.onInteractTarget?.({
          kind: "npc",
          npcCode: "elder",
          displayName: "Village Elder",
          distancePx: 10,
        });
      });
      fireEvent.click(screen.getByRole("button", { name: /Skip Typing/i }));
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /Complete MQ7/i }));
        await Promise.resolve();
      });

      expect(
        screen.queryByText(/CHAPTER I COMPLETE — SHIVERING CANDLE/i),
      ).not.toBeInTheDocument();
      expect(
        uiSoundSpyDeferred.mock.calls.filter(
          (call) => call[0] === "mission-complete",
        ),
      ).toHaveLength(1);

      uiSoundSpyDeferred.mockClear();
      act(() => {
        latestCanvasProps?.onHudUpdate?.({
          characterName: "Kaelen",
          pathway: "FLAMUS",
          level: 20,
          exp: 0,
          hp: 400,
          maxHp: 400,
          mana: 220,
          maxMana: 220,
          coin: 900,
          currentMapId: "shivering_candle",
          posX: 128,
          posY: 160,
          skillCooldowns: [0, 0, 0],
          skillMaxCooldowns: [0, 0, 0],
          activeBuffs: {
            whirlpool: 0,
            regen: 0,
            flameCloak: 0,
            waterGlide: 0,
            thornBarrage: 0,
          },
          activeBoss: null,
        });
      });

      expect(
        screen.getByText(/CHAPTER I COMPLETE — SHIVERING CANDLE/i),
      ).toBeInTheDocument();
      expect(
        uiSoundSpyDeferred.mock.calls.filter(
          (call) => call[0] === "mission-complete",
        ),
      ).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
