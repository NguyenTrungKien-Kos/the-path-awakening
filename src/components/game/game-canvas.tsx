"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import {
  type AnimatedSpriteRenderer,
  createAnimatedSpriteRenderer,
} from "@/lib/game/assets/animated-sprites";
import type { SpriteKey } from "@/lib/game/assets/manifest";
import { createSpriteLoader, type SpriteLoader } from "@/lib/game/assets/sprite-loader";
import { createSoundEngine, type SoundEngine } from "@/lib/game/audio/sound-engine";
import {
  buildQuestObjectKey,
  findNearestInteractable,
  type InteractableQuestSummary,
  type NearbyInteractionTarget,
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
  spawnCoinDrop,
  stepWorldSimulation,
  type WorldSimulationState,
} from "@/lib/game/engine/world-simulation";
import { fetchWorldMaps } from "@/lib/game/maps/ldtk-loader";
import type { ParsedGameMap } from "@/lib/game/maps/ldtk-types";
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
  syncPatch?: GameCanvasSyncPatch;
  onHudUpdate?: (snapshot: GameHudSnapshot) => void;
  onExpEarned?: (expAmount: number) => void;
  onMonstersDefeated?: (events: DefeatedMonsterEvent[]) => void;
  onNearbyNpcChange?: (npc: NearbyNpcInfo | null) => void;
  onInteractNpc?: (npc: NearbyNpcInfo) => void;
  onNearbyTargetChange?: (target: NearbyInteractionTarget | null) => void;
  onInteractTarget?: (target: NearbyInteractionTarget) => void;
}

function getFogAlphaForMap(mapId: string): number {
  if (mapId === "shivering_candle") return 0.32;
  if (mapId === "ancient_temple") return 0.72;
  return 0.62;
}

function drawRedArrowAboveElder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsedTime: number,
): void {
  const bob = Math.sin(elapsedTime * 5) * 3;
  const cx = Math.floor(x);
  const tipY = Math.floor(y + bob);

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

function renderWorldFrame(
  ctx: CanvasRenderingContext2D,
  sim: WorldSimulationState,
  sprites: SpriteLoader,
  animatedSprites: AnimatedSpriteRenderer,
  collectedObjectKeys: ReadonlySet<string>,
  showCanvasBossBar = true,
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

  // 1. Tiles
  for (const tile of map.tiles) {
    sprites.drawSprite(ctx, tile.spriteKey, tile.x, tile.y, map.gridSize, map.gridSize);
  }

  // 2. Portals shimmer
  for (const portal of map.portals) {
    sprites.drawSprite(ctx, "object-portal", portal.x, portal.y, 16, 16);
  }

  // 3. Eternal Torches
  for (const torch of map.eternalTorches) {
    const isRed = torch.defaultColor === "red" || sim.player.isWorldPurified;
    const torchSprite: SpriteKey = isRed ? "object-torch-red" : "object-torch-purple";
    sprites.drawSprite(ctx, torchSprite, torch.x, torch.y, 16, 16);
  }

  // 4. Quest Objects (hide harvested nodes in the current map visit)
  for (const obj of map.questObjects) {
    const objKey = buildQuestObjectKey(map.id, obj.objectCode, obj.x, obj.y);
    if (collectedObjectKeys.has(objKey)) continue;
    sprites.drawSprite(ctx, obj.spriteKey, obj.x, obj.y, obj.width, obj.height);
  }

  // 5. Dropped Coins
  for (const coin of sim.coins) {
    const bob = Math.sin(sim.elapsedTime * 5 + coin.id) * 1.5;
    sprites.drawSprite(ctx, "object-coin", coin.x, coin.y + bob, 16, 16);
  }

  // 6. NPCs (+ red guiding arrow over Già Làng before choosing Pathway)
  for (const npc of map.npcs) {
    sprites.drawSprite(ctx, npc.spriteKey, npc.x - 4, npc.y - 8, 24, 24);
    ctx.font = "6px monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(11, 12, 20, 0.78)";
    const textWidth = ctx.measureText(npc.displayName).width + 6;
    ctx.fillRect(npc.x + 8 - textWidth / 2, npc.y - 16, textWidth, 8);
    ctx.fillStyle = "#f3efe6";
    ctx.fillText(npc.displayName, npc.x + 8, npc.y - 10);

    if (npc.npcCode === "elder" && sim.player.pathway === "NONE") {
      drawRedArrowAboveElder(ctx, npc.x + 8, npc.y - 19, sim.elapsedTime);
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

  // 10. Late-Night Forest Atmospheric Darkness & Vignette
  const fogAlpha = getFogAlphaForMap(sim.currentMapId);
  const playerScreenCenterX = sim.player.x + sim.player.width / 2;
  const playerScreenCenterY = sim.player.y + sim.player.height / 2;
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

  useEffect(() => {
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
    }
  }, [externalMuted]);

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
      }
    }
    if (syncPatch.posX !== undefined) sim.player.x = syncPatch.posX;
    if (syncPatch.posY !== undefined) sim.player.y = syncPatch.posY;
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
    const soundEngine = createSoundEngine(initialMutedRef.current);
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

      if (!soundEngine.isBgmPlaying() && !soundEngine.isMuted()) {
        soundEngine.startBgm();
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

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    async function bootEngine() {
      try {
        const [world] = await Promise.all([
          fetchWorldMaps(),
          spriteLoader.preloadAll(),
          animatedSprites.preloadAll(),
        ]);

        if (cancelled) return;

        const sim = createWorldSimulation(
          world,
          initialPlayer,
          monsterDefinitionsRef.current,
        );
        // Spawn a couple of starter coins in Shivering Candle so Coin pickup is immediately testable
        if (sim.currentMapId === "shivering_candle") {
          spawnCoinDrop(sim, 16 * 16, 15 * 16, 5);
          spawnCoinDrop(sim, 18 * 16, 15 * 16, 5);
        }

        simulationRef.current = sim;
        syncHudFromSim(sim);
        setIsLoading(false);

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
              collectedObjectKeysRef.current,
              !hideBuiltInHudRef.current,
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
      soundEngine.dispose();
    };
  }, [initialPlayer, syncHudFromSim]);

  const handleToggleMute = () => {
    const engine = soundEngineRef.current;
    if (!engine) return;
    const nextMuted = engine.toggleMute();
    setIsMuted(nextMuted);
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
