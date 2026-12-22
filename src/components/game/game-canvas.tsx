"use client";

import {
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
  BOSS_BGM_TRACK_ID,
  createSoundEngine,
  DEFAULT_BGM_VOLUME,
  type GameUiSoundKey,
  type SoundEffectKey,
  type SoundEngine,
} from "@/lib/game/audio/sound-engine";
import {
  buildQuestObjectKey,
  findNearestInteractable,
  type InteractableQuestSummary,
  isQuestObjectHidden,
  type NearbyInteractionTarget,
  resolveQuestArrowNpcCode,
  resolveUnlockedMapIds,
  shouldHideEastLateNightMonsters,
  shouldShowNpcQuestArrow,
} from "@/lib/game/engine/interaction-handler";
import {
  findActiveBoss,
  type MonsterTemplateInput,
} from "@/lib/game/engine/monster-ai";
import {
  computeMonsterLaunchOffsetPx,
  drawGiantSlimeMeteorFall,
  drawMonsterBurnIndicator,
  drawPlayerSkillForegroundEffects,
  drawPlayerSkillGroundAuras,
  drawSkillProjectile,
  drawSlimeSlamExplosionEffect,
  drawSpecialSkillVisualEffect,
} from "@/lib/game/engine/skill-renderer";
import {
  createWorldSimulation,
  type DefeatedMonsterEvent,
  type InitialSimulationPlayer,
  respawnMonstersForCurrentMap,
  setEastMonstersSuppressed,
  setUnlockedMapIds,
  type SimulationInput,
  stepWorldSimulation,
  type WorldSimulationState,
} from "@/lib/game/engine/world-simulation";
import type { ActiveBuffSnapshot } from "@/components/game/pathway-skill-bar";
import {
  DEFAULT_PATHWAY_CATALOG,
  type PathwayCatalogMap,
} from "@/lib/game/pathway-catalog";
import { fetchWorldMaps } from "@/lib/game/maps/ldtk-loader";
import type { ParsedGameMap, ParsedTile, ParsedWorldMaps } from "@/lib/game/maps/ldtk-types";
import { MAP_IDS } from "@/lib/game/seed-catalog";
import { formatMapDisplayName } from "@/lib/validations/save";

export const VIEWPORT_WIDTH = 640;
export const VIEWPORT_HEIGHT = 360;
export const CAMERA_ZOOM = 2;

const LOOPING_SKILL_SOUNDS: ReadonlySet<SoundEffectKey> = new Set<SoundEffectKey>([
  "skill-aquamus-3",
  "skill-flamus-3",
  "skill-bloomus-3",
]);

const PROMPT_TAP_RADIUS_WORLD_PX = 26;
const ENTITY_TAP_MARGIN_WORLD_PX = 16;

export interface VirtualInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  dashPressed: boolean;
  attackPressed: boolean;
  skillPressed: boolean;
  skill2Pressed: boolean;
  skill3Pressed: boolean;
}

export interface PendingActionState {
  dashPressed: boolean;
  attackPressed: boolean;
  skillPressed: boolean;
  skill2Pressed: boolean;
  skill3Pressed: boolean;
}

/** Creates an idle VirtualInputState with every directional and action flag cleared. */
export function createEmptyVirtualInput(): VirtualInputState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    dashPressed: false,
    attackPressed: false,
    skillPressed: false,
    skill2Pressed: false,
    skill3Pressed: false,
  };
}

/** Resets every directional and edge-triggered action flag on a VirtualInputState ref value. */
export function clearVirtualInputState(
  virtualInput: VirtualInputState | null | undefined,
): void {
  if (!virtualInput) return;
  virtualInput.up = false;
  virtualInput.down = false;
  virtualInput.left = false;
  virtualInput.right = false;
  virtualInput.dashPressed = false;
  virtualInput.attackPressed = false;
  virtualInput.skillPressed = false;
  virtualInput.skill2Pressed = false;
  virtualInput.skill3Pressed = false;
}

/** Clears edge-triggered keyboard action flags in place. */
export function clearPendingActions(pendingAction: PendingActionState): void {
  pendingAction.dashPressed = false;
  pendingAction.attackPressed = false;
  pendingAction.skillPressed = false;
  pendingAction.skill2Pressed = false;
  pendingAction.skill3Pressed = false;
}

