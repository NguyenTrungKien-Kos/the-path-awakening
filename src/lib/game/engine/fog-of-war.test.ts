import { describe, expect, it } from "vitest";
import {
  collectVisibleFogLights,
  computeCellFogAlpha,
  createFogOfWarState,
  FOG_CELL_SIZE_PX,
  FOG_EXPLORED_ALPHA,
  FOG_MEMORY_KEEP_RADIUS_PX,
  FOG_REVEAL_RADIUS_PX,
  FOG_UNEXPLORED_ALPHA,
  FOG_VISION_INNER_RADIUS_PX,
  FOG_VISION_OUTER_RADIUS_PX,
  isFogOfWarMap,
  stepFogOfWar,
} from "@/lib/game/engine/fog-of-war";
import type { ParsedGameMap } from "@/lib/game/maps/ldtk-types";

function makeStubMap(overrides: Partial<ParsedGameMap> = {}): ParsedGameMap {
  return {
    id: "east_late_night",
    uid: 1,
    gridSize: 16,
    cols: 60,
    rows: 20,
    widthPx: 960,
    heightPx: 320,
    bgColor: "#0b0c14",
    collisionGrid: [],
    tiles: [],
    overheadTiles: [],
    playerSpawn: { x: 64, y: 64 },
    portals: [],
    npcs: [],
    monsterZones: [],
    questObjects: [],
    eternalTorches: [],
    ambientLights: [],
    ...overrides,
  };
}

describe("fog-of-war", () => {
  it("enables Fog of War on all non-village maps and disables it on shivering_candle", () => {
    expect(isFogOfWarMap("shivering_candle")).toBe(false);
    expect(isFogOfWarMap("east_late_night")).toBe(true);
    expect(isFogOfWarMap("west_late_night")).toBe(true);
    expect(isFogOfWarMap("south_late_night")).toBe(true);
    expect(isFogOfWarMap("ancient_temple")).toBe(true);
  });

  it("initializes fog grid to unexplored 85% darkness and maps cell alpha smoothly", () => {
    const state = createFogOfWarState({
      id: "east_late_night",
      widthPx: 320,
      heightPx: 160,
    });

    expect(state.cols).toBe(20);
    expect(state.rows).toBe(10);
    expect(state.cells.length).toBe(200);
    expect(state.cells[0]).toBe(0);
    expect(computeCellFogAlpha(0)).toBeCloseTo(FOG_UNEXPLORED_ALPHA, 5);
    expect(computeCellFogAlpha(1)).toBeCloseTo(FOG_EXPLORED_ALPHA, 5);
    expect(computeCellFogAlpha(0.5)).toBeCloseTo(
      (FOG_UNEXPLORED_ALPHA + FOG_EXPLORED_ALPHA) / 2,
      5,
    );
  });

  it("reveals cells near the player, keeps nearby trail lit, and darkens far cells again", () => {
    const state = createFogOfWarState({
      id: "west_late_night",
      widthPx: 960,
      heightPx: 320,
    });

    // Player starts around (80, 160)
    stepFogOfWar(state, 80, 160, 0);
    const startCellIdx = Math.floor(160 / FOG_CELL_SIZE_PX) * state.cols + Math.floor(80 / FOG_CELL_SIZE_PX);
    const farUnvisitedIdx = Math.floor(160 / FOG_CELL_SIZE_PX) * state.cols + Math.floor(600 / FOG_CELL_SIZE_PX);

    expect(state.cells[startCellIdx]).toBe(1);
    expect(state.cells[farUnvisitedIdx]).toBe(0);

    // Move within memory keep radius (e.g. +140px, still < FOG_MEMORY_KEEP_RADIUS_PX = 190px)
    const nearbyX = 80 + FOG_REVEAL_RADIUS_PX + 40;
    expect(nearbyX - 80).toBeLessThan(FOG_MEMORY_KEEP_RADIUS_PX);
    stepFogOfWar(state, nearbyX, 160, 0.25);
    expect(state.cells[startCellIdx]).toBe(1);

    // Move far away (> 350px) and advance simulation time so the old spot fades back to 0
    for (let i = 0; i < 15; i += 1) {
      stepFogOfWar(state, 520, 160, 0.2);
    }
    expect(state.cells[startCellIdx]).toBe(0);
    expect(computeCellFogAlpha(state.cells[startCellIdx])).toBeCloseTo(
      FOG_UNEXPLORED_ALPHA,
      5,
    );
  });

  it("does not decay explored cells when dt is 0 (e.g. paused or initial spawn)", () => {
    const state = createFogOfWarState({
      id: "ancient_temple",
      widthPx: 960,
      heightPx: 320,
    });

    stepFogOfWar(state, 80, 160, 0);
    const startCellIdx = Math.floor(160 / FOG_CELL_SIZE_PX) * state.cols + Math.floor(80 / FOG_CELL_SIZE_PX);
    expect(state.cells[startCellIdx]).toBe(1);

    stepFogOfWar(state, 700, 160, 0);
    expect(state.cells[startCellIdx]).toBe(1);
  });

  it("collects player vision circle plus visible ambient lights and eternal torches", () => {
    const map = makeStubMap({
      id: "ancient_temple",
      ambientLights: [
        { kind: "candelabra", x: 140, y: 120 },
        { kind: "candle", x: 200, y: 90 },
        { kind: "candelabra", x: 900, y: 120 }, // far off-screen
      ],
      eternalTorches: [
        { torchId: "t1", purifiedByQuest: "MQ7", defaultColor: "purple", x: 240, y: 140 },
        { torchId: "t2", purifiedByQuest: "MQ7", defaultColor: "red", x: 920, y: 140 }, // far off-screen
      ],
    });

    const lights = collectVisibleFogLights(map, 160, 140, 1.5, 0, 0, 320, 180);
    expect(lights).toHaveLength(4);
    expect(lights[0]).toEqual({
      x: 160,
      y: 140,
      innerRadius: FOG_VISION_INNER_RADIUS_PX,
      outerRadius: FOG_VISION_OUTER_RADIUS_PX,
      strength: 1,
    });
    expect(lights[1].strength).toBe(0.9); // candelabra
    expect(lights[2].strength).toBe(0.8); // candle
    expect(lights[3].strength).toBe(0.95); // eternal torch
  });
});
