"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  CoinsIcon,
  FlameIcon,
  MapPinIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import Link from "next/link";
import type { PathwayType } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TINY_SWORDS_ICONS } from "@/components/ui/tiny-swords/assets";
import {
  type AnimatedSpriteRenderer,
  createAnimatedSpriteRenderer,
  drawIdleNpcSprite,
} from "@/lib/game/assets/animated-sprites";
import type { SpriteKey } from "@/lib/game/assets/manifest";
import { createSpriteLoader, type SpriteLoader } from "@/lib/game/assets/sprite-loader";
import {
  createSoundEngine,
  DEFAULT_BGM_VOLUME,
  type SoundEngine,
} from "@/lib/game/audio/sound-engine";
import {
  collectVisibleFogLights,
  computeCellFogAlpha,
  createFogOfWarState,
  FOG_UNEXPLORED_ALPHA,
  type FogOfWarState,
  isFogOfWarMap,
  stepFogOfWar,
} from "@/lib/game/engine/fog-of-war";
import {
  buildQuestObjectKey,
  findNearestInteractable,
  type InteractableQuestSummary,
  isQuestObjectHidden,
  type NearbyInteractionTarget,
  resolveQuestArrowNpcCode,
  shouldShowNpcQuestArrow,
} from "@/lib/game/engine/interaction-handler";
import {
  findActiveBoss,
  type MonsterTemplateInput,
} from "@/lib/game/engine/monster-ai";
import {
  createWorldSimulation,
  type DefeatedMonsterEvent,
  type InitialSimulationPlayer,
  respawnMonstersForCurrentMap,
  type SimulationInput,
  stepWorldSimulation,
  type WorldSimulationState,
} from "@/lib/game/engine/world-simulation";
import { fetchWorldMaps } from "@/lib/game/maps/ldtk-loader";
import type { ParsedGameMap, ParsedTile, ParsedWorldMaps } from "@/lib/game/maps/ldtk-types";
import { formatMapDisplayName } from "@/lib/validations/save";

const VIEWPORT_WIDTH = 640;
const VIEWPORT_HEIGHT = 360;
const CAMERA_ZOOM = 2;

export interface ActiveBossSnapshot {
  slug: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
}

export interface GameHudSnapshot {
  characterName: string;
  pathway: PathwayType;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  coin: number;
  currentMapId: string;
  posX: number;
  posY: number;
  activeBoss: ActiveBossSnapshot | null;
}

export interface NearbyNpcInfo {
  npcCode: string;
  displayName: string;
}

export interface GameCanvasSyncPatch {
  version: number;
  pathway?: PathwayType;
  level?: number;
  exp?: number;
  hp?: number;
  maxHp?: number;
  mana?: number;
  maxMana?: number;
  baseAtk?: number;
  baseDef?: number;
  weaponAtkBonus?: number;
  weaponDefBonus?: number;
  armorDefBonus?: number;
  weaponInfusedPathway?: PathwayType;
  coin?: number;
  currentMap?: string;
  posX?: number;
  posY?: number;
  isWorldPurified?: boolean;
}

export interface GameCanvasProps {
  initialPlayer: InitialSimulationPlayer;
  monsterDefinitions?: readonly MonsterTemplateInput[];
  quests?: readonly InteractableQuestSummary[];
  collectedObjectKeys?: readonly string[];
  hideBuiltInHud?: boolean;
  paused?: boolean;
  externalMuted?: boolean;
  externalBgmVolume?: number;
  syncPatch?: GameCanvasSyncPatch;
  onHudUpdate?: (snapshot: GameHudSnapshot) => void;
  onExpEarned?: (expAmount: number) => void;
  onMonstersDefeated?: (events: DefeatedMonsterEvent[]) => void;
  onNearbyNpcChange?: (npc: NearbyNpcInfo | null) => void;
  onInteractNpc?: (npc: NearbyNpcInfo) => void;
  onNearbyTargetChange?: (target: NearbyInteractionTarget | null) => void;
  onInteractTarget?: (target: NearbyInteractionTarget) => void;
}

const LIGHT_A_FRAMES = [
  "/assets/RFCastle_1.0/lightA01.png",
  "/assets/RFCastle_1.0/lightA02.png",
  "/assets/RFCastle_1.0/lightA03.png",
] as const;

const LIGHT_B_FRAMES = [
  "/assets/RFCastle_1.0/lightB01.png",
  "/assets/RFCastle_1.0/lightB02.png",
  "/assets/RFCastle_1.0/lightB03.png",
] as const;

