import type { SpriteKey } from "@/lib/game/assets/manifest";
import type { SpriteLoader } from "@/lib/game/assets/sprite-loader";
import type { MonsterInstance } from "@/lib/game/engine/monster-ai";
import {
  PLAYER_SWING_DURATION_SECONDS,
  type PlayerSimulationState,
} from "@/lib/game/engine/world-simulation";

export type MonsterAnimState = "idle" | "walk" | "windup" | "attack" | "hurt" | "death";
export type PlayerAnimState = "idle" | "walk" | "attack1" | "attack2" | "guard";

export interface SpriteSheetClip {
  path: string;
  frameCount: number;
  frameWidth: number;
  frameHeight: number;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
  fps: number;
}

export interface AnimatedMonsterSheetSet {
  destWidth: number;
  destHeight: number;
  footAnchorRatio: number;
  clips: {
    readonly idle: SpriteSheetClip;
    readonly walk: SpriteSheetClip;
    readonly windup?: SpriteSheetClip;
    readonly attack: SpriteSheetClip;
    readonly hurt?: SpriteSheetClip;
    readonly death?: SpriteSheetClip;
  };
}

interface TinySwordsSheetOptions {
  baseDir: string;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
  destSize: number;
  footAnchorRatio: number;
  idleFrames: number;
  walkFrames: number;
  attackFrames: number;
  attackFps: number;
}

function createTinySwordsSheetSet(
  opts: TinySwordsSheetOptions,
): AnimatedMonsterSheetSet {
  const shared = {
    frameWidth: 192,
    frameHeight: 192,
    cropX: opts.cropX,
    cropY: opts.cropY,
    cropWidth: opts.cropWidth,
    cropHeight: opts.cropHeight,
  };

  return {
    destWidth: opts.destSize,
    destHeight: opts.destSize,
    footAnchorRatio: opts.footAnchorRatio,
    clips: {
      idle: { ...shared, path: `${opts.baseDir}/idle.png`, frameCount: opts.idleFrames, fps: 8 },
      walk: { ...shared, path: `${opts.baseDir}/walk.png`, frameCount: opts.walkFrames, fps: 10 },
      attack: {
        ...shared,
        path: `${opts.baseDir}/attack.png`,
        frameCount: opts.attackFrames,
        fps: opts.attackFps,
      },
    },
  };
}

function createOrcSheetSet(baseDir: string): AnimatedMonsterSheetSet {
  const shared = {
    frameWidth: 100,
    frameHeight: 100,
    cropX: 34,
    cropY: 30,
    cropWidth: 40,
    cropHeight: 40,
  };

  return {
    destWidth: 36,
    destHeight: 36,
    footAnchorRatio: 29 / 40,
    clips: {
      idle: { ...shared, path: `${baseDir}/idle.png`, frameCount: 6, fps: 8 },
      walk: { ...shared, path: `${baseDir}/walk.png`, frameCount: 8, fps: 11 },
      attack: { ...shared, path: `${baseDir}/attack.png`, frameCount: 6, fps: 14 },
      hurt: { ...shared, path: `${baseDir}/hurt.png`, frameCount: 4, fps: 24 },
      death: { ...shared, path: `${baseDir}/death.png`, frameCount: 4, fps: 8 },
    },
  };
}

function createSlimeSheetSet(baseDir: string): AnimatedMonsterSheetSet {
  const shared = {
    frameWidth: 96,
    frameHeight: 96,
    cropX: 23,
    cropY: 20,
    cropWidth: 50,
    cropHeight: 50,
  };

  return {
    destWidth: 44,
    destHeight: 44,
    footAnchorRatio: 39 / 50,
    clips: {
      idle: { ...shared, path: `${baseDir}/idle.png`, frameCount: 6, fps: 8 },
      walk: { ...shared, path: `${baseDir}/walk.png`, frameCount: 8, fps: 10 },
      attack: { ...shared, path: `${baseDir}/attack.png`, frameCount: 8, fps: 16 },
      hurt: { ...shared, path: `${baseDir}/hurt.png`, frameCount: 4, fps: 24 },
      death: { ...shared, path: `${baseDir}/death.png`, frameCount: 10, fps: 12 },
    },
  };
}

