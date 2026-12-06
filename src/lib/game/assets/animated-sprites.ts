import type { SpriteKey } from "@/lib/game/assets/manifest";
import type { MonsterInstance } from "@/lib/game/engine/monster-ai";

export type MonsterAnimState = "idle" | "walk" | "attack" | "hurt" | "death";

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
  "monster-corrupted-goblin": createOrcSheetSet("/assets/sprites/orc"),
  "monster-goblin-stalker": createOrcSheetSet("/assets/sprites/orc-stalker"),
};

export const MONSTER_ATTACK_ANIM_SECONDS = 0.42;
export const MONSTER_HURT_ANIM_SECONDS = 0.14;

/**
 * Resolves the current animation clip state and frame index for a monster instance.
 */
export function resolveMonsterAnimationFrame(
  monster: Pick<
    MonsterInstance,
    "id" | "hitFlashTimer" | "attackAnimTimer" | "isMoving"
  >,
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

  if (monster.attackAnimTimer > 0) {
    const clip = sheetSet.clips.attack;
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
}

/**
 * Loads and renders multi-frame external sprite sheets (e.g. Tiny RPG Orc for Goblins)
 * with horizontal facing flip and crisp pixel scaling.
 */
export function createAnimatedSpriteRenderer(): AnimatedSpriteRenderer {
  const imageCache = new Map<string, HTMLImageElement>();

  async function preloadAll(): Promise<void> {
    const paths = new Set<string>();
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

  return {
    preloadAll,
    drawAnimatedMonster,
    drawMonsterDeathEffect,
  };
}