function loadExternalImageAsset(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function preloadMapAssets(
  world: ParsedWorldMaps,
): Promise<ReadonlyMap<string, HTMLImageElement>> {
  const paths = new Set<string>();
  let hasAmbientLights = false;

  for (const mapId of world.mapIds) {
    const map = world.mapsById[mapId];
    for (const tile of map.tiles) {
      if (tile.tilesetPath) paths.add(tile.tilesetPath);
    }
    for (const tile of map.overheadTiles) {
      if (tile.tilesetPath) paths.add(tile.tilesetPath);
    }
    if (map.ambientLights.length > 0) {
      hasAmbientLights = true;
    }
  }

  if (hasAmbientLights) {
    for (const src of LIGHT_A_FRAMES) paths.add(src);
    for (const src of LIGHT_B_FRAMES) paths.add(src);
  }
  paths.add(QUEST_ARROW_ICON_PATH);

  const cache = new Map<string, HTMLImageElement>();
  await Promise.all(
    Array.from(paths).map(async (src) => {
      const img = await loadExternalImageAsset(src);
      if (img) {
        cache.set(src, img);
      }
    }),
  );
  return cache;
}

function drawParsedTiles(
  ctx: CanvasRenderingContext2D,
  tiles: readonly ParsedTile[],
  gridSize: number,
  sprites: SpriteLoader,
  externalImages: ReadonlyMap<string, HTMLImageElement>,
  camX: number,
  camY: number,
  worldViewW: number,
  worldViewH: number,
): void {
  const minX = camX - gridSize;
  const maxX = camX + worldViewW + gridSize;
  const minY = camY - gridSize;
  const maxY = camY + worldViewH + gridSize;

  for (const tile of tiles) {
    if (tile.x < minX || tile.x > maxX || tile.y < minY || tile.y > maxY) {
      continue;
    }

    if (
      tile.tilesetPath &&
      tile.srcX !== undefined &&
      tile.srcY !== undefined
    ) {
      const img = externalImages.get(tile.tilesetPath);
      if (!img) continue;

      if (tile.flip) {
        const flipX = (tile.flip & 1) !== 0;
        const flipY = (tile.flip & 2) !== 0;
        ctx.save();
        ctx.translate(
          tile.x + (flipX ? gridSize : 0),
          tile.y + (flipY ? gridSize : 0),
        );
        ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
        ctx.drawImage(
          img,
          tile.srcX,
          tile.srcY,
          gridSize,
          gridSize,
          0,
          0,
          gridSize,
          gridSize,
        );
        ctx.restore();
      } else {
        ctx.drawImage(
          img,
          tile.srcX,
          tile.srcY,
          gridSize,
          gridSize,
          tile.x,
          tile.y,
          gridSize,
          gridSize,
        );
      }
      continue;
    }

    if (tile.spriteKey) {
      sprites.drawSprite(ctx, tile.spriteKey, tile.x, tile.y, gridSize, gridSize);
    }
  }
}

function drawAmbientLights(
  ctx: CanvasRenderingContext2D,
  map: ParsedGameMap,
  externalImages: ReadonlyMap<string, HTMLImageElement>,
  elapsedTime: number,
  camX: number,
  camY: number,
  worldViewW: number,
  worldViewH: number,
): void {
  if (map.ambientLights.length === 0) return;

  const frameSequence = [0, 1, 2, 1] as const;
  const minX = camX - 48;
  const maxX = camX + worldViewW + 48;
  const minY = camY - 64;
  const maxY = camY + worldViewH + 64;

  for (let i = 0; i < map.ambientLights.length; i += 1) {
    const light = map.ambientLights[i];
    if (light.x < minX || light.x > maxX || light.y < minY || light.y > maxY) {
      continue;
    }

    const frameIdx =
      frameSequence[Math.floor(elapsedTime * 7 + i * 0.7) % frameSequence.length];
    const frames = light.kind === "candelabra" ? LIGHT_A_FRAMES : LIGHT_B_FRAMES;
    const img = externalImages.get(frames[frameIdx]);
    const w = light.kind === "candelabra" ? 16 : 8;
    const h = light.kind === "candelabra" ? 48 : 18;
    const drawX = light.kind === "candelabra" ? light.x : light.x + 4;
    const drawY = light.y;

    if (img) {
      ctx.drawImage(img, drawX, drawY, w, h);
    }

    // Subtle warm candlelight flicker halo
    const flicker = 0.88 + Math.sin(elapsedTime * 9 + i * 1.9) * 0.12;
    const glowX = drawX + w / 2;
    const glowY = drawY + (light.kind === "candelabra" ? 10 : 6);
    const radius = (light.kind === "candelabra" ? 36 : 22) * flicker;
    const glow = ctx.createRadialGradient(glowX, glowY, 2, glowX, glowY, radius);
    glow.addColorStop(0, "rgba(255, 184, 77, 0.22)");
    glow.addColorStop(0.5, "rgba(245, 130, 32, 0.08)");
    glow.addColorStop(1, "rgba(245, 130, 32, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(glowX, glowY, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const EAST_LATE_NIGHT_DARKNESS_ALPHA = FOG_UNEXPLORED_ALPHA;
export const WEST_LATE_NIGHT_DARKNESS_ALPHA = FOG_UNEXPLORED_ALPHA;
export const SOUTH_LATE_NIGHT_DARKNESS_ALPHA = FOG_UNEXPLORED_ALPHA;
export const ANCIENT_TEMPLE_DARKNESS_ALPHA = FOG_UNEXPLORED_ALPHA;

export function getMapDarknessConfig(
  mapId: string,
): { kind: "fog-of-war"; alpha: number } | { kind: "radial-vignette"; alpha: number } {
  if (isFogOfWarMap(mapId)) {
    return { kind: "fog-of-war", alpha: FOG_UNEXPLORED_ALPHA };
  }
  return { kind: "radial-vignette", alpha: 0.32 };
}

function findSacredRiverTopY(map: ParsedGameMap): number | null {
  if (map.id !== "south_late_night") return null;
  for (let r = 0; r < map.rows; r += 1) {
    const rowOffset = r * map.cols;
    for (let c = 0; c < map.cols; c += 1) {
      if (map.collisionGrid[rowOffset + c] === 2) {
        return r * map.gridSize;
      }
    }
  }
  return null;
}

interface FogCanvasBuffers {
  fogCanvas: HTMLCanvasElement;
  fogCtx: CanvasRenderingContext2D;
  maskCanvas: HTMLCanvasElement;
  maskCtx: CanvasRenderingContext2D;
  maskImageData: ImageData | null;
}

function createFogCanvasBuffers(
  worldViewW: number,
  worldViewH: number,
): FogCanvasBuffers | null {
  if (typeof document === "undefined") return null;
  const fogCanvas = document.createElement("canvas");
  fogCanvas.width = Math.ceil(worldViewW);
  fogCanvas.height = Math.ceil(worldViewH);
  const fogCtx = fogCanvas.getContext("2d");

  const maskCanvas = document.createElement("canvas");
  const maskCtx = maskCanvas.getContext("2d");

  if (!fogCtx || !maskCtx) return null;
  return {
    fogCanvas,
    fogCtx,
    maskCanvas,
    maskCtx,
    maskImageData: null,
  };
}

function drawFogOfWarLayer(
  ctx: CanvasRenderingContext2D,
  map: ParsedGameMap,
  fogState: FogOfWarState | null,
  fogBuffers: FogCanvasBuffers | null,
  playerCenterX: number,
  playerCenterY: number,
  elapsedTime: number,
  camX: number,
  camY: number,
  worldViewW: number,
  worldViewH: number,
  fallbackAlpha: number,
): void {
  const camXFloor = Math.floor(camX);
  const camYFloor = Math.floor(camY);

  if (!fogBuffers || !fogState) {
    // Graceful fallback if offscreen 2D contexts are unavailable
    const gradient = ctx.createRadialGradient(
      playerCenterX,
      playerCenterY,
      58,
      playerCenterX,
      playerCenterY,
      110,
    );
    gradient.addColorStop(0, "rgba(6, 7, 13, 0)");
    gradient.addColorStop(1, `rgba(6, 7, 13, ${fallbackAlpha.toFixed(2)})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(camXFloor - 16, camYFloor - 16, worldViewW + 32, worldViewH + 32);
    return;
  }

  const { fogCanvas, fogCtx, maskCanvas, maskCtx } = fogBuffers;
  const gridSize = fogState.cellSize;
  const startCol = Math.floor(camXFloor / gridSize) - 1;
  const startRow = Math.floor(camYFloor / gridSize) - 1;
  const endCol = Math.ceil((camXFloor + worldViewW) / gridSize) + 1;
  const endRow = Math.ceil((camYFloor + worldViewH) / gridSize) + 1;
  const maskCols = Math.max(1, endCol - startCol + 1);
  const maskRows = Math.max(1, endRow - startRow + 1);

  if (
    maskCanvas.width !== maskCols ||
    maskCanvas.height !== maskRows ||
    !fogBuffers.maskImageData
  ) {
    maskCanvas.width = maskCols;
    maskCanvas.height = maskRows;
    fogBuffers.maskImageData = maskCtx.createImageData(maskCols, maskRows);
  }

  const imageData = fogBuffers.maskImageData;
  const data = imageData.data;

  for (let r = 0; r < maskRows; r += 1) {
    const mapRow = startRow + r;
    const inRow = mapRow >= 0 && mapRow < fogState.rows;
    const rowOffset = mapRow * fogState.cols;

    for (let c = 0; c < maskCols; c += 1) {
      const mapCol = startCol + c;
      const exploration =
        inRow && mapCol >= 0 && mapCol < fogState.cols
          ? fogState.cells[rowOffset + mapCol]
          : 0;
      const alpha = computeCellFogAlpha(exploration);
      const pIdx = (r * maskCols + c) * 4;
      data[pIdx] = 6;
      data[pIdx + 1] = 7;
      data[pIdx + 2] = 13;
      data[pIdx + 3] = Math.round(alpha * 255);
    }
  }

  maskCtx.putImageData(imageData, 0, 0);

  fogCtx.save();
  fogCtx.globalCompositeOperation = "source-over";
  fogCtx.clearRect(0, 0, fogCanvas.width, fogCanvas.height);
  fogCtx.imageSmoothingEnabled = true;

  const destX = startCol * gridSize - camXFloor;
  const destY = startRow * gridSize - camYFloor;
  fogCtx.drawImage(maskCanvas, destX, destY, maskCols * gridSize, maskRows * gridSize);

  // Carve smooth light holes for the player vision circle, ambient lights, and eternal torches
  fogCtx.globalCompositeOperation = "destination-out";
  const lights = collectVisibleFogLights(
    map,
    playerCenterX,
    playerCenterY,
    elapsedTime,
    camX,
    camY,
    worldViewW,
    worldViewH,
  );

  for (const light of lights) {
    const lx = light.x - camXFloor;
    const ly = light.y - camYFloor;
    const grad = fogCtx.createRadialGradient(
      lx,
      ly,
      light.innerRadius,
      lx,
      ly,
      light.outerRadius,
    );
    grad.addColorStop(0, `rgba(0, 0, 0, ${light.strength})`);
    grad.addColorStop(0.55, `rgba(0, 0, 0, ${(light.strength * 0.55).toFixed(3)})`);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    fogCtx.fillStyle = grad;
    fogCtx.beginPath();
    fogCtx.arc(lx, ly, light.outerRadius, 0, Math.PI * 2);
    fogCtx.fill();
  }

  // Softly illuminate the Sacred Aquamus River shoreline in South Late-Night Woods
  const riverTopY = findSacredRiverTopY(map);
  if (riverTopY !== null) {
    const localRiverTop = riverTopY - camYFloor;
    if (localRiverTop - 32 <= fogCanvas.height) {
      const riverGlowTop = localRiverTop - 28;
      const riverGlowBottom = Math.min(fogCanvas.height, map.heightPx - camYFloor);
      if (riverGlowBottom > riverGlowTop) {
        const riverGrad = fogCtx.createLinearGradient(0, riverGlowTop, 0, localRiverTop + 20);
        riverGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
        riverGrad.addColorStop(1, "rgba(0, 0, 0, 0.55)");
        fogCtx.fillStyle = riverGrad;
        fogCtx.fillRect(0, riverGlowTop, fogCanvas.width, riverGlowBottom - riverGlowTop);
      }
    }
  }

  fogCtx.restore();
  ctx.drawImage(fogCanvas, camXFloor, camYFloor, worldViewW, worldViewH);
}

function drawGlowingSacredRiver(
  ctx: CanvasRenderingContext2D,
  map: ParsedGameMap,
  elapsedTime: number,
  camX: number,
  camY: number,
  worldViewW: number,
  worldViewH: number,
): void {
  const riverTopY = findSacredRiverTopY(map);
  if (riverTopY === null) return;

  const viewTop = camY - 16;
  const viewBottom = camY + worldViewH + 16;
  if (riverTopY - 36 > viewBottom || map.heightPx < viewTop) return;

  const leftX = Math.max(0, Math.floor(camX - 16));
  const width = Math.min(map.widthPx - leftX, Math.ceil(worldViewW + 32));
  if (width <= 0) return;

  const pulse = Math.sin(elapsedTime * 2.4) * 0.05;

  ctx.save();
  // Soft cyan Aquamus light spilling onto the southern riverbank above the water
  const bankGlowHeight = 32;
  const bankGrad = ctx.createLinearGradient(
    0,
    riverTopY - bankGlowHeight,
    0,
    riverTopY,
  );
  bankGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
  bankGrad.addColorStop(1, `rgba(56, 189, 248, ${(0.26 + pulse).toFixed(2)})`);
  ctx.fillStyle = bankGrad;
  ctx.fillRect(leftX, riverTopY - bankGlowHeight, width, bankGlowHeight);

  // Luminous Sacred River surface cutting cleanly through the 50% night veil
  const riverGrad = ctx.createLinearGradient(0, riverTopY, 0, map.heightPx);
  riverGrad.addColorStop(0, `rgba(125, 211, 252, ${(0.38 + pulse).toFixed(2)})`);
  riverGrad.addColorStop(0.25, `rgba(56, 189, 248, ${(0.30 + pulse).toFixed(2)})`);
  riverGrad.addColorStop(1, `rgba(14, 165, 233, ${(0.22 + pulse).toFixed(2)})`);
  ctx.fillStyle = riverGrad;
  ctx.fillRect(leftX, riverTopY, width, map.heightPx - riverTopY);

  // Glowing shoreline crest & gentle drifting water glints
  ctx.fillStyle = `rgba(224, 242, 254, ${(0.55 + pulse).toFixed(2)})`;
  ctx.fillRect(leftX, riverTopY, width, 2);

  ctx.fillStyle = "rgba(224, 250, 255, 0.42)";
  for (let row = 0; row < 4; row += 1) {
    const wy = riverTopY + 10 + row * 24;
    if (wy > viewBottom) break;
    const drift = ((elapsedTime * (12 + row * 3)) % 48) - 24;
    for (let wx = leftX - (leftX % 48); wx < leftX + width; wx += 48) {
      const shimmerW = 10 + ((row + Math.floor(wx / 48)) % 3) * 4;
      ctx.fillRect(Math.floor(wx + drift), wy, shimmerW, 1.5);
    }
  }
  ctx.restore();
}

export const QUEST_ARROW_ICON_PATH = TINY_SWORDS_ICONS.back;

export function drawQuestArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsedTime: number,
  arrowImage?: HTMLImageElement,
): void {
  const bob = Math.sin(elapsedTime * 5) * 2.5;
  const cx = Math.floor(x);
  const tipY = Math.floor(y + bob);

  if (arrowImage) {
    const size = 14;
    ctx.save();
    ctx.translate(cx, tipY - size / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(arrowImage, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.fillStyle = "#0b0c14";
  ctx.fillRect(cx - 4, tipY - 12, 8, 7);
  ctx.beginPath();
  ctx.moveTo(cx - 7, tipY - 6);
  ctx.lineTo(cx + 7, tipY - 6);
  ctx.lineTo(cx, tipY + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ef4444";
  ctx.fillRect(cx - 2, tipY - 11, 4, 6);
  ctx.beginPath();
  ctx.moveTo(cx - 5, tipY - 5);
  ctx.lineTo(cx + 5, tipY - 5);
  ctx.lineTo(cx, tipY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function resolveInteractPromptAnchor(
  map: ParsedGameMap,
  target: NearbyInteractionTarget,
  pathway: PathwayType,
  quests: readonly InteractableQuestSummary[] = [],
  playerLevel = 1,
  playerCenterX?: number,
): { x: number; y: number } | null {
  if (target.kind === "npc") {
    const npc = map.npcs.find((entry) => entry.npcCode === target.npcCode);
    if (!npc) return null;
    const hasQuestArrow = shouldShowNpcQuestArrow(
      npc.npcCode,
      pathway,
      quests,
      playerLevel,
    );
    return {
      x: npc.x + 8,
      y: hasQuestArrow ? npc.y - 46 : npc.y - 32,
    };
  }

  if (target.kind === "quest-object") {
    const obj = map.questObjects.find(
      (entry) =>
        buildQuestObjectKey(map.id, entry.objectCode, entry.x, entry.y) ===
        target.objectKey,
    );
    if (!obj) return null;
    if (obj.objectCode === "sacred-spring") {
      const anchorX =
        playerCenterX !== undefined
          ? Math.max(obj.x + 12, Math.min(obj.x + obj.width - 12, playerCenterX))
          : obj.x + obj.width / 2;
      return {
        x: anchorX,
        y: obj.y + obj.height + 14,
      };
    }
    return {
      x: obj.x + obj.width / 2,
      y: obj.y - 10,
    };
  }

  const torch = map.eternalTorches.find(
    (entry) => entry.torchId === target.torchId,
  );
  if (!torch) return null;
  return {
    x: torch.x + 8,
    y: torch.y - 10,
  };
}

function drawInteractKeyPrompt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsedTime: number,
): void {
  const bob = Math.sin(elapsedTime * 5) * 1.5;
  const cx = Math.floor(x);
  const cy = Math.floor(y + bob);
  const boxSize = 11;
  const left = Math.floor(cx - boxSize / 2);
  const top = Math.floor(cy - boxSize / 2);

  ctx.save();
  ctx.fillStyle = "#0b0c14";
  ctx.fillRect(left - 1, top - 1, boxSize + 2, boxSize + 2);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(left, top, boxSize, boxSize);
  ctx.fillStyle = "#1c120b";
  ctx.fillRect(left + 1, top + 1, boxSize - 2, boxSize - 2);

  ctx.font = "bold 7px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fef3c7";
  ctx.fillText("E", cx, cy + 0.5);
  ctx.restore();
}

function renderWorldFrame(
  ctx: CanvasRenderingContext2D,
  sim: WorldSimulationState,
  sprites: SpriteLoader,
  animatedSprites: AnimatedSpriteRenderer,
  externalImages: ReadonlyMap<string, HTMLImageElement>,
  collectedObjectKeys: ReadonlySet<string>,
  showCanvasBossBar = true,
  nearbyTarget: NearbyInteractionTarget | null = null,
  quests: readonly InteractableQuestSummary[] = [],
  fogState: FogOfWarState | null = null,
  fogBuffers: FogCanvasBuffers | null = null,
): void {
  const map: ParsedGameMap | undefined = sim.world.mapsById[sim.currentMapId];
  if (!map) return;

  const isDead = sim.player.hp <= 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (isDead) {
    ctx.filter = "grayscale(100%) contrast(115%)";
  }

  ctx.fillStyle = map.bgColor;
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  const worldViewW = VIEWPORT_WIDTH / CAMERA_ZOOM;
  const worldViewH = VIEWPORT_HEIGHT / CAMERA_ZOOM;

  const targetCamX = sim.player.x + sim.player.width / 2 - worldViewW / 2;
  const targetCamY = sim.player.y + sim.player.height / 2 - worldViewH / 2;

  const maxCamX = Math.max(0, map.widthPx - worldViewW);
  const maxCamY = Math.max(0, map.heightPx - worldViewH);

  const camX =
    map.widthPx <= worldViewW
      ? -(worldViewW - map.widthPx) / 2
      : Math.max(0, Math.min(maxCamX, targetCamX));
  const camY =
    map.heightPx <= worldViewH
      ? -(worldViewH - map.heightPx) / 2
      : Math.max(0, Math.min(maxCamY, targetCamY));

  ctx.save();
  ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
  ctx.translate(-Math.floor(camX), -Math.floor(camY));

  // 1. Tiles (Floor, Walls, Decor)
  drawParsedTiles(
    ctx,
    map.tiles,
    map.gridSize,
    sprites,
    externalImages,
    camX,
    camY,
    worldViewW,
    worldViewH,
  );

  // 1.5 Animated Ambient Lights (RFCastle candelabras & wall candles)
  drawAmbientLights(
    ctx,
    map,
    externalImages,
    sim.elapsedTime,
    camX,
    camY,
    worldViewW,
    worldViewH,
  );

  // 2. Eternal Torches (portal transitions remain active without drawing a portal icon)
  for (let i = 0; i < map.eternalTorches.length; i += 1) {
    const torch = map.eternalTorches[i];
    const isRed = torch.defaultColor === "red" || sim.player.isWorldPurified;
    const torchSprite: SpriteKey = isRed ? "object-torch-red" : "object-torch-purple";
    sprites.drawSprite(ctx, torchSprite, torch.x, torch.y, 16, 16);

    const flicker = 0.9 + Math.sin(sim.elapsedTime * 5 + i * 1.3) * 0.1;
    const gx = torch.x + 8;
    const gy = torch.y + 8;
    const glowR = 40 * flicker;
    const glow = ctx.createRadialGradient(gx, gy, 2, gx, gy, glowR);
    glow.addColorStop(
      0,
      isRed ? "rgba(255, 168, 76, 0.28)" : "rgba(192, 132, 252, 0.28)",
    );
    glow.addColorStop(
      0.55,
      isRed ? "rgba(245, 110, 32, 0.10)" : "rgba(147, 51, 234, 0.10)",
    );
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(gx, gy, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Quest Objects (hide harvested nodes, resolved objects, and altar-free sacred river)
  for (const obj of map.questObjects) {
    if (obj.objectCode === "sacred-spring") {
      continue;
    }
    if (
      isQuestObjectHidden(
        map.id,
        obj.objectCode,
        obj.questCode,
        obj.x,
        obj.y,
        quests,
        collectedObjectKeys,
      )
    ) {
      continue;
    }
    sprites.drawSprite(ctx, obj.spriteKey, obj.x, obj.y, obj.width, obj.height);
  }

  // 5. Dropped Coins
  for (const coin of sim.coins) {
    const bob = Math.sin(sim.elapsedTime * 5 + coin.id) * 1.5;
    sprites.drawSprite(ctx, "object-coin", coin.x, coin.y + bob, 16, 16);
  }

  // 6. NPCs (+ single Tiny Swords guiding arrow on the active objective NPC)
  const questArrowNpcCode = resolveQuestArrowNpcCode(
    sim.player.pathway,
    quests,
    sim.player.level,
  );
  const questArrowImage = externalImages.get(QUEST_ARROW_ICON_PATH);
  for (const npc of map.npcs) {
    drawIdleNpcSprite(
      ctx,
      sprites,
      npc.spriteKey,
      npc.npcCode,
      npc.x,
      npc.y,
      sim.elapsedTime,
    );
    ctx.font = "6px monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(11, 12, 20, 0.78)";
    const textWidth = ctx.measureText(npc.displayName).width + 6;
    ctx.fillRect(npc.x + 8 - textWidth / 2, npc.y - 24, textWidth, 8);
    ctx.fillStyle = "#f3efe6";
    ctx.fillText(npc.displayName, npc.x + 8, npc.y - 18);

    if (npc.npcCode === questArrowNpcCode) {
      drawQuestArrow(ctx, npc.x + 8, npc.y - 27, sim.elapsedTime, questArrowImage);
    }
  }

  // 6.5 Boss Warning Telegraphs (Slam Circle & Warlordz Dash Lane)
  for (const telegraph of sim.telegraphs) {
    const progress = 1 - Math.max(0, Math.min(1, telegraph.remaining / telegraph.duration));
    ctx.save();
    if (
      telegraph.kind === "dash-warning" &&
      telegraph.endX !== undefined &&
      telegraph.endY !== undefined
    ) {
      const laneWidth = telegraph.radius * 2;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(168, 85, 247, 0.28)";
      ctx.lineWidth = laneWidth;
      ctx.beginPath();
      ctx.moveTo(telegraph.x, telegraph.y);
      ctx.lineTo(telegraph.endX, telegraph.endY);
      ctx.stroke();

      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(telegraph.x, telegraph.y);
      ctx.lineTo(telegraph.endX, telegraph.endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Advancing charge indicator along the dash lane
      const chargeX = telegraph.x + (telegraph.endX - telegraph.x) * progress;
      const chargeY = telegraph.y + (telegraph.endY - telegraph.y) * progress;
      ctx.strokeStyle = "rgba(239, 68, 68, 0.45)";
      ctx.lineWidth = Math.max(4, laneWidth * progress);
      ctx.beginPath();
      ctx.moveTo(telegraph.x, telegraph.y);
      ctx.lineTo(chargeX, chargeY);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
    ctx.beginPath();
    ctx.arc(telegraph.x, telegraph.y, telegraph.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(telegraph.x, telegraph.y, telegraph.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Expanding inner countdown ring
    ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
    ctx.beginPath();
    ctx.arc(telegraph.x, telegraph.y, Math.max(2, telegraph.radius * progress), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 6.75 Monsters & Bosses
  for (const monster of sim.monsters) {
    if (monster.hp <= 0) continue;
    const drawSize = monster.isBoss ? 48 : 24;
    const drawX = monster.x + (monster.width - drawSize) / 2;
    const drawY = monster.y + monster.height - drawSize;

    if (monster.slowTimer > 0) {
      ctx.save();
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(
        monster.x + monster.width / 2,
        monster.y + monster.height - 2,
        monster.width * 0.65,
        4,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }

    const drewAnimated = animatedSprites.drawAnimatedMonster(
      ctx,
      monster,
      sim.elapsedTime,
    );
    if (!drewAnimated) {
      sprites.drawSprite(ctx, monster.spriteKey, drawX, drawY, drawSize, drawSize);
    }

    if (monster.hitFlashTimer > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.fillRect(monster.x, monster.y, monster.width, monster.height);
      ctx.restore();
    }

    if (!monster.isBoss && monster.hp < monster.maxHp) {
      const barW = 20;
      const barH = 3;
      const barX = monster.x + monster.width / 2 - barW / 2;
      const barY = drewAnimated ? monster.y - 8 : drawY - 4;
      const ratio = Math.max(0, Math.min(1, monster.hp / monster.maxHp));
      ctx.fillStyle = "rgba(11, 12, 20, 0.85)";
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);
    }
  }

  // 7. Player (Tiny Swords Blue Warrior animated sheet with procedural fallback)
  const drewAnimatedPlayer = animatedSprites.drawAnimatedPlayer(
    ctx,
    sim.player,
    sim.elapsedTime,
  );
  if (!drewAnimatedPlayer) {
    const isSwinging = sim.player.swingTimer > 0;
    const playerSpriteKey: SpriteKey = isSwinging
      ? `player-swing-${sim.player.facing}`
      : `player-${sim.player.facing}`;
    sprites.drawSprite(
      ctx,
      playerSpriteKey,
      sim.player.x - 5,
      sim.player.y - 8,
      24,
      24,
    );
  }

  // 8. Player Projectiles & Enemy Phantomite Beams
  for (const proj of sim.projectiles) {
    sprites.drawSprite(ctx, proj.spriteKey, proj.x, proj.y, 16, 16);
  }

  for (const eProj of sim.enemyProjectiles) {
    ctx.save();
    ctx.fillStyle = eProj.color;
    ctx.beginPath();
    ctx.arc(eProj.x, eProj.y, eProj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f3e8ff";
    ctx.beginPath();
    ctx.arc(eProj.x, eProj.y, Math.max(2, eProj.radius * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Visual Effects
  for (const effect of sim.effects) {
    const progress = Math.max(0, Math.min(1, effect.ttl / effect.maxTtl));
    if (effect.kind === "boss-explosion") {
      const explosionProgress = 1 - progress;
      const drewExplosion = animatedSprites.drawBossExplosion(
        ctx,
        effect.x,
        effect.y,
        effect.radius * 1.4,
        explosionProgress,
      );
      if (!drewExplosion) {
        ctx.save();
        ctx.globalAlpha = progress;
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(
          effect.x,
          effect.y,
          effect.radius * (0.35 + explosionProgress * 0.85),
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        ctx.restore();
      }
      continue;
    }
    if (effect.kind === "death") {
      if (effect.spriteKey) {
        const deathProgress = 1 - progress;
        animatedSprites.drawMonsterDeathEffect(
          ctx,
          effect.spriteKey,
          effect.x,
          effect.y,
          effect.radius,
          effect.radius,
          effect.facingX ?? 1,
          deathProgress,
        );
      }
      continue;
    }
    ctx.save();
    ctx.globalAlpha = progress;
    if (effect.kind === "text" && effect.text) {
      ctx.font = "bold 7px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = effect.color;
      ctx.fillText(effect.text, effect.x, effect.y - (1 - progress) * 12);
    } else {
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius * (1.15 - progress * 0.35), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 9.5 Overhead Tiles (Archway crowns & tall pillar caps rendered above actors)
  if (map.overheadTiles.length > 0) {
    drawParsedTiles(
      ctx,
      map.overheadTiles,
      map.gridSize,
      sprites,
      externalImages,
      camX,
      camY,
      worldViewW,
      worldViewH,
    );
  }

  // 10. Dynamic Fog of War (outside village) & Village Vignette
  const darkness = getMapDarknessConfig(sim.currentMapId);
  const playerScreenCenterX = sim.player.x + sim.player.width / 2;
  const playerScreenCenterY = sim.player.y + sim.player.height / 2;
  if (darkness.kind === "fog-of-war") {
    drawFogOfWarLayer(
      ctx,
      map,
      fogState,
      fogBuffers,
      playerScreenCenterX,
      playerScreenCenterY,
      sim.elapsedTime,
      camX,
      camY,
      worldViewW,
      worldViewH,
      darkness.alpha,
    );
  } else {
    const fogAlpha = darkness.alpha;
    const gradient = ctx.createRadialGradient(
      playerScreenCenterX,
      playerScreenCenterY,
      46,
      playerScreenCenterX,
      playerScreenCenterY,
      185,
    );
    gradient.addColorStop(0, "rgba(11, 12, 20, 0)");
    gradient.addColorStop(0.55, `rgba(11, 12, 20, ${(fogAlpha * 0.55).toFixed(2)})`);
    gradient.addColorStop(1, `rgba(7, 8, 14, ${fogAlpha.toFixed(2)})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(camX - 16, camY - 16, worldViewW + 32, worldViewH + 32);
  }

  // 10.5 Glowing Sacred Aquamus River aura in South Late-Night Woods
  drawGlowingSacredRiver(
    ctx,
    map,
    sim.elapsedTime,
    camX,
    camY,
    worldViewW,
    worldViewH,
  );

  if (nearbyTarget && !isDead) {
    const promptAnchor = resolveInteractPromptAnchor(
      map,
      nearbyTarget,
      sim.player.pathway,
      quests,
      sim.player.level,
      sim.player.x + sim.player.width / 2,
    );
    if (promptAnchor) {
      drawInteractKeyPrompt(ctx, promptAnchor.x, promptAnchor.y, sim.elapsedTime);
    }
  }

  ctx.restore();

  // Large Boss Health Bar in screen space when engaged (hidden when GameShell renders Tiny Swords Boss Bar)
  const activeBoss =
    showCanvasBossBar && !isDead
      ? findActiveBoss(sim.monsters, sim.player.x, sim.player.y)
      : null;
  if (activeBoss) {
    const barWidth = 240;
    const barX = (VIEWPORT_WIDTH - barWidth) / 2;
    const barY = 10;
    const hpRatio = Math.max(0, Math.min(1, activeBoss.hp / activeBoss.maxHp));
    const accent = activeBoss.slug === "warlordz" ? "#a855f7" : "#ef4444";

    ctx.save();
    ctx.fillStyle = "rgba(11, 12, 20, 0.88)";
    ctx.fillRect(barX - 8, barY - 4, barWidth + 16, 32);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX - 8, barY - 4, barWidth + 16, 32);

    ctx.font = "bold 11px serif";
    ctx.fillStyle = "#f3efe6";
    ctx.textAlign = "left";
    ctx.fillText(`${activeBoss.name} (Lv.${activeBoss.level})`, barX, barY + 9);

    ctx.font = "10px monospace";
    ctx.textAlign = "right";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(`${activeBoss.hp} / ${activeBoss.maxHp}`, barX + barWidth, barY + 9);

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(barX, barY + 14, barWidth, 8);
    ctx.fillStyle = accent;
    ctx.fillRect(barX, barY + 14, Math.round(barWidth * hpRatio), 8);
    ctx.restore();
  }

  if (isDead) {
    ctx.fillStyle = "rgba(11, 12, 20, 0.58)";
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    ctx.fillStyle = "#ef4444";
    ctx.font = "bold 28px serif";
    ctx.textAlign = "center";
    ctx.fillText("You Have Fallen", VIEWPORT_WIDTH / 2, VIEWPORT_HEIGHT / 2);
  }

  ctx.restore();
}

function getTargetIdentity(target: NearbyInteractionTarget | null): string {
  if (!target) return "";
  if (target.kind === "npc") return `npc:${target.npcCode}`;
  if (target.kind === "quest-object") return `obj:${target.objectKey}`;
  return `torch:${target.torchId}`;
}

/**
 * Interactive 2D HTML5 Canvas engine rendering the LDtk pixel world,
 * keyboard controls (WASD, Space, J, K, E), jsfxr sound effects, dark fog atmosphere,
 * Elder guiding arrow, and grayscale death state.
 */
export function GameCanvas({
  initialPlayer,
  monsterDefinitions,
  quests = [],
  collectedObjectKeys = [],
  hideBuiltInHud = false,
  paused = false,
  externalMuted,
  externalBgmVolume,
  syncPatch,
  onHudUpdate,
  onExpEarned,
  onMonstersDefeated,
  onNearbyNpcChange,
  onInteractNpc,
  onNearbyTargetChange,
  onInteractTarget,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simulationRef = useRef<WorldSimulationState | null>(null);
  const spriteLoaderRef = useRef<SpriteLoader | null>(null);
  const soundEngineRef = useRef<SoundEngine | null>(null);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const pendingActionRef = useRef({
    dashPressed: false,
    attackPressed: false,
    skillPressed: false,
  });
  const pausedRef = useRef(paused);
  const nearbyTargetRef = useRef<NearbyInteractionTarget | null>(null);
  const questsRef = useRef(quests);
  const collectedObjectKeysRef = useRef<ReadonlySet<string>>(
    new Set(collectedObjectKeys),
  );
  const onNearbyNpcChangeRef = useRef(onNearbyNpcChange);
  const onInteractNpcRef = useRef(onInteractNpc);
  const onNearbyTargetChangeRef = useRef(onNearbyTargetChange);
  const onInteractTargetRef = useRef(onInteractTarget);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onExpEarnedRef = useRef(onExpEarned);
  const onMonstersDefeatedRef = useRef(onMonstersDefeated);
  const monsterDefinitionsRef = useRef(monsterDefinitions);
  const initialMutedRef = useRef(Boolean(externalMuted));
  const initialBgmVolumeRef = useRef(externalBgmVolume ?? DEFAULT_BGM_VOLUME);
  const initialMapRef = useRef(initialPlayer.currentMap);
  const hideBuiltInHudRef = useRef(hideBuiltInHud);
  useEffect(() => {
    hideBuiltInHudRef.current = hideBuiltInHud;
  }, [hideBuiltInHud]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      keysHeldRef.current.clear();
    }
  }, [paused]);

  useLayoutEffect(() => {
    questsRef.current = quests;
  }, [quests]);

  useEffect(() => {
    collectedObjectKeysRef.current = new Set(collectedObjectKeys);
  }, [collectedObjectKeys]);

  useEffect(() => {
    onNearbyNpcChangeRef.current = onNearbyNpcChange;
  }, [onNearbyNpcChange]);

  useEffect(() => {
    onInteractNpcRef.current = onInteractNpc;
  }, [onInteractNpc]);

  useEffect(() => {
    onNearbyTargetChangeRef.current = onNearbyTargetChange;
  }, [onNearbyTargetChange]);

  useEffect(() => {
    onInteractTargetRef.current = onInteractTarget;
  }, [onInteractTarget]);

  useEffect(() => {
    onHudUpdateRef.current = onHudUpdate;
  }, [onHudUpdate]);

  useEffect(() => {
    onExpEarnedRef.current = onExpEarned;
  }, [onExpEarned]);

  useEffect(() => {
    onMonstersDefeatedRef.current = onMonstersDefeated;
  }, [onMonstersDefeated]);

  useEffect(() => {
    monsterDefinitionsRef.current = monsterDefinitions;
  }, [monsterDefinitions]);

  useEffect(() => {
    if (externalMuted === undefined) return;
    const engine = soundEngineRef.current;
    if (engine) {
      engine.setMuted(externalMuted);
      if (!externalMuted) {
        engine.startBgm(
          simulationRef.current?.currentMapId ?? initialMapRef.current,
        );
      }
    }
  }, [externalMuted]);

  useEffect(() => {
    if (externalBgmVolume === undefined) return;
    soundEngineRef.current?.setBgmVolume(externalBgmVolume);
  }, [externalBgmVolume]);

  useEffect(() => {
    if (!syncPatch) return;
    const sim = simulationRef.current;
    if (!sim) return;

    if (syncPatch.pathway !== undefined) sim.player.pathway = syncPatch.pathway;
    if (syncPatch.level !== undefined) sim.player.level = syncPatch.level;
    if (syncPatch.exp !== undefined) sim.player.exp = syncPatch.exp;
    if (syncPatch.hp !== undefined) sim.player.hp = syncPatch.hp;
    if (syncPatch.maxHp !== undefined) sim.player.maxHp = syncPatch.maxHp;
    if (syncPatch.mana !== undefined) sim.player.mana = syncPatch.mana;
    if (syncPatch.maxMana !== undefined) sim.player.maxMana = syncPatch.maxMana;
    if (syncPatch.baseAtk !== undefined) sim.player.baseAtk = syncPatch.baseAtk;
    if (syncPatch.baseDef !== undefined) sim.player.baseDef = syncPatch.baseDef;
    if (syncPatch.weaponAtkBonus !== undefined) {
      sim.player.weaponAtkBonus = syncPatch.weaponAtkBonus;
    }
    if (syncPatch.weaponDefBonus !== undefined) {
      sim.player.weaponDefBonus = syncPatch.weaponDefBonus;
    }
    if (syncPatch.armorDefBonus !== undefined) {
      sim.player.armorDefBonus = syncPatch.armorDefBonus;
    }
    if (syncPatch.weaponInfusedPathway !== undefined) {
      sim.player.weaponInfusedPathway = syncPatch.weaponInfusedPathway;
    }
    if (syncPatch.coin !== undefined) sim.player.coin = syncPatch.coin;
    if (syncPatch.isWorldPurified !== undefined) {
      sim.player.isWorldPurified = syncPatch.isWorldPurified;
    }
    if (syncPatch.currentMap !== undefined && sim.world.mapsById[syncPatch.currentMap]) {
      const nextMap = sim.world.mapsById[syncPatch.currentMap];
      const mapChanged = sim.currentMapId !== syncPatch.currentMap;
      sim.currentMapId = syncPatch.currentMap;
      if (mapChanged) {
        if (syncPatch.posX === undefined) {
          sim.player.x = nextMap.playerSpawn.x;
        }
        if (syncPatch.posY === undefined) {
          sim.player.y = nextMap.playerSpawn.y;
        }
        respawnMonstersForCurrentMap(sim);
        soundEngineRef.current?.startBgm(sim.currentMapId);
      }
    }
    if (syncPatch.posX !== undefined) sim.player.x = syncPatch.posX;
    if (syncPatch.posY !== undefined) sim.player.y = syncPatch.posY;
  }, [syncPatch]);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMuted, setIsMuted] = useState(Boolean(externalMuted));
  const [bgmVolume, setBgmVolume] = useState(externalBgmVolume ?? DEFAULT_BGM_VOLUME);
  const [hud, setHud] = useState<GameHudSnapshot>({
    characterName: initialPlayer.characterName,
    pathway: initialPlayer.pathway,
    level: initialPlayer.level,
    exp: initialPlayer.exp,
    hp: initialPlayer.hp,
    maxHp: initialPlayer.maxHp,
    mana: initialPlayer.mana,
    maxMana: initialPlayer.maxMana,
    coin: initialPlayer.coin,
    currentMapId: initialPlayer.currentMap,
    posX: initialPlayer.posX,
    posY: initialPlayer.posY,
    activeBoss: null,
  });

  const lastNotifiedHudRef = useRef<GameHudSnapshot | null>(null);

  useEffect(() => {
    if (lastNotifiedHudRef.current === hud) {
      return;
    }
    lastNotifiedHudRef.current = hud;
    onHudUpdateRef.current?.(hud);
  }, [hud]);

  const syncHudFromSim = useCallback((sim: WorldSimulationState) => {
    const boss =
      sim.player.hp > 0
        ? findActiveBoss(sim.monsters, sim.player.x, sim.player.y)
        : null;
    const activeBoss: ActiveBossSnapshot | null = boss
      ? {
          slug: boss.slug,
          name: boss.name,
          level: boss.level,
          hp: Math.max(0, Math.round(boss.hp)),
          maxHp: boss.maxHp,
        }
      : null;

    const next: GameHudSnapshot = {
      characterName: sim.player.characterName,
      pathway: sim.player.pathway,
      level: sim.player.level,
      exp: sim.player.exp,
      hp: Math.round(sim.player.hp),
      maxHp: sim.player.maxHp,
      mana: Math.floor(sim.player.mana),
      maxMana: sim.player.maxMana,
      coin: sim.player.coin,
      currentMapId: sim.currentMapId,
      posX: Math.round(sim.player.x),
      posY: Math.round(sim.player.y),
      activeBoss,
    };
    setHud((prev) => {
      if (
        prev.hp === next.hp &&
        prev.mana === next.mana &&
        prev.coin === next.coin &&
        prev.currentMapId === next.currentMapId &&
        prev.pathway === next.pathway &&
        prev.level === next.level &&
        prev.posX === next.posX &&
        prev.posY === next.posY &&
        prev.activeBoss?.slug === next.activeBoss?.slug &&
        prev.activeBoss?.hp === next.activeBoss?.hp &&
        prev.activeBoss?.maxHp === next.activeBoss?.maxHp
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let lastTimestamp = performance.now();

    const spriteLoader = createSpriteLoader();
    const animatedSprites = createAnimatedSpriteRenderer();
    const soundEngine = createSoundEngine(
      initialMutedRef.current,
      initialBgmVolumeRef.current,
    );
    spriteLoaderRef.current = spriteLoader;
    soundEngineRef.current = soundEngine;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (pausedRef.current) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const code = event.code;
      if (
        code === "Space" ||
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight"
      ) {
        event.preventDefault();
      }

      if (!soundEngine.isMuted()) {
        soundEngine.startBgm(
          simulationRef.current?.currentMapId ?? initialMapRef.current,
        );
      }

      keysHeldRef.current.add(code);

      if (!event.repeat) {
        if (code === "Space") pendingActionRef.current.dashPressed = true;
        if (code === "KeyJ") pendingActionRef.current.attackPressed = true;
        if (code === "KeyK") pendingActionRef.current.skillPressed = true;
        if (code === "KeyE" && nearbyTargetRef.current) {
          soundEngine.playSfx("dialogue");
          const target = nearbyTargetRef.current;
          onInteractTargetRef.current?.(target);
          if (target.kind === "npc") {
            onInteractNpcRef.current?.({
              npcCode: target.npcCode,
              displayName: target.displayName,
            });
          }
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      keysHeldRef.current.delete(event.code);
    };

    const handlePointerDown = () => {
      if (!soundEngine.isMuted()) {
        soundEngine.startBgm(
          simulationRef.current?.currentMapId ?? initialMapRef.current,
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("pointerdown", handlePointerDown);

    async function bootEngine() {
      try {
        const [world] = await Promise.all([
          fetchWorldMaps(),
          spriteLoader.preloadAll(),
          animatedSprites.preloadAll(),
        ]);

        if (cancelled) return;

        const externalImages = await preloadMapAssets(world);
        if (cancelled) return;

        const sim = createWorldSimulation(
          world,
          initialPlayer,
          monsterDefinitionsRef.current,
        );

        simulationRef.current = sim;
        soundEngine.startBgm(sim.currentMapId);
        syncHudFromSim(sim);
        setIsLoading(false);

        let fogState: FogOfWarState | null = null;
        const fogBuffers = createFogCanvasBuffers(
          VIEWPORT_WIDTH / CAMERA_ZOOM,
          VIEWPORT_HEIGHT / CAMERA_ZOOM,
        );

        const loop = (now: number) => {
          if (cancelled) return;
          const dt = (now - lastTimestamp) / 1000;
          lastTimestamp = now;

          if (!pausedRef.current) {
            const held = keysHeldRef.current;
            const input: SimulationInput = {
              up: held.has("KeyW") || held.has("ArrowUp"),
              down: held.has("KeyS") || held.has("ArrowDown"),
              left: held.has("KeyA") || held.has("ArrowLeft"),
              right: held.has("KeyD") || held.has("ArrowRight"),
              dashPressed: pendingActionRef.current.dashPressed,
              attackPressed: pendingActionRef.current.attackPressed,
              skillPressed: pendingActionRef.current.skillPressed,
            };

            pendingActionRef.current.dashPressed = false;
            pendingActionRef.current.attackPressed = false;
            pendingActionRef.current.skillPressed = false;

            const stepResult = stepWorldSimulation(sim, input, dt);
            if (stepResult.mapChangedTo) {
              soundEngine.startBgm(stepResult.mapChangedTo);
            }
            for (const sound of stepResult.sounds) {
              soundEngine.playSfx(sound);
            }
            if (stepResult.expEarned > 0) {
              onExpEarnedRef.current?.(stepResult.expEarned);
            }
            if (stepResult.defeatedMonsters.length > 0) {
              onMonstersDefeatedRef.current?.(stepResult.defeatedMonsters);
            }
          } else {
            pendingActionRef.current.dashPressed = false;
            pendingActionRef.current.attackPressed = false;
            pendingActionRef.current.skillPressed = false;
          }

          const currentMap = sim.world.mapsById[sim.currentMapId];
          if (currentMap && isFogOfWarMap(currentMap.id)) {
            const playerCenterX = sim.player.x + sim.player.width / 2;
            const playerCenterY = sim.player.y + sim.player.height / 2;
            if (!fogState || fogState.mapId !== currentMap.id) {
              fogState = createFogOfWarState(currentMap);
              stepFogOfWar(fogState, playerCenterX, playerCenterY, 0);
            } else {
              stepFogOfWar(
                fogState,
                playerCenterX,
                playerCenterY,
                pausedRef.current ? 0 : dt,
              );
            }
          } else {
            fogState = null;
          }

          const nearestTarget = findNearestInteractable(
            currentMap,
            sim.player.x,
            sim.player.y,
            sim.player.width,
            sim.player.height,
            questsRef.current,
            collectedObjectKeysRef.current,
            sim.player.isWorldPurified,
          );
          if (
            getTargetIdentity(nearestTarget) !==
            getTargetIdentity(nearbyTargetRef.current)
          ) {
            nearbyTargetRef.current = nearestTarget;
            onNearbyTargetChangeRef.current?.(nearestTarget);
            onNearbyNpcChangeRef.current?.(
              nearestTarget?.kind === "npc"
                ? {
                    npcCode: nearestTarget.npcCode,
                    displayName: nearestTarget.displayName,
                  }
                : null,
            );
          }

          syncHudFromSim(sim);

          const canvas = canvasRef.current;
          const ctx = canvas?.getContext("2d");
          if (ctx) {
            renderWorldFrame(
              ctx,
              sim,
              spriteLoader,
              animatedSprites,
              externalImages,
              collectedObjectKeysRef.current,
              !hideBuiltInHudRef.current,
              nearbyTargetRef.current,
              questsRef.current,
              fogState,
              fogBuffers,
            );
          }

          rafId = requestAnimationFrame(loop);
        };

        rafId = requestAnimationFrame(loop);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Unable to start Game Canvas.",
          );
          setIsLoading(false);
        }
      }
    }

    void bootEngine();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("pointerdown", handlePointerDown);
      soundEngine.dispose();
    };
  }, [initialPlayer, syncHudFromSim]);

  const handleToggleMute = () => {
    const engine = soundEngineRef.current;
    if (!engine) return;
    const nextMuted = engine.toggleMute();
    if (!nextMuted) {
      engine.startBgm(
        simulationRef.current?.currentMapId ?? initialMapRef.current,
      );
    }
    setIsMuted(nextMuted);
  };

  const handleChangeBgmVolume = (nextVolume: number) => {
    const clamped = Math.min(1, Math.max(0, nextVolume));
    setBgmVolume(clamped);
    const engine = soundEngineRef.current;
    if (!engine) return;
    engine.setBgmVolume(clamped);
    if (clamped > 0 && engine.isMuted()) {
      engine.setMuted(false);
      setIsMuted(false);
      engine.startBgm(
        simulationRef.current?.currentMapId ?? initialMapRef.current,
      );
    }
  };

  if (loadError) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-card p-6 text-center">
        <p className="font-medium text-destructive">{loadError}</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/saves">
            <ArrowLeftIcon aria-hidden="true" />
            <span>Back to Save Slots</span>
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <section
      aria-label="The Path Awakening Gameplay Screen"
      className={
        hideBuiltInHud
          ? "relative h-full w-full overflow-hidden bg-[#0b0c14]"
          : "flex flex-col gap-3"
      }
    >
      {/* Compact Vertical Slice Status Strip (hidden when wrapped by GameShell) */}
      {!hideBuiltInHud && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/saves" aria-label="Exit to Save Slots">
              <ArrowLeftIcon aria-hidden="true" className="size-4" />
              <span>Save Slots</span>
            </Link>
          </Button>
          <Badge variant="outline" className="font-mono text-primary">
            <MapPinIcon aria-hidden="true" className="size-3" />
            <span>{formatMapDisplayName(hud.currentMapId)}</span>
          </Badge>
          {hud.pathway === "NONE" ? (
            <Badge variant="secondary" className="text-destructive">
              Pathway Unawakened — Seek the Village Elder
            </Badge>
          ) : (
            <Badge variant="secondary">
              <FlameIcon aria-hidden="true" className="size-3 text-primary" />
              <span>{hud.pathway}</span>
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
          <span className="font-semibold text-foreground">
            {hud.characterName} <span className="font-mono text-muted-foreground">Lv.{hud.level}</span>
          </span>
          <span className="font-mono text-red-400">
            HP {hud.hp}/{hud.maxHp}
          </span>
          <span className="font-mono text-sky-400">
            MN {hud.mana}/{hud.maxMana}
          </span>
          <span className="flex items-center gap-1 font-mono font-semibold text-primary">
            <CoinsIcon aria-hidden="true" className="size-3.5" />
            <span>{hud.coin}</span>
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleMute}
              aria-label={isMuted ? "Unmute game audio" : "Mute game audio"}
            >
              {isMuted ? (
                <VolumeXIcon aria-hidden="true" className="size-4" />
              ) : (
                <Volume2Icon aria-hidden="true" className="size-4" />
              )}
              <span>{isMuted ? "Muted" : "Audio"}</span>
            </Button>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round((externalBgmVolume ?? bgmVolume) * 100)}
              onChange={(event) => handleChangeBgmVolume(Number(event.target.value) / 100)}
              aria-label="Music volume"
              className="h-1.5 w-20 cursor-pointer accent-amber-400"
            />
          </div>
        </div>
        </div>
      )}

      {/* 2D Pixel Viewport */}
      <div
        className={
          hideBuiltInHud
            ? "relative h-full w-full overflow-hidden bg-[#0b0c14]"
            : "relative overflow-hidden rounded-xl border border-border bg-[#0b0c14] shadow-2xl"
        }
      >
        {isLoading && (
          <div
            className={
              hideBuiltInHud
                ? "flex h-full w-full items-center justify-center text-sm text-muted-foreground"
                : "flex h-[360px] items-center justify-center text-sm text-muted-foreground"
            }
            aria-busy="true"
          >
            Loading Shivering Candle map &amp; pixel graphics...
          </div>
        )}
        <canvas
          ref={canvasRef}
          width={VIEWPORT_WIDTH}
          height={VIEWPORT_HEIGHT}
          tabIndex={0}
          aria-label="2D Shivering Candle Map Viewport"
          className={`pixel-art block focus:outline-none ${
            hideBuiltInHud ? "h-full w-full" : "mx-auto h-auto w-full max-w-[960px]"
          } ${isLoading ? "hidden" : ""} ${hud.hp <= 0 ? "grayscale" : ""}`}
        />
      </div>

      {/* Controls Bar (hidden in full-screen overlay mode where GameShell renders it) */}
      {!hideBuiltInHud && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
          <span>
            <strong className="text-foreground">WASD / Arrows:</strong> Move
            {" · "}
            <strong className="text-foreground">Space:</strong> Dash (12 MN)
            {" · "}
            <strong className="text-foreground">J:</strong> Sword Slash (0 MN)
            {" · "}
            <strong className="text-foreground">K:</strong> Pathway Skill (16–20 MN)
          </span>
          <span>Press any key to start the Dark Fantasy soundtrack</span>
        </div>
      )}
    </section>
  );
}
