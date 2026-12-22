import fs from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANCIENT_TEMPLE_DARKNESS_ALPHA,
  CAMERA_ZOOM,
  clearVirtualInputState,
  clientPointToWorldPoint,
  computeCameraViewport,
  consumeSimulationInput,
  createEmptyVirtualInput,
  drawInteractKeyPrompt,
  drawQuestArrow,
  EAST_LATE_NIGHT_DARKNESS_ALPHA,
  GameCanvas,
  getMapDarknessConfig,
  isWorldPointNearInteractTarget,
  QUEST_ARROW_ICON_PATH,
  resolveDesiredBgmTrackId,
  resolveInteractPromptAnchor,
  SHIVERING_CANDLE_DARKNESS_ALPHA,
  SOUTH_LATE_NIGHT_DARKNESS_ALPHA,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
  type VirtualInputState,
  WEST_LATE_NIGHT_DARKNESS_ALPHA,
} from "@/components/game/game-canvas";
import { BOSS_BGM_TRACK_ID } from "@/lib/game/audio/sound-engine";
import {
  buildQuestObjectKey,
  type InteractableQuestSummary,
} from "@/lib/game/engine/interaction-handler";
import type { InitialSimulationPlayer } from "@/lib/game/engine/world-simulation";
import { fetchWorldMaps, parseLdtkWorld } from "@/lib/game/maps/ldtk-loader";
import type { ParsedWorldMaps } from "@/lib/game/maps/ldtk-types";
import {
  clonePathwayCatalog,
  DEFAULT_PATHWAY_CATALOG,
} from "@/lib/game/pathway-catalog";

const playSfxMock = vi.fn();
const startLoopingSfxMock = vi.fn();
const stopLoopingSfxMock = vi.fn();
const startBgmMock = vi.fn();
const disposeSoundMock = vi.fn();
const stepSimulationSpy = vi.fn();

vi.mock("@/lib/game/maps/ldtk-loader", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/game/maps/ldtk-loader")>();
  return {
    ...actual,
    fetchWorldMaps: vi.fn(async () => {
      const filePath = path.resolve(
        process.cwd(),
        "public/assets/maps/world.ldtk.json",
      );
      return actual.parseLdtkWorld(
        JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown,
      );
    }),
  };
});

vi.mock("@/lib/game/assets/sprite-loader", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/game/assets/sprite-loader")>();
  return {
    ...actual,
    createSpriteLoader: () => ({
      loadSprite: vi.fn(async () => null),
      preloadAll: vi.fn(async () => undefined),
      getDrawable: vi.fn(() => null),
      drawSprite: vi.fn(),
      clearCache: vi.fn(),
    }),
  };
});

vi.mock("@/lib/game/assets/animated-sprites", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/game/assets/animated-sprites")>();
  return {
    ...actual,
    createAnimatedSpriteRenderer: () => ({
      preloadAll: vi.fn(async () => undefined),
      drawAnimatedPlayer: vi.fn(() => true),
      drawAnimatedMonster: vi.fn(() => true),
      drawMonsterDeathEffect: vi.fn(() => true),
      drawBossExplosion: vi.fn(() => true),
      drawFallingGiantSlime: vi.fn(() => true),
    }),
  };
});

vi.mock("@/lib/game/audio/sound-engine", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/game/audio/sound-engine")>();
  return {
    ...actual,
    createSoundEngine: () => ({
      unlock: vi.fn(),
      preloadSfx: vi.fn(),
      playSfx: playSfxMock,
      startLoopingSfx: startLoopingSfxMock,
      stopLoopingSfx: stopLoopingSfxMock,
      startBgm: startBgmMock,
      stopBgm: vi.fn(),
      isMuted: () => false,
      setMuted: vi.fn(),
      toggleMute: () => false,
      getBgmVolume: () => 0.35,
      setBgmVolume: vi.fn(),
      getCurrentBgmMapId: () => "shivering_candle",
      isBgmPlaying: () => true,
      dispose: disposeSoundMock,
    }),
  };
});

vi.mock("@/lib/game/engine/world-simulation", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/game/engine/world-simulation")>();
  return {
    ...actual,
    stepWorldSimulation: (
      ...args: Parameters<typeof actual.stepWorldSimulation>
    ) => {
      stepSimulationSpy(...args);
      return actual.stepWorldSimulation(...args);
    },
  };
});

function loadWorld() {
  const filePath = path.resolve(
    process.cwd(),
    "public/assets/maps/world.ldtk.json",
  );
  return parseLdtkWorld(JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown);
}

