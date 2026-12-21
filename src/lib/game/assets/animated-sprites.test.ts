import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ANIMATED_MONSTER_SHEETS,
  BOSS_EXPLOSION_CLIP,
  createAnimatedSpriteRenderer,
  drawIdleNpcSprite,
  MONSTER_ATTACK_ANIM_SECONDS,
  MONSTER_HURT_ANIM_SECONDS,
  NPC_IDLE_FPS,
  PLAYER_SHEET_SET,
  resolveMonsterAnimationFrame,
  resolveNpcIdleDipPx,
  resolveNpcIdlePhaseOffset,
  resolvePlayerAnimationFrame,
} from "@/lib/game/assets/animated-sprites";
import type { MonsterInstance } from "@/lib/game/engine/monster-ai";
import {
  drawGiantSlimeMeteorFall,
  drawSlimeSlamExplosionEffect,
} from "@/lib/game/engine/skill-renderer";
import {
  createEmptyActiveBuffs,
  PLAYER_SWING_DURATION_SECONDS,
  type PlayerSimulationState,
} from "@/lib/game/engine/world-simulation";

function makeSampleGoblin(
  overrides: Partial<MonsterInstance> = {},
): MonsterInstance {
  return {
    id: 1,
    slug: "corrupted-goblin",
    name: "Corrupted Goblin",
    category: "GOBLIN",
    spriteKey: "monster-corrupted-goblin",
    level: 7,
    hp: 125,
    maxHp: 125,
    atk: 21,
    def: 6,
    speed: 78,
    expReward: 75,
    coinMin: 10,
    coinMax: 18,
    dropItemSlug: "phantomite-crystal",
    dropChance: 0.25,
    isBoss: false,
    isBossMinion: false,
    x: 100,
    y: 120,
    width: 16,
    height: 16,
    homeX: 100,
    homeY: 120,
    patrolRadiusPx: 48,
    aiState: "patrol",
    patrolAngle: 0,
    patrolWaitTimer: 0,
    attackCooldown: 0,
    slowTimer: 0,
    slowFactor: 1,
    launchTimer: 0,
    launchDuration: 0,
    burnTimer: 0,
    burnTickTimer: 0,
    burnTickInterval: 0.6,
    burnDamagePerTick: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    knockbackTimer: 0,
    hitFlashTimer: 0,
    facingX: 1,
    isMoving: false,
    attackAnimTimer: 0,
    specialCooldown: 0,
    slamWindupTimer: 0,
    slamTargetX: 108,
    slamTargetY: 128,
    slamRadiusPx: 50,
    dashWindupTimer: 0,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    dashHitApplied: false,
    minionsSummoned: false,
    moveSfxTimer: 0,
    ...overrides,
  };
}