/**
 * Merges keyboard state and touch VirtualInputState for one simulation frame,
 * then consumes and clears edge-triggered `*Pressed` flags on both inputs.
 */
export function consumeSimulationInput(
  keysHeld: ReadonlySet<string>,
  pendingAction: PendingActionState,
  virtualInput?: VirtualInputState | null,
): SimulationInput {
  const input: SimulationInput = {
    up: keysHeld.has("KeyW") || keysHeld.has("ArrowUp") || Boolean(virtualInput?.up),
    down:
      keysHeld.has("KeyS") || keysHeld.has("ArrowDown") || Boolean(virtualInput?.down),
    left:
      keysHeld.has("KeyA") || keysHeld.has("ArrowLeft") || Boolean(virtualInput?.left),
    right:
      keysHeld.has("KeyD") || keysHeld.has("ArrowRight") || Boolean(virtualInput?.right),
    dashPressed: pendingAction.dashPressed || Boolean(virtualInput?.dashPressed),
    attackPressed: pendingAction.attackPressed || Boolean(virtualInput?.attackPressed),
    skillPressed: pendingAction.skillPressed || Boolean(virtualInput?.skillPressed),
    skill2Pressed: pendingAction.skill2Pressed || Boolean(virtualInput?.skill2Pressed),
    skill3Pressed: pendingAction.skill3Pressed || Boolean(virtualInput?.skill3Pressed),
  };

  clearPendingActions(pendingAction);
  if (virtualInput) {
    virtualInput.dashPressed = false;
    virtualInput.attackPressed = false;
    virtualInput.skillPressed = false;
    virtualInput.skill2Pressed = false;
    virtualInput.skill3Pressed = false;
  }

  return input;
}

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
  skillCooldowns: [number, number, number];
  skillMaxCooldowns: [number, number, number];
  activeBuffs: ActiveBuffSnapshot;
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

function applySyncPatchToSimulation(
  sim: WorldSimulationState,
  patch: GameCanvasSyncPatch,
): boolean {
  if (patch.pathway !== undefined) sim.player.pathway = patch.pathway;
  if (patch.level !== undefined) sim.player.level = patch.level;
  if (patch.exp !== undefined) sim.player.exp = patch.exp;
  if (patch.hp !== undefined) sim.player.hp = patch.hp;
  if (patch.maxHp !== undefined) sim.player.maxHp = patch.maxHp;
  if (patch.mana !== undefined) sim.player.mana = patch.mana;
  if (patch.maxMana !== undefined) sim.player.maxMana = patch.maxMana;
  if (patch.baseAtk !== undefined) sim.player.baseAtk = patch.baseAtk;
  if (patch.baseDef !== undefined) sim.player.baseDef = patch.baseDef;
  if (patch.weaponAtkBonus !== undefined) {
    sim.player.weaponAtkBonus = patch.weaponAtkBonus;
  }
  if (patch.weaponDefBonus !== undefined) {
    sim.player.weaponDefBonus = patch.weaponDefBonus;
  }
  if (patch.armorDefBonus !== undefined) {
    sim.player.armorDefBonus = patch.armorDefBonus;
  }
  if (patch.weaponInfusedPathway !== undefined) {
    sim.player.weaponInfusedPathway = patch.weaponInfusedPathway;
  }
  if (patch.coin !== undefined) sim.player.coin = patch.coin;
  if (patch.isWorldPurified !== undefined) {
    sim.player.isWorldPurified = patch.isWorldPurified;
  }
  let mapChanged = false;
  if (patch.currentMap !== undefined && sim.world.mapsById[patch.currentMap]) {
    const nextMap = sim.world.mapsById[patch.currentMap];
    mapChanged = sim.currentMapId !== patch.currentMap;
    sim.currentMapId = patch.currentMap;
    if (mapChanged) {
      if (patch.posX === undefined) {
        sim.player.x = nextMap.playerSpawn.x;
      }
      if (patch.posY === undefined) {
        sim.player.y = nextMap.playerSpawn.y;
      }
      if (
        patch.currentMap === MAP_IDS.SHIVERING_CANDLE &&
        sim.player.hp > 0
      ) {
        if (patch.hp === undefined) {
          sim.player.hp = sim.player.maxHp;
        }
        if (patch.mana === undefined) {
          sim.player.mana = sim.player.maxMana;
        }
      }
      respawnMonstersForCurrentMap(sim);
    }
  }
  if (patch.posX !== undefined) sim.player.x = patch.posX;
  if (patch.posY !== undefined) sim.player.y = patch.posY;
  return mapChanged;
}