describe("resolveInteractPromptAnchor", () => {
  it("positions the [E] keycap directly above NPCs, quest objects, and eternal torches", () => {
    const world = loadWorld();
    const village = world.mapsById.shivering_candle;
    const elder = village.npcs.find((n) => n.npcCode === "elder")!;
    const luna = village.npcs.find((n) => n.npcCode === "luna")!;

    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "npc",
          npcCode: "elder",
          displayName: elder.displayName,
          distancePx: 10,
        },
        "NONE",
      ),
    ).toEqual({
      x: elder.x + 8,
      y: elder.y - 46,
    });

    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "npc",
          npcCode: "luna",
          displayName: luna.displayName,
          distancePx: 10,
        },
        "FLAMUS",
      ),
    ).toEqual({
      x: luna.x + 8,
      y: luna.y - 32,
    });

    const lunaAvailable: InteractableQuestSummary[] = [
      {
        code: "MQ1",
        type: "MAIN",
        giverNpcCode: "luna",
        turnInNpcCode: "luna",
        minLevel: 1,
        status: "AVAILABLE",
        progress: 0,
        targetCount: 1,
      },
    ];
    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "npc",
          npcCode: "luna",
          displayName: luna.displayName,
          distancePx: 10,
        },
        "FLAMUS",
        lunaAvailable,
        1,
      ),
    ).toEqual({
      x: luna.x + 8,
      y: luna.y - 46,
    });

    const lunaInProgress: InteractableQuestSummary[] = [
      {
        ...lunaAvailable[0]!,
        status: "IN_PROGRESS",
      },
    ];
    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "npc",
          npcCode: "luna",
          displayName: luna.displayName,
          distancePx: 10,
        },
        "FLAMUS",
        lunaInProgress,
        1,
      ),
    ).toEqual({
      x: luna.x + 8,
      y: luna.y - 32,
    });

    const east = world.mapsById.east_late_night;
    const cat = east.questObjects.find((o) => o.objectCode === "luna-cat")!;
    expect(
      resolveInteractPromptAnchor(
        east,
        {
          kind: "quest-object",
          objectKey: buildQuestObjectKey(east.id, cat.objectCode, cat.x, cat.y),
          objectCode: cat.objectCode,
          questCode: cat.questCode,
          label: cat.label,
          mapId: east.id,
          distancePx: 8,
        },
        "FLAMUS",
      ),
    ).toEqual({
      x: cat.x + cat.width / 2,
      y: cat.y - 10,
    });

    const south = world.mapsById.south_late_night;
    const sacredRiver = south.questObjects.find((o) => o.objectCode === "sacred-spring")!;
    expect(
      resolveInteractPromptAnchor(
        south,
        {
          kind: "quest-object",
          objectKey: buildQuestObjectKey(
            south.id,
            sacredRiver.objectCode,
            sacredRiver.x,
            sacredRiver.y,
          ),
          objectCode: sacredRiver.objectCode,
          questCode: sacredRiver.questCode,
          label: sacredRiver.label,
          mapId: south.id,
          distancePx: 6,
        },
        "FLAMUS",
        [],
        12,
        240,
      ),
    ).toEqual({
      x: 240,
      y: sacredRiver.y + sacredRiver.height + 14,
    });

    const torch = village.eternalTorches[0]!;
    expect(
      resolveInteractPromptAnchor(
        village,
        {
          kind: "eternal-torch",
          torchId: torch.torchId,
          defaultColor: torch.defaultColor,
          mapId: village.id,
          label: "Eternal Torch",
          distancePx: 12,
        },
        "FLAMUS",
      ),
    ).toEqual({
      x: torch.x + 8,
      y: torch.y - 10,
    });
  });

  it("disables darkness and radial vignette layers across all 5 maps", () => {
    expect(EAST_LATE_NIGHT_DARKNESS_ALPHA).toBe(0);
    expect(WEST_LATE_NIGHT_DARKNESS_ALPHA).toBe(0);
    expect(SOUTH_LATE_NIGHT_DARKNESS_ALPHA).toBe(0);
    expect(SHIVERING_CANDLE_DARKNESS_ALPHA).toBe(0);
    expect(ANCIENT_TEMPLE_DARKNESS_ALPHA).toBe(0);
    expect(getMapDarknessConfig("east_late_night")).toEqual({
      kind: "none",
      alpha: 0,
    });
    expect(getMapDarknessConfig("west_late_night")).toEqual({
      kind: "none",
      alpha: 0,
    });
    expect(getMapDarknessConfig("south_late_night")).toEqual({
      kind: "none",
      alpha: 0,
    });
    expect(getMapDarknessConfig("shivering_candle")).toEqual({
      kind: "none",
      alpha: 0,
    });
    expect(getMapDarknessConfig("ancient_temple")).toEqual({
      kind: "none",
      alpha: 0,
    });
  });

  it("renders the Tiny Swords arrow icon rotated downward when loaded and falls back cleanly", () => {
    expect(QUEST_ARROW_ICON_PATH).toBe("/assets/ui/tiny-swords/icons/icon-08.png");
    const iconFilePath = path.resolve(
      process.cwd(),
      "public",
      QUEST_ARROW_ICON_PATH.replace(/^\//, ""),
    );
    expect(fs.existsSync(iconFilePath)).toBe(true);

    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      fillStyle: "",
    } as unknown as CanvasRenderingContext2D;

    const fakeImg = {} as HTMLImageElement;
    drawQuestArrow(mockCtx, 100, 50, 0, fakeImg);
    expect(mockCtx.translate).toHaveBeenCalledWith(100, 43);
    expect(mockCtx.rotate).toHaveBeenCalledWith(-Math.PI / 2);
    expect(mockCtx.drawImage).toHaveBeenCalledWith(fakeImg, -7, -7, 14, 14);
    expect(mockCtx.fill).not.toHaveBeenCalled();

    drawQuestArrow(mockCtx, 100, 50, 0);
    expect(mockCtx.fill).toHaveBeenCalled();
  });

  it("renders only TAP (without E) in drawInteractKeyPrompt when isTouchMode is true, and keeps E on desktop", () => {
    const fillText = vi.fn();
    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      fillRect: vi.fn(),
      fillText,
      fillStyle: "",
      font: "",
      textAlign: "left" as CanvasTextAlign,
      textBaseline: "alphabetic" as CanvasTextBaseline,
    } as unknown as CanvasRenderingContext2D;

    drawInteractKeyPrompt(mockCtx, 80, 40, 0, false);
    expect(fillText).toHaveBeenCalledTimes(1);
    expect(fillText.mock.calls[0]?.[0]).toBe("E");

    fillText.mockClear();
    drawInteractKeyPrompt(mockCtx, 80, 40, 0, true);
    expect(fillText).toHaveBeenCalledTimes(1);
    expect(fillText.mock.calls.map((c) => c[0])).toEqual(["TAP"]);
  });

  it("merges keyboard and VirtualInputState, resets *Pressed flags, and clears on clearVirtualInputState", () => {
    const keysHeld = new Set(["KeyW"]);
    const pendingAction = {
      dashPressed: false,
      attackPressed: true,
      skillPressed: false,
      skill2Pressed: true,
      skill3Pressed: false,
    };
    const virtualInput = createEmptyVirtualInput();
    virtualInput.right = true;
    virtualInput.dashPressed = true;
    virtualInput.skillPressed = true;
    virtualInput.skill3Pressed = true;

    const merged = consumeSimulationInput(keysHeld, pendingAction, virtualInput);
    expect(merged).toEqual({
      up: true,
      down: false,
      left: false,
      right: true,
      dashPressed: true,
      attackPressed: true,
      skillPressed: true,
      skill2Pressed: true,
      skill3Pressed: true,
    });

    // Edge-triggered *Pressed flags are cleared on both refs, while held directions remain
    expect(pendingAction).toEqual({
      dashPressed: false,
      attackPressed: false,
      skillPressed: false,
      skill2Pressed: false,
      skill3Pressed: false,
    });
    expect(virtualInput).toEqual({
      up: false,
      down: false,
      left: false,
      right: true,
      dashPressed: false,
      attackPressed: false,
      skillPressed: false,
      skill2Pressed: false,
      skill3Pressed: false,
    });

    clearVirtualInputState(virtualInput);
    expect(virtualInput).toEqual(createEmptyVirtualInput());
  });

  it("converts canvas client taps to world coordinates and matches active nearby interactables", () => {
    const world = loadWorld();
    const village = world.mapsById.shivering_candle;
    const elder = village.npcs.find((n) => n.npcCode === "elder")!;
    const player = { x: elder.x, y: elder.y + 12, width: 14, height: 14 };
    const { camX, camY } = computeCameraViewport(village, player);

    const rect = { left: 100, top: 50, width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT };
    const elderScreenX = rect.left + (elder.x + 8 - Math.floor(camX)) * CAMERA_ZOOM;
    const elderScreenY = rect.top + (elder.y - Math.floor(camY)) * CAMERA_ZOOM;

    const worldPt = clientPointToWorldPoint(
      elderScreenX,
      elderScreenY,
      rect,
      camX,
      camY,
    );
    expect(worldPt).not.toBeNull();

    const elderTarget = {
      kind: "npc" as const,
      npcCode: "elder",
      displayName: elder.displayName,
      distancePx: 10,
    };

    expect(
      isWorldPointNearInteractTarget(
        worldPt!.x,
        worldPt!.y,
        village,
        elderTarget,
        "NONE",
      ),
    ).toBe(true);

    // Tap on floating [E]/TAP prompt above Elder also hits
    const promptAnchor = resolveInteractPromptAnchor(village, elderTarget, "NONE")!;
    expect(
      isWorldPointNearInteractTarget(
        promptAnchor.x + 16,
        promptAnchor.y,
        village,
        elderTarget,
        "NONE",
      ),
    ).toBe(true);

    // Tap far away on the map does not trigger interaction
    expect(
      isWorldPointNearInteractTarget(
        elder.x + 180,
        elder.y + 120,
        village,
        elderTarget,
        "NONE",
      ),
    ).toBe(false);
  });
});