describe("animated monster sprite sheets", () => {
  it("provides valid external sheet files in public/assets/sprites for Spider, Snake, Slime, Troll Warlordz, and Goblin variants", () => {
    const spider = ANIMATED_MONSTER_SHEETS["monster-spider"];
    const snake = ANIMATED_MONSTER_SHEETS["monster-snake"];
    const slime = ANIMATED_MONSTER_SHEETS["monster-green-slime"];
    const corrupted = ANIMATED_MONSTER_SHEETS["monster-corrupted-goblin"];
    const stalker = ANIMATED_MONSTER_SHEETS["monster-goblin-stalker"];
    const warlordz = ANIMATED_MONSTER_SHEETS["boss-warlordz"];

    expect(spider).toBeDefined();
    expect(snake).toBeDefined();
    expect(slime).toBeDefined();
    expect(corrupted).toBeDefined();
    expect(stalker).toBeDefined();
    expect(warlordz).toBeDefined();

    for (const sheet of [spider, snake, slime, corrupted, stalker, warlordz]) {
      if (!sheet) continue;
      for (const clip of Object.values(sheet.clips)) {
        if (!clip) continue;
        const diskPath = path.resolve(
          process.cwd(),
          "public",
          clip.path.replace(/^\//, ""),
        );
        expect(fs.existsSync(diskPath)).toBe(true);
      }
    }

    const explosionDiskPath = path.resolve(
      process.cwd(),
      "public",
      BOSS_EXPLOSION_CLIP.path.replace(/^\//, ""),
    );
    expect(fs.existsSync(explosionDiskPath)).toBe(true);
  });

  it("prioritizes hurt -> attack -> walk -> idle animation states accurately", () => {
    const sheet = ANIMATED_MONSTER_SHEETS["monster-corrupted-goblin"]!;

    const hurt = resolveMonsterAnimationFrame(
      makeSampleGoblin({
        hitFlashTimer: MONSTER_HURT_ANIM_SECONDS * 0.5,
        attackAnimTimer: 0.3,
        isMoving: true,
      }),
      sheet,
      1,
    );
    expect(hurt.state).toBe("hurt");

    const attack = resolveMonsterAnimationFrame(
      makeSampleGoblin({
        attackAnimTimer: MONSTER_ATTACK_ANIM_SECONDS * 0.4,
        isMoving: true,
      }),
      sheet,
      1,
    );
    expect(attack.state).toBe("attack");
    expect(attack.frameIndex).toBeGreaterThanOrEqual(0);
    expect(attack.frameIndex).toBeLessThan(sheet.clips.attack.frameCount);

    const walk = resolveMonsterAnimationFrame(
      makeSampleGoblin({ isMoving: true }),
      sheet,
      0.5,
    );
    expect(walk.state).toBe("walk");

    const idle = resolveMonsterAnimationFrame(
      makeSampleGoblin({ isMoving: false }),
      sheet,
      0.5,
    );
    expect(idle.state).toBe("idle");
    const spiderSheet = ANIMATED_MONSTER_SHEETS["monster-spider"]!;
    const spiderHurt = resolveMonsterAnimationFrame(
      makeSampleGoblin({
        spriteKey: "monster-spider",
        hitFlashTimer: MONSTER_HURT_ANIM_SECONDS * 0.5,
        isMoving: true,
      }),
      spiderSheet,
      0.5,
    );
    expect(spiderHurt.state).toBe("walk");

    const trollSheet = ANIMATED_MONSTER_SHEETS["boss-warlordz"]!;
    const trollWindup = resolveMonsterAnimationFrame(
      makeSampleGoblin({
        spriteKey: "boss-warlordz",
        aiState: "windup",
      }),
      trollSheet,
      0.2,
    );
    expect(trollWindup.state).toBe("windup");

    const trollDash = resolveMonsterAnimationFrame(
      makeSampleGoblin({
        spriteKey: "boss-warlordz",
        aiState: "dash",
        attackAnimTimer: 0.25,
      }),
      trollSheet,
      0.2,
    );
    expect(trollDash.state).toBe("attack");

    const slimeSheet = ANIMATED_MONSTER_SHEETS["monster-green-slime"]!;
    expect(
      resolveMonsterAnimationFrame(
        makeSampleGoblin({
          spriteKey: "monster-green-slime",
          hitFlashTimer: MONSTER_HURT_ANIM_SECONDS * 0.5,
          isMoving: true,
        }),
        slimeSheet,
        0.5,
      ).state,
    ).toBe("hurt");
    expect(
      resolveMonsterAnimationFrame(
        makeSampleGoblin({
          spriteKey: "monster-green-slime",
          attackAnimTimer: MONSTER_ATTACK_ANIM_SECONDS * 0.4,
        }),
        slimeSheet,
        0.5,
      ).state,
    ).toBe("attack");
    expect(
      resolveMonsterAnimationFrame(
        makeSampleGoblin({
          spriteKey: "monster-green-slime",
          isMoving: true,
        }),
        slimeSheet,
        0.5,
      ).state,
    ).toBe("walk");
    expect(
      resolveMonsterAnimationFrame(
        makeSampleGoblin({
          spriteKey: "monster-green-slime",
          isMoving: false,
        }),
        slimeSheet,
        0.5,
      ).state,
    ).toBe("idle");
  });

  it("preloads sheets, flips horizontally when facing left, and renders death frames", async () => {
    const originalImage = globalThis.Image;
    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private _src = "";
      get src() {
        return this._src;
      }
      set src(val: string) {
        this._src = val;
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }
    globalThis.Image = MockImage as unknown as typeof Image;

    try {
      const renderer = createAnimatedSpriteRenderer();
      await renderer.preloadAll();

      const scale = vi.fn();
      const translate = vi.fn();
      const drawImage = vi.fn();
      const fakeCtx = {
        imageSmoothingEnabled: true,
        globalAlpha: 1,
        fillStyle: "",
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        ellipse: vi.fn(),
        fill: vi.fn(),
        scale,
        translate,
        drawImage,
      } as unknown as CanvasRenderingContext2D;

      const drewGoblin = renderer.drawAnimatedMonster(
        fakeCtx,
        makeSampleGoblin({ facingX: -1, isMoving: true }),
        0.4,
      );
      expect(drewGoblin).toBe(true);
      expect(scale).toHaveBeenCalledWith(-1, 1);
      expect(drawImage).toHaveBeenCalledTimes(1);

      const drewSpider = renderer.drawAnimatedMonster(
        fakeCtx,
        makeSampleGoblin({ spriteKey: "monster-spider", isMoving: true }),
        0.4,
      );
      expect(drewSpider).toBe(true);

      const drewSnake = renderer.drawAnimatedMonster(
        fakeCtx,
        makeSampleGoblin({ spriteKey: "monster-snake", attackAnimTimer: 0.2 }),
        0.4,
      );
      expect(drewSnake).toBe(true);

      const drewSlime = renderer.drawAnimatedMonster(
        fakeCtx,
        makeSampleGoblin({ spriteKey: "monster-green-slime", isMoving: true }),
        0.4,
      );
      expect(drewSlime).toBe(true);

      const drewSlimeDeath = renderer.drawMonsterDeathEffect(
        fakeCtx,
        "monster-green-slime",
        100,
        120,
        16,
        16,
        1,
        0.5,
      );
      expect(drewSlimeDeath).toBe(true);

      const drewUnanimatedBoss = renderer.drawAnimatedMonster(
        fakeCtx,
        makeSampleGoblin({ spriteKey: "boss-the-big-wrecker" }),
        0.4,
      );
      expect(drewUnanimatedBoss).toBe(false);

      const drewDeath = renderer.drawMonsterDeathEffect(
        fakeCtx,
        "monster-goblin-stalker",
        100,
        120,
        16,
        16,
        1,
        0.5,
      );
      expect(drewDeath).toBe(true);

      const drewSpiderDeath = renderer.drawMonsterDeathEffect(
        fakeCtx,
        "monster-spider",
        100,
        120,
        16,
        16,
        1,
        0.5,
      );
      expect(drewSpiderDeath).toBe(true);

      const samplePlayer: PlayerSimulationState = {
        characterName: "Kael",
        pathway: "FLAMUS",
        level: 1,
        exp: 0,
        hp: 100,
        maxHp: 100,
        mana: 60,
        maxMana: 60,
        baseAtk: 10,
        baseDef: 5,
        weaponAtkBonus: 0,
        weaponDefBonus: 0,
        armorDefBonus: 0,
        weaponInfusedPathway: "NONE",
        coin: 0,
        isWorldPurified: false,
        x: 64,
        y: 64,
        width: 14,
        height: 14,
        facing: "left",
        facingX: -1,
        isMoving: true,
        attackComboStep: 1,
        dashTimer: 0,
        dashCooldown: 0,
        dashVx: 0,
        dashVy: 0,
        swingTimer: PLAYER_SWING_DURATION_SECONDS * 0.5,
        swingCooldown: 0,
        skillCooldown: 0,
        skillCooldowns: [0, 0, 0],
        skillMaxCooldowns: [0, 0, 0],
        activeCast: null,
        activeBuffs: createEmptyActiveBuffs(),
        portalCooldown: 0,
      };
      const drewPlayer = renderer.drawAnimatedPlayer(fakeCtx, samplePlayer, 0.3);
      expect(drewPlayer).toBe(true);

      const drewWarlordz = renderer.drawAnimatedMonster(
        fakeCtx,
        makeSampleGoblin({
          spriteKey: "boss-warlordz",
          isBoss: true,
          aiState: "windup",
        }),
        0.2,
      );
      expect(drewWarlordz).toBe(true);

      const drewExplosion = renderer.drawBossExplosion(fakeCtx, 120, 120, 80, 0.4);
      expect(drewExplosion).toBe(true);

      const drewFallingSlime = renderer.drawFallingGiantSlime(
        fakeCtx,
        140,
        100,
        74,
        0.5,
        0.2,
      );
      expect(drewFallingSlime).toBe(true);
      expect(drawImage).toHaveBeenCalledTimes(11);
    } finally {
      globalThis.Image = originalImage;
    }
  });

  it("provides Tiny Swords Blue Warrior sheets and resolves idle, walk, and combo attacks", () => {
    for (const clip of Object.values(PLAYER_SHEET_SET.clips)) {
      const diskPath = path.resolve(
        process.cwd(),
        "public",
        clip.path.replace(/^\//, ""),
      );
      expect(fs.existsSync(diskPath)).toBe(true);
    }

    const idle = resolvePlayerAnimationFrame(
      { swingTimer: 0, attackComboStep: 0, dashTimer: 0, isMoving: false },
      0.5,
    );
    expect(idle.state).toBe("idle");

    const walk = resolvePlayerAnimationFrame(
      { swingTimer: 0, attackComboStep: 0, dashTimer: 0, isMoving: true },
      0.5,
    );
    expect(walk.state).toBe("walk");

    const slash1 = resolvePlayerAnimationFrame(
      {
        swingTimer: PLAYER_SWING_DURATION_SECONDS * 0.6,
        attackComboStep: 0,
        dashTimer: 0,
        isMoving: true,
      },
      0.5,
    );
    expect(slash1.state).toBe("attack1");

    const slash2 = resolvePlayerAnimationFrame(
      {
        swingTimer: PLAYER_SWING_DURATION_SECONDS * 0.6,
        attackComboStep: 1,
        dashTimer: 0,
        isMoving: false,
      },
      0.5,
    );
    expect(slash2.state).toBe("attack2");
  });

  it("renders grounded NPC idle breathing with planted feet, 1px upper-body dip, and shadow", () => {
    const phases = ["elder", "luna", "bloomer", "gareth", "orin"].map(
      resolveNpcIdlePhaseOffset,
    );
    expect(new Set(phases).size).toBeGreaterThan(1);

    const frameDur = 1 / NPC_IDLE_FPS;
    expect(resolveNpcIdleDipPx(0, 0)).toBe(0);
    expect(resolveNpcIdleDipPx(frameDur * 1.1, 0)).toBe(0);
    expect(resolveNpcIdleDipPx(frameDur * 2.1, 0)).toBe(1);
    expect(resolveNpcIdleDipPx(frameDur * 3.1, 0)).toBe(1);

    const drawImage = vi.fn();
    const ellipse = vi.fn();
    const fakeCtx = {
      imageSmoothingEnabled: true,
      fillStyle: "",
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      ellipse,
      fill: vi.fn(),
      drawImage,
    } as unknown as CanvasRenderingContext2D;

    const fakeDrawable = { width: 32, height: 32 } as HTMLImageElement;
    const drawSpriteFallback = vi.fn();

    const phase = resolveNpcIdlePhaseOffset("elder");
    const exhaleTime = Math.max(0, frameDur * 2.5 - phase);
    // Pick exact time where dipPx === 1 for elder
    const testTime = resolveNpcIdleDipPx(exhaleTime, phase) === 1
      ? exhaleTime
      : exhaleTime + frameDur * 2;
    expect(resolveNpcIdleDipPx(testTime, phase)).toBe(1);

    drawIdleNpcSprite(
      fakeCtx,
      {
        getDrawable: () => fakeDrawable,
        drawSprite: drawSpriteFallback,
      },
      "npc-elder",
      "elder",
      100,
      200,
      testTime,
    );

    expect(ellipse).toHaveBeenCalledWith(108, 215, 9.5, 2.8, 0, 0, Math.PI * 2);
    expect(drawImage).toHaveBeenCalledTimes(2);
    // Planted feet (y = 200 - 15 + 25 = 210)
    expect(drawImage).toHaveBeenNthCalledWith(
      1,
      fakeDrawable,
      0,
      25,
      32,
      7,
      92,
      210,
      32,
      7,
    );
    // Upper body dipped 1px (y = 200 - 15 + 1 = 186)
    expect(drawImage).toHaveBeenNthCalledWith(
      2,
      fakeDrawable,
      0,
      0,
      32,
      25,
      92,
      186,
      32,
      25,
    );
    expect(drawSpriteFallback).not.toHaveBeenCalled();

    // Fallback when drawable is not loaded yet
    drawIdleNpcSprite(
      fakeCtx,
      {
        getDrawable: () => null,
        drawSprite: drawSpriteFallback,
      },
      "npc-luna",
      "luna",
      50,
      60,
      0,
    );
    expect(drawSpriteFallback).toHaveBeenCalledTimes(1);
  });

  it("renders giant falling slime meteor and toxic slime slam explosion for Big Wrecker circular telegraph", () => {
    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      fill: vi.fn(),
      fillRect: vi.fn(),
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;

    const drawSpriteSlime = vi.fn<
      (
        ctx: CanvasRenderingContext2D,
        centerX: number,
        centerY: number,
        destSize: number,
        progress: number,
        elapsedTime: number,
      ) => boolean
    >(() => true);
    drawGiantSlimeMeteorFall(mockCtx, 300, 260, 50, 0.4, 1.2, drawSpriteSlime);
    expect(drawSpriteSlime).toHaveBeenCalledTimes(1);
    const firstCall = drawSpriteSlime.mock.calls[0];
    expect(firstCall?.[1]).toBe(300);
    expect(firstCall?.[2]).toBeLessThan(260);
    expect(firstCall?.[3]).toBeGreaterThanOrEqual(66);

    const drawBossExplosion = vi.fn(() => true);
    drawSlimeSlamExplosionEffect(
      mockCtx,
      {
        id: 77,
        kind: "slime-slam-explosion",
        x: 300,
        y: 260,
        radius: 50,
        color: "#4ade80",
        ttl: 0.36,
        maxTtl: 0.48,
      },
      drawBossExplosion,
    );
    expect(drawBossExplosion).toHaveBeenCalledTimes(1);
    expect(mockCtx.arc).toHaveBeenCalled();
  });
});