export interface GameCanvasProps {
  initialPlayer: InitialSimulationPlayer;
  monsterDefinitions?: readonly MonsterTemplateInput[];
  pathwayCatalog?: PathwayCatalogMap;
  quests?: readonly InteractableQuestSummary[];
  collectedObjectKeys?: readonly string[];
  hideBuiltInHud?: boolean;
  paused?: boolean;
  virtualInputRef?: RefObject<VirtualInputState | null>;
  isTouchMode?: boolean;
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
  onUiSoundReady?: (playUiSound: ((key: GameUiSoundKey) => void) | null) => void;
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

export const EAST_LATE_NIGHT_DARKNESS_ALPHA = 0;
export const WEST_LATE_NIGHT_DARKNESS_ALPHA = 0;
export const SOUTH_LATE_NIGHT_DARKNESS_ALPHA = 0;
export const SHIVERING_CANDLE_DARKNESS_ALPHA = 0;
export const ANCIENT_TEMPLE_DARKNESS_ALPHA = 0;

export function getMapDarknessConfig(
  _mapId: string,
): { kind: "none"; alpha: 0 } {
  void _mapId;
  return { kind: "none", alpha: 0 };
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
  if (map.id !== "south_late_night") return;

  let minWaterRow = -1;
  for (let r = 0; r < map.rows; r += 1) {
    const rowOffset = r * map.cols;
    for (let c = 0; c < map.cols; c += 1) {
      if (map.collisionGrid[rowOffset + c] === 2) {
        minWaterRow = r;
        break;
      }
    }
    if (minWaterRow !== -1) break;
  }
  if (minWaterRow === -1) return;

  const riverTopY = minWaterRow * map.gridSize;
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

/** Computes the world-space camera origin and visible world dimensions for the active map. */
export function computeCameraViewport(
  map: ParsedGameMap,
  player: { x: number; y: number; width: number; height: number },
): { camX: number; camY: number; worldViewW: number; worldViewH: number } {
  const worldViewW = VIEWPORT_WIDTH / CAMERA_ZOOM;
  const worldViewH = VIEWPORT_HEIGHT / CAMERA_ZOOM;

  const targetCamX = player.x + player.width / 2 - worldViewW / 2;
  const targetCamY = player.y + player.height / 2 - worldViewH / 2;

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

  return { camX, camY, worldViewW, worldViewH };
}

/** Converts client viewport coordinates on the canvas into world-space pixel coordinates. */
export function clientPointToWorldPoint(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  camX: number,
  camY: number,
): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const canvasX = ((clientX - rect.left) / rect.width) * VIEWPORT_WIDTH;
  const canvasY = ((clientY - rect.top) / rect.height) * VIEWPORT_HEIGHT;
  return {
    x: canvasX / CAMERA_ZOOM + Math.floor(camX),
    y: canvasY / CAMERA_ZOOM + Math.floor(camY),
  };
}

/**
 * Returns whether a world-space tap falls on the active nearby interactable entity
 * or its floating `[E]` / `TAP` prompt.
 */
export function isWorldPointNearInteractTarget(
  worldX: number,
  worldY: number,
  map: ParsedGameMap,
  target: NearbyInteractionTarget,
  pathway: PathwayType,
  quests: readonly InteractableQuestSummary[] = [],
  playerLevel = 1,
  playerCenterX?: number,
): boolean {
  const promptAnchor = resolveInteractPromptAnchor(
    map,
    target,
    pathway,
    quests,
    playerLevel,
    playerCenterX,
  );
  if (
    promptAnchor &&
    Math.hypot(worldX - promptAnchor.x, worldY - promptAnchor.y) <=
      PROMPT_TAP_RADIUS_WORLD_PX
  ) {
    return true;
  }

  if (target.kind === "npc") {
    const npc = map.npcs.find((entry) => entry.npcCode === target.npcCode);
    if (!npc) return false;
    return (
      worldX >= npc.x - 14 &&
      worldX <= npc.x + 30 &&
      worldY >= npc.y - 36 &&
      worldY <= npc.y + 24
    );
  }

  if (target.kind === "quest-object") {
    const obj = map.questObjects.find(
      (entry) =>
        buildQuestObjectKey(map.id, entry.objectCode, entry.x, entry.y) ===
        target.objectKey,
    );
    if (!obj) return false;
    return (
      worldX >= obj.x - ENTITY_TAP_MARGIN_WORLD_PX &&
      worldX <= obj.x + obj.width + ENTITY_TAP_MARGIN_WORLD_PX &&
      worldY >= obj.y - ENTITY_TAP_MARGIN_WORLD_PX &&
      worldY <= obj.y + obj.height + ENTITY_TAP_MARGIN_WORLD_PX
    );
  }

  const torch = map.eternalTorches.find(
    (entry) => entry.torchId === target.torchId,
  );
  if (!torch) return false;
  return (
    worldX >= torch.x - 14 &&
    worldX <= torch.x + 30 &&
    worldY >= torch.y - ENTITY_TAP_MARGIN_WORLD_PX &&
    worldY <= torch.y + 26
  );
}

export function drawInteractKeyPrompt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsedTime: number,
  isTouchMode = false,
): void {
  const bob = Math.sin(elapsedTime * 5) * 1.5;
  const cx = Math.floor(x);
  const cy = Math.floor(y + bob);
  const boxSize = 11;
  const top = Math.floor(cy - boxSize / 2);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (isTouchMode) {
    const badgeWidth = 18;
    const badgeLeft = Math.floor(cx - badgeWidth / 2);
    ctx.fillStyle = "#0b0c14";
    ctx.fillRect(badgeLeft - 1, top - 1, badgeWidth + 2, boxSize + 2);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(badgeLeft, top, badgeWidth, boxSize);
    ctx.fillStyle = "#1c120b";
    ctx.fillRect(badgeLeft + 1, top + 1, badgeWidth - 2, boxSize - 2);

    ctx.font = "bold 6px monospace";
    ctx.fillStyle = "#fde68a";
    ctx.fillText("TAP", cx, cy + 0.5);
    ctx.restore();
    return;
  }

  const left = Math.floor(cx - boxSize / 2);
  ctx.fillStyle = "#0b0c14";
  ctx.fillRect(left - 1, top - 1, boxSize + 2, boxSize + 2);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(left, top, boxSize, boxSize);
  ctx.fillStyle = "#1c120b";
  ctx.fillRect(left + 1, top + 1, boxSize - 2, boxSize - 2);

  ctx.font = "bold 7px monospace";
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
  isTouchMode = false,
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

  const { camX, camY, worldViewW, worldViewH } = computeCameraViewport(
    map,
    sim.player,
  );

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
  for (const torch of map.eternalTorches) {
    const isRed = torch.defaultColor === "red" || sim.player.isWorldPurified;
    const torchSprite: SpriteKey = isRed ? "object-torch-red" : "object-torch-purple";
    sprites.drawSprite(ctx, torchSprite, torch.x, torch.y, 16, 16);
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

    // Growing shadow of the giant slime falling from above
    ctx.fillStyle = `rgba(5, 46, 22, ${0.18 + progress * 0.42})`;
    ctx.beginPath();
    ctx.ellipse(
      telegraph.x,
      telegraph.y + 4,
      Math.max(8, telegraph.radius * (0.24 + progress * 0.56)),
      Math.max(4, telegraph.radius * (0.11 + progress * 0.24)),
      0,
      0,
      Math.PI * 2,
    );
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

    const liftPx = computeMonsterLaunchOffsetPx(monster);
    if (liftPx > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(
        monster.x + monster.width / 2,
        monster.y + monster.height - 1,
        monster.width * 0.48,
        3.5,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }

    if (liftPx > 0) {
      ctx.save();
      ctx.translate(0, -liftPx);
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

    if (liftPx > 0) {
      ctx.restore();
    }

    drawMonsterBurnIndicator(ctx, monster, sim.elapsedTime, liftPx);
  }

  // 6.9 Ground-level active Pathway skill auras (Whirlpool, Regen, Water Glide, Flame ring, Thorn ring)
  if (!isDead) {
    drawPlayerSkillGroundAuras(ctx, sim.player, sim.elapsedTime);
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

  // 7.5 Foreground Pathway skill effects (Flame Cloak wrapping flames & Cast progress bar)
  if (!isDead) {
    drawPlayerSkillForegroundEffects(ctx, sim.player, sim.elapsedTime);
  }

  // 8. Player Projectiles (Energy Slash, Big Fireball, Radial Thorns) & Enemy Phantomite Beams
  for (const proj of sim.projectiles) {
    drawSkillProjectile(ctx, proj, sim.elapsedTime);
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

  // 9. Visual Effects & Falling Giant Slime Telegraphs
  for (const effect of sim.effects) {
    if (drawSpecialSkillVisualEffect(ctx, effect)) {
      continue;
    }
    if (effect.kind === "slime-slam-explosion") {
      drawSlimeSlamExplosionEffect(ctx, effect, animatedSprites.drawBossExplosion);
      continue;
    }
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

  for (const telegraph of sim.telegraphs) {
    if (telegraph.kind !== "slam-warning") continue;
    const progress = 1 - Math.max(0, Math.min(1, telegraph.remaining / telegraph.duration));
    drawGiantSlimeMeteorFall(
      ctx,
      telegraph.x,
      telegraph.y,
      telegraph.radius,
      progress,
      sim.elapsedTime,
      animatedSprites.drawFallingGiantSlime,
    );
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

  // 10. Glowing Sacred Aquamus River aura in South Late-Night Woods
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
      drawInteractKeyPrompt(
        ctx,
        promptAnchor.x,
        promptAnchor.y,
        sim.elapsedTime,
        isTouchMode,
      );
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
 * Resolves the BGM track ID that should be playing: `"boss_battle"` whenever
 * the Boss HP banner is visible for any living Boss, otherwise the current map BGM.
 */
export function resolveDesiredBgmTrackId(
  sim: Pick<WorldSimulationState, "currentMapId" | "monsters" | "player"> | null,
  fallbackMapId: string,
): string {
  if (!sim) return fallbackMapId;
  if (
    sim.player.hp > 0 &&
    findActiveBoss(sim.monsters, sim.player.x, sim.player.y) !== null
  ) {
    return BOSS_BGM_TRACK_ID;
  }
  return sim.currentMapId;
}

/**
 * Interactive 2D HTML5 Canvas engine rendering the LDtk pixel world,
 * keyboard controls (WASD, Space, J, K, U, I, E), jsfxr sound effects, dark fog atmosphere,
 * Elder guiding arrow, and grayscale death state.
 */
export function GameCanvas({
  initialPlayer,
  monsterDefinitions,
  pathwayCatalog = DEFAULT_PATHWAY_CATALOG,
  quests = [],
  collectedObjectKeys = [],
  hideBuiltInHud = false,
  paused = false,
  virtualInputRef,
  isTouchMode = false,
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
  onUiSoundReady,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simulationRef = useRef<WorldSimulationState | null>(null);
  const spriteLoaderRef = useRef<SpriteLoader | null>(null);
  const soundEngineRef = useRef<SoundEngine | null>(null);
  const lastDesiredBgmTrackRef = useRef<string | null>(null);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const pendingActionRef = useRef<PendingActionState>({
    dashPressed: false,
    attackPressed: false,
    skillPressed: false,
    skill2Pressed: false,
    skill3Pressed: false,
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
  const onUiSoundReadyRef = useRef(onUiSoundReady);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onExpEarnedRef = useRef(onExpEarned);
  const onMonstersDefeatedRef = useRef(onMonstersDefeated);
  const monsterDefinitionsRef = useRef(monsterDefinitions);
  const pathwayCatalogRef = useRef(pathwayCatalog);
  const initialMutedRef = useRef(Boolean(externalMuted));
  const initialBgmVolumeRef = useRef(externalBgmVolume ?? DEFAULT_BGM_VOLUME);
  const initialMapRef = useRef(initialPlayer.currentMap);
  const pendingSyncPatchesRef = useRef<GameCanvasSyncPatch[]>([]);
  const lastAppliedSyncPatchVersionRef = useRef<number | null>(null);
  const hideBuiltInHudRef = useRef(hideBuiltInHud);
  const externalVirtualInputRef = useRef(virtualInputRef);
  const isTouchModeRef = useRef(isTouchMode);
  useEffect(() => {
    hideBuiltInHudRef.current = hideBuiltInHud;
  }, [hideBuiltInHud]);

  useEffect(() => {
    externalVirtualInputRef.current = virtualInputRef;
  }, [virtualInputRef]);

  useEffect(() => {
    isTouchModeRef.current = isTouchMode;
  }, [isTouchMode]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      keysHeldRef.current.clear();
      clearPendingActions(pendingActionRef.current);
      clearVirtualInputState(virtualInputRef?.current);
    }
  }, [paused, virtualInputRef]);

  const triggerTargetInteraction = useCallback((target: NearbyInteractionTarget) => {
    soundEngineRef.current?.unlock();
    soundEngineRef.current?.playSfx("ui-interact");
    onInteractTargetRef.current?.(target);
    if (target.kind === "npc") {
      onInteractNpcRef.current?.({
        npcCode: target.npcCode,
        displayName: target.displayName,
      });
    }
  }, []);

  const triggerTargetInteractionRef = useRef(triggerTargetInteraction);
  useEffect(() => {
    triggerTargetInteractionRef.current = triggerTargetInteraction;
  }, [triggerTargetInteraction]);

  const suppressEastMonsters = shouldHideEastLateNightMonsters(quests);
  useLayoutEffect(() => {
    questsRef.current = quests;
    if (simulationRef.current) {
      setEastMonstersSuppressed(simulationRef.current, suppressEastMonsters);
      setUnlockedMapIds(simulationRef.current, resolveUnlockedMapIds(quests));
    }
  }, [quests, suppressEastMonsters]);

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
    onUiSoundReadyRef.current = onUiSoundReady;
  }, [onUiSoundReady]);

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
    pathwayCatalogRef.current = pathwayCatalog;
    if (simulationRef.current) {
      simulationRef.current.pathwayCatalog = pathwayCatalog;
    }
  }, [pathwayCatalog]);

  useEffect(() => {
    if (externalMuted === undefined) return;
    const engine = soundEngineRef.current;
    if (engine) {
      engine.setMuted(externalMuted);
      if (!externalMuted) {
        const nextTrack = resolveDesiredBgmTrackId(
          simulationRef.current,
          initialMapRef.current,
        );
        lastDesiredBgmTrackRef.current = nextTrack;
        engine.startBgm(nextTrack);
      }
    }
  }, [externalMuted]);

  useEffect(() => {
    if (externalBgmVolume === undefined) return;
    soundEngineRef.current?.setBgmVolume(externalBgmVolume);
  }, [externalBgmVolume]);

  useEffect(() => {
    if (!syncPatch) return;
    if (lastAppliedSyncPatchVersionRef.current === syncPatch.version) return;
    const sim = simulationRef.current;
    if (!sim) {
      const queued = pendingSyncPatchesRef.current;
      if (queued.at(-1)?.version !== syncPatch.version) {
        queued.push(syncPatch);
      }
      return;
    }

    lastAppliedSyncPatchVersionRef.current = syncPatch.version;
    const mapChanged = applySyncPatchToSimulation(sim, syncPatch);
    if (mapChanged) {
      const nextTrack = resolveDesiredBgmTrackId(sim, sim.currentMapId);
      lastDesiredBgmTrackRef.current = nextTrack;
      soundEngineRef.current?.startBgm(nextTrack);
    }
  }, [syncPatch]);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMuted, setIsMuted] = useState(Boolean(externalMuted));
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
    skillCooldowns: [0, 0, 0],
    skillMaxCooldowns: [0, 0, 0],
    activeBuffs: {
      whirlpool: 0,
      regen: 0,
      flameCloak: 0,
      waterGlide: 0,
      thornBarrage: 0,
    },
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

    const roundTenths = (v: number) => Math.max(0, Math.round(v * 10) / 10);
    const skillCooldowns: [number, number, number] = [
      roundTenths(sim.player.skillCooldowns[0]),
      roundTenths(sim.player.skillCooldowns[1]),
      roundTenths(sim.player.skillCooldowns[2]),
    ];
    const skillMaxCooldowns: [number, number, number] = [
      sim.player.skillMaxCooldowns[0],
      sim.player.skillMaxCooldowns[1],
      sim.player.skillMaxCooldowns[2],
    ];
    const activeBuffs: ActiveBuffSnapshot = {
      whirlpool: roundTenths(sim.player.activeBuffs.whirlpool?.remaining ?? 0),
      regen: roundTenths(sim.player.activeBuffs.regen?.remaining ?? 0),
      flameCloak: roundTenths(sim.player.activeBuffs.flameCloak?.remaining ?? 0),
      waterGlide: roundTenths(sim.player.activeBuffs.waterGlide?.remaining ?? 0),
      thornBarrage: roundTenths(sim.player.activeBuffs.thornBarrage?.remaining ?? 0),
    };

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
      skillCooldowns,
      skillMaxCooldowns,
      activeBuffs,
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
        prev.activeBoss?.maxHp === next.activeBoss?.maxHp &&
        prev.skillCooldowns[0] === next.skillCooldowns[0] &&
        prev.skillCooldowns[1] === next.skillCooldowns[1] &&
        prev.skillCooldowns[2] === next.skillCooldowns[2] &&
        prev.activeBuffs.whirlpool === next.activeBuffs.whirlpool &&
        prev.activeBuffs.regen === next.activeBuffs.regen &&
        prev.activeBuffs.flameCloak === next.activeBuffs.flameCloak &&
        prev.activeBuffs.waterGlide === next.activeBuffs.waterGlide &&
        prev.activeBuffs.thornBarrage === next.activeBuffs.thornBarrage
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
    onUiSoundReadyRef.current?.((key) => {
      if (soundEngine.isMuted()) return;
      soundEngine.unlock();
      soundEngine.preloadSfx();
      soundEngine.playSfx(key);
    });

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
        soundEngine.unlock();
        soundEngine.preloadSfx();
        const nextTrack = resolveDesiredBgmTrackId(
          simulationRef.current,
          initialMapRef.current,
        );
        lastDesiredBgmTrackRef.current = nextTrack;
        soundEngine.startBgm(nextTrack);
      }

      keysHeldRef.current.add(code);

      if (!event.repeat) {
        if (code === "Space") pendingActionRef.current.dashPressed = true;
        if (code === "KeyJ") pendingActionRef.current.attackPressed = true;
        if (code === "KeyK") pendingActionRef.current.skillPressed = true;
        if (code === "KeyU") pendingActionRef.current.skill2Pressed = true;
        if (code === "KeyI") pendingActionRef.current.skill3Pressed = true;
        if (code === "KeyE" && nearbyTargetRef.current) {
          triggerTargetInteractionRef.current(nearbyTargetRef.current);
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      keysHeldRef.current.delete(event.code);
    };

    const handleUserGestureUnlock = () => {
      soundEngine.unlock();
      if (!soundEngine.isMuted()) {
        soundEngine.preloadSfx();
        const nextTrack = resolveDesiredBgmTrackId(
          simulationRef.current,
          initialMapRef.current,
        );
        lastDesiredBgmTrackRef.current = nextTrack;
        soundEngine.startBgm(nextTrack);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("pointerdown", handleUserGestureUnlock, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchend", handleUserGestureUnlock, {
      capture: true,
      passive: true,
    });
    window.addEventListener("click", handleUserGestureUnlock, {
      capture: true,
      passive: true,
    });

    async function bootEngine() {
      soundEngine.preloadSfx();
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
          pathwayCatalogRef.current,
          {
            suppressEastMonsters: shouldHideEastLateNightMonsters(
              questsRef.current,
            ),
            unlockedMapIds: resolveUnlockedMapIds(questsRef.current),
          },
        );

        simulationRef.current = sim;
        const queuedPatches = pendingSyncPatchesRef.current.splice(0);
        for (const patch of queuedPatches) {
          applySyncPatchToSimulation(sim, patch);
          lastAppliedSyncPatchVersionRef.current = patch.version;
        }
        const initialTrack = resolveDesiredBgmTrackId(sim, sim.currentMapId);
        lastDesiredBgmTrackRef.current = initialTrack;
        soundEngine.startBgm(initialTrack);
        syncHudFromSim(sim);
        setIsLoading(false);

        const activeLoopingSkills = new Set<SoundEffectKey>();
        const syncLoopingSkillSound = (key: SoundEffectKey, shouldPlay: boolean) => {
          const isActive = activeLoopingSkills.has(key);
          if (shouldPlay && !isActive) {
            soundEngine.startLoopingSfx(key);
            activeLoopingSkills.add(key);
          } else if (!shouldPlay && isActive) {
            soundEngine.stopLoopingSfx(key);
            activeLoopingSkills.delete(key);
          }
        };

        const loop = (now: number) => {
          if (cancelled) return;
          const dt = (now - lastTimestamp) / 1000;
          lastTimestamp = now;
          let mapChangedInStep = false;

          if (!pausedRef.current) {
            const input = consumeSimulationInput(
              keysHeldRef.current,
              pendingActionRef.current,
              externalVirtualInputRef.current?.current,
            );

            const stepResult = stepWorldSimulation(sim, input, dt);
            if (stepResult.mapChangedTo) {
              mapChangedInStep = true;
            }
            for (const sound of stepResult.sounds) {
              if (LOOPING_SKILL_SOUNDS.has(sound)) continue;
              soundEngine.playSfx(sound);
            }
            if (stepResult.expEarned > 0) {
              onExpEarnedRef.current?.(stepResult.expEarned);
            }
            if (stepResult.defeatedMonsters.length > 0) {
              onMonstersDefeatedRef.current?.(stepResult.defeatedMonsters);
            }
          } else {
            keysHeldRef.current.clear();
            clearPendingActions(pendingActionRef.current);
            clearVirtualInputState(externalVirtualInputRef.current?.current);
          }

          const desiredBgmTrack = resolveDesiredBgmTrackId(
            sim,
            initialMapRef.current,
          );
          if (
            mapChangedInStep ||
            desiredBgmTrack !== lastDesiredBgmTrackRef.current
          ) {
            lastDesiredBgmTrackRef.current = desiredBgmTrack;
            soundEngine.startBgm(desiredBgmTrack);
          }

          const canPlayBuffLoops = !pausedRef.current && sim.player.hp > 0;
          syncLoopingSkillSound(
            "skill-aquamus-3",
            canPlayBuffLoops &&
              Boolean(
                sim.player.activeBuffs.waterGlide &&
                  sim.player.activeBuffs.waterGlide.remaining > 0,
              ),
          );
          syncLoopingSkillSound(
            "skill-flamus-3",
            canPlayBuffLoops &&
              Boolean(
                sim.player.activeBuffs.flameCloak &&
                  sim.player.activeBuffs.flameCloak.remaining > 0,
              ),
          );
          syncLoopingSkillSound(
            "skill-bloomus-3",
            canPlayBuffLoops &&
              Boolean(
                sim.player.activeBuffs.thornBarrage &&
                  sim.player.activeBuffs.thornBarrage.remaining > 0,
              ),
          );

          const currentMap = sim.world.mapsById[sim.currentMapId];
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
              isTouchModeRef.current,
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
      window.removeEventListener("pointerdown", handleUserGestureUnlock, {
        capture: true,
      });
      window.removeEventListener("touchend", handleUserGestureUnlock, {
        capture: true,
      });
      window.removeEventListener("click", handleUserGestureUnlock, {
        capture: true,
      });
      onUiSoundReadyRef.current?.(null);
      soundEngine.dispose({ keepSharedContext: true });
    };
  }, [initialPlayer, syncHudFromSim]);

  const handleToggleMute = () => {
    const engine = soundEngineRef.current;
    if (!engine) return;
    const nextMuted = engine.toggleMute();
    if (!nextMuted) {
      const nextTrack = resolveDesiredBgmTrackId(
        simulationRef.current,
        initialMapRef.current,
      );
      lastDesiredBgmTrackRef.current = nextTrack;
      engine.startBgm(nextTrack);
    }
    setIsMuted(nextMuted);
  };

  const handleCanvasClick = (event: ReactMouseEvent<HTMLCanvasElement>) => {
    soundEngineRef.current?.unlock();
    if (pausedRef.current) return;
    const target = nearbyTargetRef.current;
    const sim = simulationRef.current;
    const canvas = canvasRef.current;
    if (!target || !sim || !canvas || sim.player.hp <= 0) return;

    const map = sim.world.mapsById[sim.currentMapId];
    if (!map) return;

    const { camX, camY } = computeCameraViewport(map, sim.player);
    const worldPoint = clientPointToWorldPoint(
      event.clientX,
      event.clientY,
      canvas.getBoundingClientRect(),
      camX,
      camY,
    );
    if (!worldPoint) return;

    if (
      isWorldPointNearInteractTarget(
        worldPoint.x,
        worldPoint.y,
        map,
        target,
        sim.player.pathway,
        questsRef.current,
        sim.player.level,
        sim.player.x + sim.player.width / 2,
      )
    ) {
      triggerTargetInteraction(target);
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
          onClick={handleCanvasClick}
          className={`pixel-art touch-game-control block focus:outline-none ${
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
            <strong className="text-foreground">K / U / I:</strong> Pathway Skills 1–3
          </span>
          <span>Press any key to start the Dark Fantasy soundtrack</span>
        </div>
      )}
    </section>
  );
}