export const ANIMATED_MONSTER_SHEETS: Readonly<
  Partial<Record<SpriteKey, AnimatedMonsterSheetSet>>
> = {
  "monster-spider": createTinySwordsSheetSet({
    baseDir: "/assets/sprites/spider",
    cropX: 36,
    cropY: 20,
    cropWidth: 144,
    cropHeight: 144,
    destSize: 42,
    footAnchorRatio: 117 / 144,
    idleFrames: 8,
    walkFrames: 5,
    attackFrames: 8,
    attackFps: 14,
  }),
  "monster-snake": createTinySwordsSheetSet({
    baseDir: "/assets/sprites/snake",
    cropX: 28,
    cropY: 20,
    cropWidth: 150,
    cropHeight: 150,
    destSize: 44,
    footAnchorRatio: 103 / 150,
    idleFrames: 8,
    walkFrames: 8,
    attackFrames: 6,
    attackFps: 12,
  }),
  "monster-green-slime": createSlimeSheetSet("/assets/sprites/slime"),
  "monster-corrupted-goblin": createOrcSheetSet("/assets/sprites/orc"),
  "monster-goblin-stalker": createOrcSheetSet("/assets/sprites/orc-stalker"),
  "boss-warlordz": {
    destWidth: 68,
    destHeight: 68,
    footAnchorRatio: 241 / 300,
    clips: {
      idle: {
        path: "/assets/sprites/troll/idle.png",
        frameCount: 12,
        frameWidth: 384,
        frameHeight: 384,
        cropX: 36,
        cropY: 56,
        cropWidth: 300,
        cropHeight: 300,
        fps: 8,
      },
      walk: {
        path: "/assets/sprites/troll/walk.png",
        frameCount: 10,
        frameWidth: 384,
        frameHeight: 384,
        cropX: 36,
        cropY: 56,
        cropWidth: 300,
        cropHeight: 300,
        fps: 10,
      },
      windup: {
        path: "/assets/sprites/troll/windup.png",
        frameCount: 5,
        frameWidth: 384,
        frameHeight: 384,
        cropX: 36,
        cropY: 56,
        cropWidth: 300,
        cropHeight: 300,
        fps: 10,
      },
      attack: {
        path: "/assets/sprites/troll/attack.png",
        frameCount: 6,
        frameWidth: 384,
        frameHeight: 384,
        cropX: 36,
        cropY: 56,
        cropWidth: 300,
        cropHeight: 300,
        fps: 16,
      },
      death: {
        path: "/assets/sprites/troll/death.png",
        frameCount: 10,
        frameWidth: 384,
        frameHeight: 384,
        cropX: 36,
        cropY: 56,
        cropWidth: 300,
        cropHeight: 300,
        fps: 12,
      },
    },
  },
};

export const BOSS_EXPLOSION_CLIP: SpriteSheetClip = {
  path: "/assets/sprites/fx/boss-explosion.png",
  frameCount: 10,
  frameWidth: 192,
  frameHeight: 192,
  cropX: 24,
  cropY: 16,
  cropWidth: 148,
  cropHeight: 148,
  fps: 16,
};

export const PLAYER_SHEET_SET: {
  destWidth: number;
  destHeight: number;
  footAnchorRatio: number;
  clips: Readonly<Record<PlayerAnimState, SpriteSheetClip>>;
} = {
  destWidth: 42,
  destHeight: 42,
  footAnchorRatio: 105 / 136,
  clips: {
    idle: {
      path: "/assets/sprites/player/idle.png",
      frameCount: 8,
      frameWidth: 192,
      frameHeight: 192,
      cropX: 32,
      cropY: 32,
      cropWidth: 136,
      cropHeight: 136,
      fps: 8,
    },
    walk: {
      path: "/assets/sprites/player/walk.png",
      frameCount: 6,
      frameWidth: 192,
      frameHeight: 192,
      cropX: 32,
      cropY: 32,
      cropWidth: 136,
      cropHeight: 136,
      fps: 12,
    },
    attack1: {
      path: "/assets/sprites/player/attack1.png",
      frameCount: 4,
      frameWidth: 192,
      frameHeight: 192,
      cropX: 32,
      cropY: 32,
      cropWidth: 136,
      cropHeight: 136,
      fps: 18,
    },
    attack2: {
      path: "/assets/sprites/player/attack2.png",
      frameCount: 4,
      frameWidth: 192,
      frameHeight: 192,
      cropX: 32,
      cropY: 32,
      cropWidth: 136,
      cropHeight: 136,
      fps: 18,
    },
    guard: {
      path: "/assets/sprites/player/guard.png",
      frameCount: 6,
      frameWidth: 192,
      frameHeight: 192,
      cropX: 32,
      cropY: 32,
      cropWidth: 136,
      cropHeight: 136,
      fps: 10,
    },
  },
};

