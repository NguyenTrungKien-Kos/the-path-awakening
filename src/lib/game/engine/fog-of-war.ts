import type { ParsedGameMap } from "@/lib/game/maps/ldtk-types";
import { MAP_IDS } from "@/lib/game/seed-catalog";

export const FOG_CELL_SIZE_PX = 16;
export const FOG_UNEXPLORED_ALPHA = 0.85;
export const FOG_EXPLORED_ALPHA = 0.48;
export const FOG_VISION_INNER_RADIUS_PX = 58;
export const FOG_VISION_OUTER_RADIUS_PX = 98;
export const FOG_REVEAL_RADIUS_PX = 84;
export const FOG_MEMORY_KEEP_RADIUS_PX = 190;
export const FOG_MEMORY_FADE_END_RADIUS_PX = 310;
export const FOG_DECAY_MIN_RATE = 0.22;
export const FOG_DECAY_MAX_RATE = 0.75;

export interface FogOfWarState {
  mapId: string;
  cols: number;
  rows: number;
  cellSize: number;
  /** Per-cell exploration factor in [0, 1] (0 = 85% dark, 1 = ~48% light fog). */
  cells: Float32Array;
}

export interface FogLightHole {
  x: number;
  y: number;
  innerRadius: number;
  outerRadius: number;
  strength: number;
}

/**
 * Returns true for every playable map except the safe village (`shivering_candle`).
 */
export function isFogOfWarMap(mapId: string): boolean {
  return mapId !== MAP_IDS.SHIVERING_CANDLE;
}

/**
 * Creates a fresh Fog of War grid sized to the target map.
 */
export function createFogOfWarState(map: Pick<ParsedGameMap, "id" | "widthPx" | "heightPx">): FogOfWarState {
  const cellSize = FOG_CELL_SIZE_PX;
  const cols = Math.max(1, Math.ceil(map.widthPx / cellSize));
  const rows = Math.max(1, Math.ceil(map.heightPx / cellSize));
  return {
    mapId: map.id,
    cols,
    rows,
    cellSize,
    cells: new Float32Array(cols * rows),
  };
}

/**
 * Advances Fog of War exploration:
 * - Cells inside `FOG_REVEAL_RADIUS_PX` become fully explored (`1.0`).
 * - Explored cells within `FOG_MEMORY_KEEP_RADIUS_PX` remain in Layer 2 light fog.
 * - Explored cells farther away smoothly decay back toward `0` (85% darkness).
 */
export function stepFogOfWar(
  state: FogOfWarState,
  playerCenterX: number,
  playerCenterY: number,
  dt: number,
): void {
  const safeDt = Math.max(0, Math.min(0.25, dt));
  const { cols, rows, cellSize, cells } = state;
  const revealRadiusSq = FOG_REVEAL_RADIUS_PX * FOG_REVEAL_RADIUS_PX;
  const keepRadiusSq = FOG_MEMORY_KEEP_RADIUS_PX * FOG_MEMORY_KEEP_RADIUS_PX;
  const fadeRange = Math.max(1, FOG_MEMORY_FADE_END_RADIUS_PX - FOG_MEMORY_KEEP_RADIUS_PX);
  const halfCell = cellSize * 0.5;

  for (let row = 0; row < rows; row += 1) {
    const cy = row * cellSize + halfCell;
    const dy = cy - playerCenterY;
    const dySq = dy * dy;
    const rowOffset = row * cols;

    for (let col = 0; col < cols; col += 1) {
      const cx = col * cellSize + halfCell;
      const dx = cx - playerCenterX;
      const distSq = dx * dx + dySq;
      const idx = rowOffset + col;

      if (distSq <= revealRadiusSq) {
        cells[idx] = 1;
        continue;
      }

      const current = cells[idx];
      if (current <= 0 || distSq <= keepRadiusSq || safeDt <= 0) {
        continue;
      }

      const dist = Math.sqrt(distSq);
      const t = Math.min(1, (dist - FOG_MEMORY_KEEP_RADIUS_PX) / fadeRange);
      const decayRate = FOG_DECAY_MIN_RATE + t * (FOG_DECAY_MAX_RATE - FOG_DECAY_MIN_RATE);
      const next = current - decayRate * safeDt;
      cells[idx] = next > 0.005 ? next : 0;
    }
  }
}

/**
 * Computes the base fog alpha (`0.48`..`0.85`) for a single cell value in `[0, 1]`.
 */
export function computeCellFogAlpha(exploration: number): number {
  const clamped = Math.max(0, Math.min(1, exploration));
  return FOG_UNEXPLORED_ALPHA - clamped * (FOG_UNEXPLORED_ALPHA - FOG_EXPLORED_ALPHA);
}

/**
 * Collects world-space light sources (player vision + ambient lights + eternal torches)
 * that punch brightness through the fog layer within the current camera window.
 */
export function collectVisibleFogLights(
  map: ParsedGameMap,
  playerCenterX: number,
  playerCenterY: number,
  elapsedTime: number,
  camX: number,
  camY: number,
  worldViewW: number,
  worldViewH: number,
): FogLightHole[] {
  const holes: FogLightHole[] = [
    {
      x: playerCenterX,
      y: playerCenterY,
      innerRadius: FOG_VISION_INNER_RADIUS_PX,
      outerRadius: FOG_VISION_OUTER_RADIUS_PX,
      strength: 1,
    },
  ];

  const pad = 96;
  const minX = camX - pad;
  const maxX = camX + worldViewW + pad;
  const minY = camY - pad;
  const maxY = camY + worldViewH + pad;

  for (let i = 0; i < map.ambientLights.length; i += 1) {
    const light = map.ambientLights[i];
    const w = light.kind === "candelabra" ? 16 : 8;
    const drawX = light.kind === "candelabra" ? light.x : light.x + 4;
    const gx = drawX + w / 2;
    const gy = light.y + (light.kind === "candelabra" ? 10 : 6);
    if (gx < minX || gx > maxX || gy < minY || gy > maxY) continue;

    const flicker = 0.92 + Math.sin(elapsedTime * 9 + i * 1.9) * 0.08;
    holes.push({
      x: gx,
      y: gy,
      innerRadius: light.kind === "candelabra" ? 12 : 7,
      outerRadius: (light.kind === "candelabra" ? 48 : 32) * flicker,
      strength: light.kind === "candelabra" ? 0.9 : 0.8,
    });
  }

  for (let i = 0; i < map.eternalTorches.length; i += 1) {
    const torch = map.eternalTorches[i];
    const gx = torch.x + 8;
    const gy = torch.y + 8;
    if (gx < minX || gx > maxX || gy < minY || gy > maxY) continue;

    const pulse = 0.94 + Math.sin(elapsedTime * 4 + i) * 0.06;
    holes.push({
      x: gx,
      y: gy,
      innerRadius: 16,
      outerRadius: 68 * pulse,
      strength: 0.95,
    });
  }

  return holes;
}