function createMockCanvas2dContext(): CanvasRenderingContext2D {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    drawImage: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 32 })),
    imageSmoothingEnabled: true,
    filter: "none",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    globalAlpha: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
  } as unknown as CanvasRenderingContext2D;
}

describe("GameCanvas virtual input, pause reset, and tap-to-interact", () => {
  let rafCallbacks: Array<{ id: number; cb: FrameRequestCallback }> = [];
  let nextRafId = 1;
  let mockCtx: CanvasRenderingContext2D;
  let originalImage: typeof globalThis.Image;

  beforeEach(() => {
    rafCallbacks = [];
    nextRafId = 1;
    mockCtx = createMockCanvas2dContext();
    playSfxMock.mockReset();
    startLoopingSfxMock.mockReset();
    stopLoopingSfxMock.mockReset();
    startBgmMock.mockReset();
    disposeSoundMock.mockReset();
    stepSimulationSpy.mockReset();

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => mockCtx,
    );
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextRafId++;
      rafCallbacks.push({ id, cb });
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      rafCallbacks = rafCallbacks.filter((entry) => entry.id !== id);
    });

    originalImage = globalThis.Image;
    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = MockImage as unknown as typeof Image;
  });

  afterEach(() => {
    globalThis.Image = originalImage;
    vi.restoreAllMocks();
  });

  function flushAnimationFrame(now = 16) {
    const current = rafCallbacks.shift();
    if (current) {
      current.cb(now);
    }
  }

  function makePlayer(overrides: Partial<InitialSimulationPlayer> = {}): InitialSimulationPlayer {
    const world = loadWorld();
    const elder = world.mapsById.shivering_candle.npcs.find(
      (n) => n.npcCode === "elder",
    )!;
    return {
      characterName: "Kien",
      pathway: "NONE",
      level: 1,
      exp: 0,
      hp: 100,
      maxHp: 100,
      mana: 60,
      maxMana: 60,
      baseAtk: 10,
      baseDef: 5,
      coin: 0,
      isWorldPurified: false,
      currentMap: "shivering_candle",
      posX: elder.x,
      posY: elder.y + 12,
      ...overrides,
    };
  }

  it("applies touch-game-control on <canvas>, merges virtualInputRef with keyboard, and resets on pause", async () => {
    const virtualInputRef: { current: VirtualInputState | null } = {
      current: createEmptyVirtualInput(),
    };
    const initialPlayer = makePlayer();

    const { rerender } = render(
      <GameCanvas
        initialPlayer={initialPlayer}
        hideBuiltInHud
        virtualInputRef={virtualInputRef}
        isTouchMode
      />,
    );

    const canvas = await waitFor(() => {
      const el = screen.getByLabelText(
        "2D Shivering Candle Map Viewport",
      ) as HTMLCanvasElement;
      expect(el.className).toContain("touch-game-control");
      expect(el.className).not.toContain("hidden");
      return el;
    });
    expect(canvas).toBeTruthy();

    // Hold keyboard W + set virtual right + attackPressed
    fireEvent.keyDown(window, { code: "KeyW" });
    virtualInputRef.current!.right = true;
    virtualInputRef.current!.attackPressed = true;

    act(() => {
      flushAnimationFrame(100);
    });

    expect(stepSimulationSpy).toHaveBeenCalledTimes(1);
    expect(stepSimulationSpy.mock.calls[0]?.[1]).toEqual({
      up: true,
      down: false,
      left: false,
      right: true,
      dashPressed: false,
      attackPressed: true,
      skillPressed: false,
      skill2Pressed: false,
      skill3Pressed: false,
    });
    // One-shot attackPressed cleared after step; held right remains true
    expect(virtualInputRef.current!.attackPressed).toBe(false);
    expect(virtualInputRef.current!.right).toBe(true);

    // isTouchMode renders only TAP hint (without E)
    const fillTextMock = mockCtx.fillText as unknown as ReturnType<typeof vi.fn>;
    const renderedTexts = fillTextMock.mock.calls.map((c) => c[0]);
    expect(renderedTexts).toContain("TAP");
    expect(renderedTexts).not.toContain("E");

    // Pausing clears both keyboard held keys and virtualInputRef.current
    rerender(
      <GameCanvas
        initialPlayer={initialPlayer}
        hideBuiltInHud
        paused
        virtualInputRef={virtualInputRef}
        isTouchMode
      />,
    );

    expect(virtualInputRef.current).toEqual(createEmptyVirtualInput());

    // Next frame while paused does not advance simulation
    virtualInputRef.current!.left = true;
    act(() => {
      flushAnimationFrame(116);
    });
    expect(stepSimulationSpy).toHaveBeenCalledTimes(1);
    expect(virtualInputRef.current).toEqual(createEmptyVirtualInput());
  });

  it("supports tap-to-interact on nearby active target and ignores far or paused taps", async () => {
    const world = loadWorld();
    const village = world.mapsById.shivering_candle;
    const elder = village.npcs.find((n) => n.npcCode === "elder")!;
    const initialPlayer = makePlayer({ posX: elder.x, posY: elder.y + 12 });
    const onInteractTarget = vi.fn();

    const { rerender } = render(
      <GameCanvas
        initialPlayer={initialPlayer}
        hideBuiltInHud
        onInteractTarget={onInteractTarget}
        isTouchMode
      />,
    );

    const canvas = await waitFor(() => {
      const el = screen.getByLabelText(
        "2D Shivering Candle Map Viewport",
      ) as HTMLCanvasElement;
      expect(el.className).not.toContain("hidden");
      return el;
    });

    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: VIEWPORT_WIDTH,
      height: VIEWPORT_HEIGHT,
      right: VIEWPORT_WIDTH,
      bottom: VIEWPORT_HEIGHT,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Advance one frame so nearbyTargetRef detects the Elder
    act(() => {
      flushAnimationFrame(100);
    });

    const { camX, camY } = computeCameraViewport(village, {
      x: elder.x,
      y: elder.y + 12,
      width: 14,
      height: 14,
    });
    const tapClientX = (elder.x + 8 - Math.floor(camX)) * CAMERA_ZOOM;
    const tapClientY = (elder.y - Math.floor(camY)) * CAMERA_ZOOM;

    // Tap far away first -> no interaction
    fireEvent.click(canvas, { clientX: 600, clientY: 340 });
    expect(onInteractTarget).not.toHaveBeenCalled();

    // Tap on the Elder -> plays ui-interact SFX & triggers onInteractTarget
    fireEvent.click(canvas, { clientX: tapClientX, clientY: tapClientY });
    expect(playSfxMock).toHaveBeenCalledWith("ui-interact");
    expect(onInteractTarget).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "npc",
        npcCode: "elder",
      }),
    );

    // When paused, tapping the Elder must do nothing
    onInteractTarget.mockClear();
    playSfxMock.mockClear();
    rerender(
      <GameCanvas
        initialPlayer={initialPlayer}
        hideBuiltInHud
        paused
        onInteractTarget={onInteractTarget}
        isTouchMode
      />,
    );
    fireEvent.click(canvas, { clientX: tapClientX, clientY: tapClientY });
    expect(onInteractTarget).not.toHaveBeenCalled();
    expect(playSfxMock).not.toHaveBeenCalled();
  });

  it("loops skill-aquamus-3 while Aquamus Water Glide is active and stops it upon timeout", async () => {
    const customCatalog = clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
    customCatalog.AQUAMUS.skills[2].castTimeSeconds = 0;
    customCatalog.AQUAMUS.skills[2].durationSeconds = 0.5;

    const aquamusPlayer = makePlayer({
      pathway: "AQUAMUS",
      mana: 100,
      maxMana: 100,
    });

    render(
      <GameCanvas
        initialPlayer={aquamusPlayer}
        pathwayCatalog={customCatalog}
        hideBuiltInHud
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText("2D Shivering Candle Map Viewport").className,
      ).not.toContain("hidden");
    });

    const baseTime = Math.ceil(performance.now()) + 100;

    // Trigger Aquamus Skill 3 (I)
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyI" }));
      flushAnimationFrame(baseTime);
    });

    expect(startLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(startLoopingSfxMock).toHaveBeenCalledWith("skill-aquamus-3");
    expect(playSfxMock).not.toHaveBeenCalledWith("skill-aquamus-3");
    expect(stopLoopingSfxMock).not.toHaveBeenCalled();

    // Advance while still inside the 0.5s duration -> stays looping without restarting
    for (let offset = 50; offset <= 450; offset += 50) {
      act(() => {
        flushAnimationFrame(baseTime + offset);
      });
    }
    expect(startLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(stopLoopingSfxMock).not.toHaveBeenCalled();

    // Advance past 0.5s timeout -> stops looping SFX
    act(() => {
      flushAnimationFrame(baseTime + 500);
    });
    act(() => {
      flushAnimationFrame(baseTime + 550);
    });
    expect(stopLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(stopLoopingSfxMock).toHaveBeenCalledWith("skill-aquamus-3");
  });

  it("syncs skill-flamus-3 audio with Flamus Flame Cloak duration and stops it on timeout", async () => {
    const customCatalog = clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
    customCatalog.FLAMUS.skills[2].castTimeSeconds = 0;
    customCatalog.FLAMUS.skills[2].durationSeconds = 0.5;

    const flamusPlayer = makePlayer({
      pathway: "FLAMUS",
      mana: 100,
      maxMana: 100,
    });

    render(
      <GameCanvas
        initialPlayer={flamusPlayer}
        pathwayCatalog={customCatalog}
        hideBuiltInHud
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText("2D Shivering Candle Map Viewport").className,
      ).not.toContain("hidden");
    });

    const baseTime = Math.ceil(performance.now()) + 100;

    // Trigger Flamus Skill 3 (I)
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyI" }));
      flushAnimationFrame(baseTime);
    });

    expect(startLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(startLoopingSfxMock).toHaveBeenCalledWith("skill-flamus-3");
    expect(playSfxMock).not.toHaveBeenCalledWith("skill-flamus-3");
    expect(stopLoopingSfxMock).not.toHaveBeenCalled();

    // Advance while Inferno Shroud is still active
    for (let offset = 50; offset <= 450; offset += 50) {
      act(() => {
        flushAnimationFrame(baseTime + offset);
      });
    }
    expect(startLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(stopLoopingSfxMock).not.toHaveBeenCalled();

    // Advance past 0.5s timeout -> stops skill-flamus-3 cleanly
    act(() => {
      flushAnimationFrame(baseTime + 500);
    });
    act(() => {
      flushAnimationFrame(baseTime + 550);
    });
    expect(stopLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(stopLoopingSfxMock).toHaveBeenCalledWith("skill-flamus-3");
  });

  it("loops skill-bloomus-3 continuously while Bloomus Thorn Tempest is active and stops it on timeout", async () => {
    const customCatalog = clonePathwayCatalog(DEFAULT_PATHWAY_CATALOG);
    customCatalog.BLOOMUS.skills[2].castTimeSeconds = 0;
    customCatalog.BLOOMUS.skills[2].durationSeconds = 0.5;

    const bloomusPlayer = makePlayer({
      pathway: "BLOOMUS",
      mana: 100,
      maxMana: 100,
    });

    render(
      <GameCanvas
        initialPlayer={bloomusPlayer}
        pathwayCatalog={customCatalog}
        hideBuiltInHud
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText("2D Shivering Candle Map Viewport").className,
      ).not.toContain("hidden");
    });

    const baseTime = Math.ceil(performance.now()) + 100;

    // Trigger Bloomus Skill 3 (I)
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyI" }));
      flushAnimationFrame(baseTime);
    });

    expect(startLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(startLoopingSfxMock).toHaveBeenCalledWith("skill-bloomus-3");
    expect(playSfxMock).not.toHaveBeenCalledWith("skill-bloomus-3");
    expect(stopLoopingSfxMock).not.toHaveBeenCalled();

    // Advance while Thorn Tempest is still active -> stays looping without restarting
    for (let offset = 50; offset <= 450; offset += 50) {
      act(() => {
        flushAnimationFrame(baseTime + offset);
      });
    }
    expect(startLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(stopLoopingSfxMock).not.toHaveBeenCalled();

    // Advance past 0.5s timeout -> stops skill-bloomus-3 cleanly
    act(() => {
      flushAnimationFrame(baseTime + 500);
    });
    act(() => {
      flushAnimationFrame(baseTime + 550);
    });
    expect(stopLoopingSfxMock).toHaveBeenCalledTimes(1);
    expect(stopLoopingSfxMock).toHaveBeenCalledWith("skill-bloomus-3");
  });

  it("registers a UI sound callback via onUiSoundReady and clears it on unmount", async () => {
    const onUiSoundReady = vi.fn();

    const { unmount } = render(
      <GameCanvas
        initialPlayer={makePlayer()}
        hideBuiltInHud
        onUiSoundReady={onUiSoundReady}
      />,
    );

    await waitFor(() => {
      expect(onUiSoundReady).toHaveBeenCalled();
    });

    const playUiSound = onUiSoundReady.mock.calls[0]?.[0];
    expect(typeof playUiSound).toBe("function");

    playUiSound("ui-interact");
    playUiSound("ui-confirm");
    playUiSound("ui-close");
    expect(playSfxMock).toHaveBeenNthCalledWith(1, "ui-interact");
    expect(playSfxMock).toHaveBeenNthCalledWith(2, "ui-confirm");
    expect(playSfxMock).toHaveBeenNthCalledWith(3, "ui-close");

    unmount();
    expect(onUiSoundReady).toHaveBeenLastCalledWith(null);
  });

  it("removes all east_late_night monsters and boss during MQ1 and spawns them back after MQ1 is COMPLETED", async () => {
    const eastPlayer = makePlayer({
      pathway: "FLAMUS",
      currentMap: "east_late_night",
      posX: 48,
      posY: 320,
    });
    const mq1Base: InteractableQuestSummary = {
      code: "MQ1",
      type: "MAIN",
      giverNpcCode: "luna",
      turnInNpcCode: "luna",
      minLevel: 1,
      status: "IN_PROGRESS",
      progress: 0,
      targetCount: 1,
    };

    const { rerender } = render(
      <GameCanvas
        initialPlayer={eastPlayer}
        quests={[mq1Base]}
        hideBuiltInHud
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText("2D Shivering Candle Map Viewport").className,
      ).not.toContain("hidden");
    });

    // IN_PROGRESS -> east_late_night has zero monsters and zero boss
    act(() => {
      flushAnimationFrame(100);
    });
    let lastSim = stepSimulationSpy.mock.calls.at(-1)?.[0];
    expect(lastSim.monsters).toHaveLength(0);
    expect(lastSim.suppressEastMonsters).toBe(true);

    // READY_TO_TURN_IN (found cat, not yet turned in) -> still zero monsters and zero boss
    rerender(
      <GameCanvas
        initialPlayer={eastPlayer}
        quests={[{ ...mq1Base, status: "READY_TO_TURN_IN", progress: 1 }]}
        hideBuiltInHud
      />,
    );
    act(() => {
      flushAnimationFrame(116);
    });
    lastSim = stepSimulationSpy.mock.calls.at(-1)?.[0];
    expect(lastSim.monsters).toHaveLength(0);
    expect(lastSim.suppressEastMonsters).toBe(true);

    // COMPLETED (turned in to Luna) -> spawns all 80 regular + 1 Boss + 2 escorts = 83 monsters
    rerender(
      <GameCanvas
        initialPlayer={eastPlayer}
        quests={[{ ...mq1Base, status: "COMPLETED", progress: 1 }]}
        hideBuiltInHud
      />,
    );
    act(() => {
      flushAnimationFrame(132);
    });
    lastSim = stepSimulationSpy.mock.calls.at(-1)?.[0];
    expect(lastSim.suppressEastMonsters).toBe(false);
    expect(lastSim.monsters).toHaveLength(83);
    expect(
      lastSim.monsters.some((m: { slug: string; isBoss: boolean }) => m.slug === "the-big-wrecker" && m.isBoss),
    ).toBe(true);
  });

  it("switches BGM to boss_battle when either Boss HP banner appears, restores map BGM on exit, and restarts from 0 on re-entry", async () => {
    for (const scenario of [
      { mapId: "east_late_night", bossSlug: "the-big-wrecker" },
      { mapId: "ancient_temple", bossSlug: "warlordz" },
    ] as const) {
      startBgmMock.mockReset();
      const player = makePlayer({
        currentMap: scenario.mapId,
        posX: 0,
        posY: 0,
      });

      const { unmount } = render(
        <GameCanvas initialPlayer={player} hideBuiltInHud />,
      );

      await waitFor(() => {
        expect(startBgmMock).toHaveBeenCalledWith(scenario.mapId);
      });

      act(() => {
        flushAnimationFrame(100);
      });

      const sim = stepSimulationSpy.mock.calls.at(-1)?.[0];
      expect(sim).toBeDefined();
      const boss = sim.monsters.find(
        (m: { slug: string; isBoss: boolean }) =>
          m.slug === scenario.bossSlug && m.isBoss,
      );
      expect(boss).toBeDefined();
      if (!boss) return;

      // Pure helper reflects map BGM when far away, boss_battle when near Boss
      expect(resolveDesiredBgmTrackId(sim, scenario.mapId)).toBe(scenario.mapId);

      // Move player inside Boss HP banner range -> starts boss_battle BGM
      sim.player.x = boss.x + 32;
      sim.player.y = boss.y;
      expect(resolveDesiredBgmTrackId(sim, scenario.mapId)).toBe(
        BOSS_BGM_TRACK_ID,
      );

      act(() => {
        flushAnimationFrame(116);
      });
      expect(startBgmMock.mock.calls.at(-1)?.[0]).toBe(BOSS_BGM_TRACK_ID);

      // Pressing movement/combat keys during boss fight keeps boss_battle BGM active
      startBgmMock.mockClear();
      fireEvent.keyDown(window, { code: "KeyJ" });
      expect(startBgmMock).toHaveBeenCalledWith(BOSS_BGM_TRACK_ID);

      // Leave Boss banner region (while boss is still full HP) -> reverts to map BGM
      sim.player.x = 16;
      sim.player.y = 16;
      act(() => {
        flushAnimationFrame(132);
      });
      expect(startBgmMock.mock.calls.at(-1)?.[0]).toBe(scenario.mapId);

      // Return to Boss banner region -> starts boss_battle BGM again from the beginning
      sim.player.x = boss.x + 32;
      sim.player.y = boss.y;
      act(() => {
        flushAnimationFrame(148);
      });
      expect(startBgmMock.mock.calls.at(-1)?.[0]).toBe(BOSS_BGM_TRACK_ID);

      // Defeating the Boss removes banner -> reverts to map BGM
      boss.hp = 0;
      act(() => {
        flushAnimationFrame(164);
      });
      expect(startBgmMock.mock.calls.at(-1)?.[0]).toBe(scenario.mapId);

      unmount();
    }
  });

  it("prevents silent portal travel to locked maps until a quest targeting that map becomes IN_PROGRESS", async () => {
    const world = loadWorld();
    const eastPortal = world.mapsById.shivering_candle.portals.find(
      (p) => p.targetMap === "east_late_night",
    )!;
    const villagePlayer = makePlayer({
      currentMap: "shivering_candle",
      posX: eastPortal.x,
      posY: eastPortal.y,
    });
    const mq1Base: InteractableQuestSummary = {
      code: "MQ1",
      type: "MAIN",
      giverNpcCode: "luna",
      turnInNpcCode: "luna",
      minLevel: 1,
      targetMap: "east_late_night",
      status: "AVAILABLE",
      progress: 0,
      targetCount: 1,
    };

    const { rerender } = render(
      <GameCanvas
        initialPlayer={villagePlayer}
        quests={[mq1Base]}
        hideBuiltInHud
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText("2D Shivering Candle Map Viewport").className,
      ).not.toContain("hidden");
    });

    // While MQ1 is only AVAILABLE (not started), portal does not teleport to east_late_night
    act(() => {
      flushAnimationFrame(100);
    });
    let sim = stepSimulationSpy.mock.calls.at(-1)?.[0];
    expect(sim.currentMapId).toBe("shivering_candle");

    // Accepting MQ1 (IN_PROGRESS) immediately unlocks east_late_night portal
    rerender(
      <GameCanvas
        initialPlayer={villagePlayer}
        quests={[{ ...mq1Base, status: "IN_PROGRESS" }]}
        hideBuiltInHud
      />,
    );

    act(() => {
      flushAnimationFrame(116);
    });
    sim = stepSimulationSpy.mock.calls.at(-1)?.[0];
    expect(sim.currentMapId).toBe("east_late_night");
  });

  it("queues syncPatch changes emitted before bootEngine finishes and applies them on boot", async () => {
    const loadedWorld = loadWorld();
    let resolveWorldMaps!: (value: ParsedWorldMaps) => void;
    vi.mocked(fetchWorldMaps).mockImplementationOnce(
      () =>
        new Promise<ParsedWorldMaps>((resolve) => {
          resolveWorldMaps = resolve;
        }),
    );

    const deadPlayer = makePlayer({
      hp: 0,
      maxHp: 442,
      currentMap: "ancient_temple",
      posX: 400,
      posY: 280,
    });
    const onHudUpdate = vi.fn();

    const { rerender } = render(
      <GameCanvas
        initialPlayer={deadPlayer}
        hideBuiltInHud
        onHudUpdate={onHudUpdate}
      />,
    );

    // Emit revive + teleport patches while world maps are still loading
    rerender(
      <GameCanvas
        initialPlayer={deadPlayer}
        hideBuiltInHud
        onHudUpdate={onHudUpdate}
        syncPatch={{
          version: 1,
          hp: 442,
          mana: 212,
          currentMap: "shivering_candle",
          posX: 432,
          posY: 368,
        }}
      />,
    );

    await act(async () => {
      resolveWorldMaps(loadedWorld);
    });

    await waitFor(() => {
      expect(
        screen.getByLabelText("2D Shivering Candle Map Viewport").className,
      ).not.toContain("hidden");
    });

    expect(onHudUpdate).toHaveBeenCalled();
    const latestHud = onHudUpdate.mock.calls.at(-1)?.[0];
    expect(latestHud).toEqual(
      expect.objectContaining({
        hp: 442,
        currentMapId: "shivering_candle",
        posX: 432,
        posY: 368,
      }),
    );
  });
});