export const MONSTER_ATTACK_ANIM_SECONDS = 0.42;
export const MONSTER_HURT_ANIM_SECONDS = 0.14;
export const NPC_IDLE_FPS = 4.5;
export const NPC_UPPER_BODY_SPLIT_RATIO = 25 / 32;

/**
 * Computes a deterministic phase offset (in seconds) from an NPC code so
 * multiple village NPCs breathe asynchronously rather than in lockstep.
 */
export function resolveNpcIdlePhaseOffset(npcCode: string): number {
  let hash = 0;
  for (let i = 0; i < npcCode.length; i += 1) {
    hash = (hash * 31 + npcCode.charCodeAt(i)) % 997;
  }
  return (hash % 16) * 0.13;
}

/**
 * Resolves the crisp 1px vertical breathing offset for a static NPC sprite
 * on a 4-beat idle cycle (`[0, 0, 1, 1]` at `NPC_IDLE_FPS`).
 */
export function resolveNpcIdleDipPx(
  elapsedTime: number,
  phaseOffset = 0,
): 0 | 1 {
  const step = Math.floor(Math.max(0, elapsedTime + phaseOffset) * NPC_IDLE_FPS) % 4;
  return step >= 2 ? 1 : 0;
}

/**
 * Draws an NPC with a subtle grounded shadow and crisp pixel-art idle breathing:
 * the lower legs/boots remain planted while the upper body dips 1px on exhale.
 */
export function drawIdleNpcSprite(
  ctx: CanvasRenderingContext2D,
  sprites: Pick<SpriteLoader, "getDrawable" | "drawSprite">,
  spriteKey: SpriteKey,
  npcCode: string,
  tileX: number,
  tileY: number,
  elapsedTime: number,
): void {
  const destW = 32;
  const destH = 32;
  const drawX = Math.floor(tileX - 8);
  const drawY = Math.floor(tileY - 15);
  const phaseOffset = resolveNpcIdlePhaseOffset(npcCode);
  const dipPx = resolveNpcIdleDipPx(elapsedTime, phaseOffset);

  // Subtle grounded shadow under the NPC's feet that widens slightly on exhale
  ctx.save();
  ctx.fillStyle = "rgba(7, 10, 18, 0.36)";
  ctx.beginPath();
  ctx.ellipse(
    tileX + 8,
    tileY + 15,
    dipPx ? 9.5 : 8.5,
    2.8,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();

  const drawable = sprites.getDrawable(spriteKey);
  if (drawable && drawable.width > 0 && drawable.height > 0) {
    const srcW = drawable.width;
    const srcH = drawable.height;
    const splitSrcY = Math.round(srcH * NPC_UPPER_BODY_SPLIT_RATIO);
    const footSrcH = srcH - splitSrcY;
    const splitDestH = Math.round(destH * NPC_UPPER_BODY_SPLIT_RATIO);
    const footDestH = destH - splitDestH;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Draw planted lower legs/feet first
    ctx.drawImage(
      drawable,
      0,
      splitSrcY,
      srcW,
      footSrcH,
      drawX,
      drawY + splitDestH,
      destW,
      footDestH,
    );
    // Draw upper body slightly dipped on exhale frames without moving feet
    ctx.drawImage(
      drawable,
      0,
      0,
      srcW,
      splitSrcY,
      drawX,
      drawY + dipPx,
      destW,
      splitDestH,
    );
    ctx.restore();
    return;
  }

  sprites.drawSprite(ctx, spriteKey, drawX, drawY + dipPx, destW, destH - dipPx);
}

/**
 * Resolves the current animation clip state and frame index for the Blue Warrior player.
 */
export function resolvePlayerAnimationFrame(
  player: Pick<
    PlayerSimulationState,
    "swingTimer" | "attackComboStep" | "dashTimer" | "isMoving"
  >,
  elapsedTime: number,
): { state: PlayerAnimState; frameIndex: number } {
  if (player.swingTimer > 0) {
    const state: PlayerAnimState =
      player.attackComboStep === 1 ? "attack2" : "attack1";
    const clip = PLAYER_SHEET_SET.clips[state];
    const progress =
      1 -
      Math.min(1, Math.max(0, player.swingTimer / PLAYER_SWING_DURATION_SECONDS));
    return {
      state,
      frameIndex: Math.min(clip.frameCount - 1, Math.floor(progress * clip.frameCount)),
    };
  }

  if (player.dashTimer > 0) {
    const clip = PLAYER_SHEET_SET.clips.walk;
    const frameIndex = Math.floor(Math.max(0, elapsedTime) * clip.fps * 1.8) % clip.frameCount;
    return { state: "walk", frameIndex };
  }

  const state: PlayerAnimState = player.isMoving ? "walk" : "idle";
  const clip = PLAYER_SHEET_SET.clips[state];
  const frameIndex = Math.floor(Math.max(0, elapsedTime) * clip.fps) % clip.frameCount;
  return { state, frameIndex };
}

/**
 * Resolves the current animation clip state and frame index for a monster instance.
 */
export function resolveMonsterAnimationFrame(
  monster: Pick<
    MonsterInstance,
    "id" | "hitFlashTimer" | "attackAnimTimer" | "isMoving"
  > & { aiState?: MonsterInstance["aiState"] },
  sheetSet: AnimatedMonsterSheetSet,
  elapsedTime: number,
): { state: MonsterAnimState; frameIndex: number } {
  if (monster.hitFlashTimer > 0 && sheetSet.clips.hurt) {
    const clip = sheetSet.clips.hurt;
    const progress =
      1 - Math.min(1, Math.max(0, monster.hitFlashTimer / MONSTER_HURT_ANIM_SECONDS));
    return {
      state: "hurt",
      frameIndex: Math.min(clip.frameCount - 1, Math.floor(progress * clip.frameCount)),
    };
  }

  if (monster.aiState === "windup" && sheetSet.clips.windup) {
    const clip = sheetSet.clips.windup;
    const frameIndex = Math.floor(Math.max(0, elapsedTime) * clip.fps) % clip.frameCount;
    return { state: "windup", frameIndex };
  }

  if (monster.attackAnimTimer > 0) {
    const clip = sheetSet.clips.attack;
    if (monster.aiState === "dash") {
      const frameIndex = Math.floor(Math.max(0, elapsedTime) * clip.fps) % clip.frameCount;
      return { state: "attack", frameIndex };
    }
    const progress =
      1 -
      Math.min(1, Math.max(0, monster.attackAnimTimer / MONSTER_ATTACK_ANIM_SECONDS));
    return {
      state: "attack",
      frameIndex: Math.min(clip.frameCount - 1, Math.floor(progress * clip.frameCount)),
    };
  }

  const state: MonsterAnimState = monster.isMoving ? "walk" : "idle";
  const clip = sheetSet.clips[state];
  const phase = elapsedTime + monster.id * 0.19;
  const frameIndex = Math.floor(Math.max(0, phase) * clip.fps) % clip.frameCount;
  return { state, frameIndex };
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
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

export interface AnimatedSpriteRenderer {
  preloadAll: () => Promise<void>;
  drawAnimatedPlayer: (
    ctx: CanvasRenderingContext2D,
    player: PlayerSimulationState,
    elapsedTime: number,
  ) => boolean;
  drawAnimatedMonster: (
    ctx: CanvasRenderingContext2D,
    monster: MonsterInstance,
    elapsedTime: number,
  ) => boolean;
  drawMonsterDeathEffect: (
    ctx: CanvasRenderingContext2D,
    spriteKey: SpriteKey,
    x: number,
    y: number,
    width: number,
    height: number,
    facingX: 1 | -1,
    progress: number,
  ) => boolean;
  drawBossExplosion: (
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    destSize: number,
    progress: number,
  ) => boolean;
  drawFallingGiantSlime: (
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    destSize: number,
    progress: number,
    elapsedTime: number,
  ) => boolean;
}

/**
 * Loads and renders multi-frame external sprite sheets (e.g. Tiny RPG Orc for Goblins)
 * with horizontal facing flip and crisp pixel scaling.
 */
export function createAnimatedSpriteRenderer(): AnimatedSpriteRenderer {
  const imageCache = new Map<string, HTMLImageElement>();

  async function preloadAll(): Promise<void> {
    const paths = new Set<string>();
    paths.add(BOSS_EXPLOSION_CLIP.path);
    for (const clip of Object.values(PLAYER_SHEET_SET.clips)) {
      paths.add(clip.path);
    }
    for (const set of Object.values(ANIMATED_MONSTER_SHEETS)) {
      if (!set) continue;
      for (const clip of Object.values(set.clips)) {
        if (clip) {
          paths.add(clip.path);
        }
      }
    }

    await Promise.all(
      Array.from(paths).map(async (path) => {
        const img = await loadImageElement(path);
        if (img) {
          imageCache.set(path, img);
        }
      }),
    );
  }

  function drawCroppedFrame(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    clip: SpriteSheetClip,
    frameIndex: number,
    destX: number,
    destY: number,
    destWidth: number,
    destHeight: number,
    facingX: 1 | -1,
  ): void {
    const sx = frameIndex * clip.frameWidth + clip.cropX;
    const sy = clip.cropY;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (facingX < 0) {
      const centerX = destX + destWidth / 2;
      ctx.translate(centerX, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(
        img,
        sx,
        sy,
        clip.cropWidth,
        clip.cropHeight,
        -destWidth / 2,
        destY,
        destWidth,
        destHeight,
      );
    } else {
      ctx.drawImage(
        img,
        sx,
        sy,
        clip.cropWidth,
        clip.cropHeight,
        destX,
        destY,
        destWidth,
        destHeight,
      );
    }
    ctx.restore();
  }

  function drawAnimatedPlayer(
    ctx: CanvasRenderingContext2D,
    player: PlayerSimulationState,
    elapsedTime: number,
  ): boolean {
    const { state, frameIndex } = resolvePlayerAnimationFrame(
      player,
      elapsedTime,
    );
    const clip = PLAYER_SHEET_SET.clips[state];
    const img = imageCache.get(clip.path);
    if (!img) return false;

    const drawX = Math.floor(player.x + (player.width - PLAYER_SHEET_SET.destWidth) / 2);
    const drawY = Math.floor(
      player.y +
        player.height -
        PLAYER_SHEET_SET.destHeight * PLAYER_SHEET_SET.footAnchorRatio +
        1,
    );

    drawCroppedFrame(
      ctx,
      img,
      clip,
      frameIndex,
      drawX,
      drawY,
      PLAYER_SHEET_SET.destWidth,
      PLAYER_SHEET_SET.destHeight,
      player.facingX,
    );
    return true;
  }

  function drawAnimatedMonster(
    ctx: CanvasRenderingContext2D,
    monster: MonsterInstance,
    elapsedTime: number,
  ): boolean {
    const sheetSet = ANIMATED_MONSTER_SHEETS[monster.spriteKey];
    if (!sheetSet) return false;

    const { state, frameIndex } = resolveMonsterAnimationFrame(
      monster,
      sheetSet,
      elapsedTime,
    );
    const clip = sheetSet.clips[state] ?? sheetSet.clips.idle;
    const img = imageCache.get(clip.path);
    if (!img) return false;

    const drawX = Math.floor(monster.x + (monster.width - sheetSet.destWidth) / 2);
    const drawY = Math.floor(
      monster.y +
        monster.height -
        sheetSet.destHeight * sheetSet.footAnchorRatio +
        1,
    );

    drawCroppedFrame(
      ctx,
      img,
      clip,
      frameIndex,
      drawX,
      drawY,
      sheetSet.destWidth,
      sheetSet.destHeight,
      monster.facingX,
    );
    return true;
  }

  function drawMonsterDeathEffect(
    ctx: CanvasRenderingContext2D,
    spriteKey: SpriteKey,
    x: number,
    y: number,
    width: number,
    height: number,
    facingX: 1 | -1,
    progress: number,
  ): boolean {
    const sheetSet = ANIMATED_MONSTER_SHEETS[spriteKey];
    if (!sheetSet) return false;

    const deathClip = sheetSet.clips.death;
    const clip = deathClip ?? sheetSet.clips.idle;
    const img = imageCache.get(clip.path);
    if (!img) return false;

    const clamped = Math.min(1, Math.max(0, progress));
    const frameIndex = deathClip
      ? Math.min(clip.frameCount - 1, Math.floor(clamped * clip.frameCount))
      : 0;
    const drawX = Math.floor(x + (width - sheetSet.destWidth) / 2);
    const drawY = Math.floor(
      y + height - sheetSet.destHeight * sheetSet.footAnchorRatio + 1,
    );

    ctx.save();
    ctx.globalAlpha = deathClip
      ? (clamped > 0.72 ? Math.max(0, 1 - (clamped - 0.72) / 0.28) : 1)
      : Math.max(0, 1 - clamped);
    drawCroppedFrame(
      ctx,
      img,
      clip,
      frameIndex,
      drawX,
      drawY,
      sheetSet.destWidth,
      sheetSet.destHeight,
      facingX,
    );
    ctx.restore();
    return true;
  }

  function drawBossExplosion(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    destSize: number,
    progress: number,
  ): boolean {
    const img = imageCache.get(BOSS_EXPLOSION_CLIP.path);
    if (!img) return false;

    const clamped = Math.min(1, Math.max(0, progress));
    const frameIndex = Math.min(
      BOSS_EXPLOSION_CLIP.frameCount - 1,
      Math.floor(clamped * BOSS_EXPLOSION_CLIP.frameCount),
    );
    drawCroppedFrame(
      ctx,
      img,
      BOSS_EXPLOSION_CLIP,
      frameIndex,
      Math.floor(centerX - destSize / 2),
      Math.floor(centerY - destSize / 2),
      destSize,
      destSize,
      1,
    );
    return true;
  }

  function drawFallingGiantSlime(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    destSize: number,
    progress: number,
    elapsedTime: number,
  ): boolean {
    const sheetSet = ANIMATED_MONSTER_SHEETS["monster-green-slime"];
    if (!sheetSet) return false;

    const clip = sheetSet.clips.attack;
    const img = imageCache.get(clip.path) ?? imageCache.get(sheetSet.clips.idle.path);
    const activeClip = imageCache.get(clip.path) ? clip : sheetSet.clips.idle;
    if (!img) return false;

    const clamped = Math.min(1, Math.max(0, progress));
    const fallEase = Math.pow(clamped, 1.85);
    const scaleX = 0.88 + fallEase * 0.22;
    const scaleY = 1.14 - fallEase * 0.2;
    const drawW = destSize * scaleX;
    const drawH = destSize * scaleY;
    const frameIndex =
      Math.floor(Math.max(0, elapsedTime) * activeClip.fps) % activeClip.frameCount;

    if (
      typeof ctx.beginPath === "function" &&
      typeof ctx.ellipse === "function" &&
      typeof ctx.fill === "function"
    ) {
      ctx.save();
      ctx.fillStyle = "rgba(74, 222, 128, 0.22)";
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, drawW * 0.42, drawH * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawCroppedFrame(
      ctx,
      img,
      activeClip,
      frameIndex,
      Math.floor(centerX - drawW / 2),
      Math.floor(centerY - drawH * 0.62),
      drawW,
      drawH,
      1,
    );
    return true;
  }

  return {
    preloadAll,
    drawAnimatedPlayer,
    drawAnimatedMonster,
    drawMonsterDeathEffect,
    drawBossExplosion,
    drawFallingGiantSlime,
  };
}
