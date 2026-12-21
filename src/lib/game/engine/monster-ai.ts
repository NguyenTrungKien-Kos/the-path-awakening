import type { MonsterCategory } from "@/generated/prisma/enums";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import {
  getNextSlashSound,
  type SoundEffectKey,
} from "@/lib/game/audio/sound-engine";
import { isRectWalkable, moveRectWithWallSlide } from "@/lib/game/maps/ldtk-loader";
import type { ParsedGameMap } from "@/lib/game/maps/ldtk-types";
import { calculateDamage } from "@/lib/game/mechanics";
import { SEED_MONSTERS } from "@/lib/game/seed-catalog";

export const REGULAR_MONSTER_HITBOX_SIZE = 16;
export const BOSS_MONSTER_HITBOX_SIZE = 24;
export const REGULAR_AGGRO_RANGE_PX = 112;
export const BOSS_AGGRO_RANGE_PX = 164;
export const BOSS_HUD_VISIBILITY_RANGE_PX = 240;

export const THE_BIG_WRECKER_SLAM_WINDUP_SECONDS = 0.95;
export const THE_BIG_WRECKER_SLAM_COOLDOWN_SECONDS = 4.2;
export const THE_BIG_WRECKER_SLAM_RADIUS_PX = 50;
export const THE_BIG_WRECKER_MOVE_SFX_INTERVAL_SECONDS = 0.42;
export const WARLORDZ_DASH_WINDUP_SECONDS = 0.55;
export const WARLORDZ_DASH_DURATION_SECONDS = 0.36;
export const WARLORDZ_DASH_SPEED = 320;
export const WARLORDZ_DASH_COOLDOWN_SECONDS = 3.8;
export const WARLORDZ_DASH_WIDTH_PX = 34;

export interface MonsterTemplate {
  slug: string;
  name: string;
  category: MonsterCategory;
  spriteKey: SpriteKey;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  expReward: number;
  coinMin: number;
  coinMax: number;
  dropItemSlug: string | null;
  dropChance: number;
  isBoss: boolean;
}

export type MonsterAiState = "patrol" | "chase" | "windup" | "dash";

export interface MonsterInstance {
  id: number;
  slug: string;
  name: string;
  category: MonsterCategory;
  spriteKey: SpriteKey;
  level: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  expReward: number;
  coinMin: number;
  coinMax: number;
  dropItemSlug: string | null;
  dropChance: number;
  isBoss: boolean;
  isBossMinion: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  homeX: number;
  homeY: number;
  patrolRadiusPx: number;
  aiState: MonsterAiState;
  patrolAngle: number;
  patrolWaitTimer: number;
  attackCooldown: number;
  slowTimer: number;
  slowFactor: number;
  launchTimer: number;
  launchDuration: number;
  burnTimer: number;
  burnTickTimer: number;
  burnTickInterval: number;
  burnDamagePerTick: number;
  knockbackVx: number;
  knockbackVy: number;
  knockbackTimer: number;
  hitFlashTimer: number;
  facingX: 1 | -1;
  isMoving: boolean;
  attackAnimTimer: number;
  specialCooldown: number;
  slamWindupTimer: number;
  slamTargetX: number;
  slamTargetY: number;
  slamRadiusPx: number;
  dashWindupTimer: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  dashHitApplied: boolean;
  minionsSummoned: boolean;
  moveSfxTimer: number;
}

export interface EnemyProjectile {
  id: number;
  kind: "phantomite-beam";
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  distanceTraveled: number;
  maxRange: number;
  color: string;
}

export interface TelegraphZone {
  id: number;
  kind: "slam-warning" | "dash-warning";
  x: number;
  y: number;
  radius: number;
  endX?: number;
  endY?: number;
  remaining: number;
  duration: number;
  damage: number;
  sourceMonsterId: number;
}

export type MonsterTemplateInput = Partial<Omit<MonsterTemplate, "spriteKey">> &
  Pick<
    MonsterTemplate,
    "slug" | "name" | "category" | "level" | "maxHp" | "atk" | "def" | "speed" | "expReward" | "coinMin" | "coinMax" | "isBoss"
  > & {
    spriteKey: string;
  };

/**
 * Builds a fast lookup table of monster templates from DB rows or falls back to `SEED_MONSTERS`.
 */
export function buildMonsterTemplateLookup(
  monsters?: readonly MonsterTemplateInput[],
): Readonly<Record<string, MonsterTemplate>> {
  const seedBySlug = new Map(SEED_MONSTERS.map((m) => [m.slug, m]));
  const source: readonly MonsterTemplateInput[] =
    monsters && monsters.length > 0 ? monsters : SEED_MONSTERS;

  const lookup: Record<string, MonsterTemplate> = {};
  for (const entry of source) {
    const seedFallback = seedBySlug.get(entry.slug);
    const spriteKey: SpriteKey = isValidSpriteKey(entry.spriteKey)
      ? entry.spriteKey
      : (seedFallback && isValidSpriteKey(seedFallback.spriteKey)
          ? seedFallback.spriteKey
          : "monster-spider");

    lookup[entry.slug] = {
      slug: entry.slug,
      name: entry.name,
      category: entry.category,
      spriteKey,
      level: entry.level,
      maxHp: entry.maxHp,
      atk: entry.atk,
      def: entry.def,
      speed: entry.speed,
      expReward: entry.expReward,
      coinMin: entry.coinMin,
      coinMax: entry.coinMax,
      dropItemSlug: entry.dropItemSlug ?? seedFallback?.dropItemSlug ?? null,
      dropChance: entry.dropChance ?? seedFallback?.dropChance ?? 0,
      isBoss: entry.isBoss,
    };
  }

  for (const seed of SEED_MONSTERS) {
    if (!lookup[seed.slug]) {
      const spriteKey: SpriteKey = isValidSpriteKey(seed.spriteKey)
        ? seed.spriteKey
        : "monster-spider";
      lookup[seed.slug] = { ...seed, spriteKey };
    }
  }

  return lookup;
}

function findWalkableSpawnNear(
  map: ParsedGameMap,
  originX: number,
  originY: number,
  width: number,
  height: number,
  angle: number,
  distance: number,
): { x: number; y: number } {
  const candidates: Array<{ x: number; y: number }> = [
    {
      x: Math.round(originX + Math.cos(angle) * distance),
      y: Math.round(originY + Math.sin(angle) * distance),
    },
    {
      x: Math.round(originX + Math.cos(angle + Math.PI / 2) * Math.min(28, distance)),
      y: Math.round(originY + Math.sin(angle + Math.PI / 2) * Math.min(28, distance)),
    },
    { x: Math.round(originX), y: Math.round(originY) },
  ];

  for (const pt of candidates) {
    if (isRectWalkable(map, pt.x, pt.y, width, height)) {
      return pt;
    }
  }

  return { x: map.playerSpawn.x, y: map.playerSpawn.y };
}

/**
 * Instantiates a live monster entity from a template at `(x, y)` with its initial home/patrol metadata.
 */
export function createMonsterInstance(
  id: number,
  template: MonsterTemplate,
  x: number,
  y: number,
  patrolRadiusPx: number,
  patrolAngle: number,
  isBossMinion = false,
): MonsterInstance {
  const size = template.isBoss
    ? BOSS_MONSTER_HITBOX_SIZE
    : REGULAR_MONSTER_HITBOX_SIZE;

  return {
    id,
    slug: template.slug,
    name: template.name,
    category: template.category,
    spriteKey: template.spriteKey,
    level: template.level,
    hp: template.maxHp,
    maxHp: template.maxHp,
    atk: template.atk,
    def: template.def,
    speed: template.speed,
    expReward: template.expReward,
    coinMin: template.coinMin,
    coinMax: template.coinMax,
    dropItemSlug: template.dropItemSlug,
    dropChance: template.dropChance,
    isBoss: template.isBoss,
    isBossMinion,
    x,
    y,
    width: size,
    height: size,
    homeX: x,
    homeY: y,
    patrolRadiusPx,
    aiState: "patrol",
    patrolAngle,
    patrolWaitTimer: 0.35,
    attackCooldown: 0.4,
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
    facingX: Math.cos(patrolAngle) < 0 ? -1 : 1,
    isMoving: false,
    attackAnimTimer: 0,
    specialCooldown: template.isBoss ? 1.6 : 0,
    slamWindupTimer: 0,
    slamTargetX: x + size / 2,
    slamTargetY: y + size / 2,
    slamRadiusPx: THE_BIG_WRECKER_SLAM_RADIUS_PX,
    dashWindupTimer: 0,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    dashHitApplied: false,
    minionsSummoned: false,
    moveSfxTimer: 0,
  };
}

/**
 * Spawns all monsters defined by the map's LDtk `MonsterZone` entities.
 * Boss MQ5 (`the-big-wrecker`) spawns accompanied by guardian `green-slime` minions.
 */
export function spawnMonstersForMap(
  map: ParsedGameMap,
  templates: Readonly<Record<string, MonsterTemplate>>,
  startEntityId: number,
): { monsters: MonsterInstance[]; nextEntityId: number } {
  const monsters: MonsterInstance[] = [];
  let nextId = startEntityId;

  for (const zone of map.monsterZones) {
    const template = templates[zone.monsterSlug];
    if (!template) continue;

    const count = Math.max(1, zone.count);
    const size = template.isBoss
      ? BOSS_MONSTER_HITBOX_SIZE
      : REGULAR_MONSTER_HITBOX_SIZE;

    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const offsetDist = count === 1 ? 0 : Math.min(zone.radiusPx * 0.55, 36);
      const pos = findWalkableSpawnNear(
        map,
        zone.x,
        zone.y,
        size,
        size,
        angle,
        offsetDist,
      );

      monsters.push(
        createMonsterInstance(
          nextId,
          template,
          pos.x,
          pos.y,
          Math.max(24, zone.radiusPx),
          angle,
          false,
        ),
      );
      nextId += 1;

      // MQ5 Boss The Big Wrecker spawns with guardian Slime escorts
      if (template.slug === "the-big-wrecker") {
        const slimeTemplate = templates["green-slime"];
        if (slimeTemplate) {
          const escortAngles = [Math.PI * 0.75, -Math.PI * 0.75];
          for (const escortAngle of escortAngles) {
            const escortPos = findWalkableSpawnNear(
              map,
              pos.x,
              pos.y,
              REGULAR_MONSTER_HITBOX_SIZE,
              REGULAR_MONSTER_HITBOX_SIZE,
              escortAngle,
              32,
            );
            monsters.push(
              createMonsterInstance(
                nextId,
                slimeTemplate,
                escortPos.x,
                escortPos.y,
                Math.max(48, zone.radiusPx),
                escortAngle,
                true,
              ),
            );
            nextId += 1;
          }
        }
      }
    }
  }

  return { monsters, nextEntityId: nextId };
}

/**
 * Applies knockback velocity, optional Bloomus slow, and optional airborne launch ("hất tung") to a monster instance.
 */
export function applyMonsterCrowdControl(
  monster: MonsterInstance,
  dirX: number,
  dirY: number,
  knockbackPx: number,
  slowFactor = 1,
  slowDurationSeconds = 0,
  launchDurationSeconds = 0,
): void {
  if (knockbackPx > 0) {
    const resistance = monster.isBoss ? 0.35 : 1;
    const len = Math.hypot(dirX, dirY) || 1;
    const duration = 0.14;
    monster.knockbackVx = (dirX / len) * (knockbackPx * resistance / duration);
    monster.knockbackVy = (dirY / len) * (knockbackPx * resistance / duration);
    monster.knockbackTimer = duration;
  }

  if (slowDurationSeconds > 0 && slowFactor < 1) {
    monster.slowFactor = Math.min(monster.slowFactor, slowFactor);
    monster.slowTimer = Math.max(monster.slowTimer, slowDurationSeconds);
  }

  if (launchDurationSeconds > 0) {
    const effectiveDuration = monster.isBoss
      ? launchDurationSeconds * 0.45
      : launchDurationSeconds;
    if (effectiveDuration > monster.launchTimer) {
      monster.launchTimer = effectiveDuration;
      monster.launchDuration = effectiveDuration;
    }
  }
}

/**
 * Applies or refreshes burning fire tick damage (from Flamus Inferno Shroud) on a monster.
 */
export function applyMonsterBurn(
  monster: MonsterInstance,
  damagePerTick: number,
  durationSeconds: number,
  tickIntervalSeconds = 0.6,
): void {
  if (damagePerTick <= 0 || durationSeconds <= 0) return;
  const safeInterval = Math.max(0.15, tickIntervalSeconds);
  monster.burnDamagePerTick = Math.max(
    monster.burnDamagePerTick,
    Math.round(damagePerTick),
  );
  monster.burnTimer = Math.max(monster.burnTimer, durationSeconds);
  monster.burnTickInterval = safeInterval;
  if (monster.burnTickTimer <= 0) {
    monster.burnTickTimer = safeInterval;
  }
}

export interface MonsterAiStepInput {
  map: ParsedGameMap;
  monsters: MonsterInstance[];
  enemyProjectiles: EnemyProjectile[];
  telegraphs: TelegraphZone[];
  templates: Readonly<Record<string, MonsterTemplate>>;
  playerCenterX: number;
  playerCenterY: number;
  playerDef: number;
  dt: number;
  nextEntityId: number;
  slashSoundIndex?: number;
}

export interface MonsterAiStepResult {
  nextEntityId: number;
  nextSlashSoundIndex: number;
  playerDamageTaken: number;
  playerHitKnockbackX: number;
  playerHitKnockbackY: number;
  playerHitOccurred: boolean;
  playerHitSounds: SoundEffectKey[];
  monsterMoveSounds: SoundEffectKey[];
  slamDetonations: Array<{ x: number; y: number; radius: number }>;
  dashCastPositions: Array<{ x: number; y: number }>;
}

const CUSTOM_BEAST_ATTACK_SLUGS = new Set([
  "snake",
  "spider",
  "green-slime",
  "the-big-wrecker",
]);

/**
 * Resolves the attack SFX key emitted when a creature strikes the player.
 */
export function getMonsterAttackSound(
  monster: Pick<MonsterInstance, "slug" | "category">,
  slashSoundIndex = 0,
): SoundEffectKey {
  if (
    CUSTOM_BEAST_ATTACK_SLUGS.has(monster.slug) ||
    monster.category === "SLIME"
  ) {
    return "enemy-attack";
  }
  if (monster.category === "GOBLIN") {
    return getNextSlashSound(slashSoundIndex).sound;
  }
  return "hit";
}

function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abX = bx - ax;
  const abY = by - ay;
  const abLenSq = abX * abX + abY * abY;
  if (abLenSq <= 0.0001) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * abX + (py - ay) * abY) / abLenSq),
  );
  const closestX = ax + abX * t;
  const closestY = ay + abY * t;
  return Math.hypot(px - closestX, py - closestY);
}

function getAggroRange(monster: MonsterInstance): number {
  return monster.isBoss ? BOSS_AGGRO_RANGE_PX : REGULAR_AGGRO_RANGE_PX;
}

function getMeleeReach(monster: MonsterInstance): number {
  return monster.isBoss ? 32 : 21;
}

function getAttackInterval(monster: MonsterInstance): number {
  if (monster.category === "WILD_BEAST") return 0.95;
  if (monster.category === "SLIME") return 1.3;
  if (monster.category === "GOBLIN") return 1.05;
  return 1.25;
}

function stepSingleMonsterMovement(
  map: ParsedGameMap,
  monster: MonsterInstance,
  dirX: number,
  dirY: number,
  speedPxPerSec: number,
  dt: number,
): void {
  const len = Math.hypot(dirX, dirY);
  if (len <= 0.001) return;
  const effectiveSpeed =
    speedPxPerSec * (monster.slowTimer > 0 ? monster.slowFactor : 1);
  const dx = (dirX / len) * effectiveSpeed * dt;
  const dy = (dirY / len) * effectiveSpeed * dt;
  const prevX = monster.x;
  const prevY = monster.y;
  const moved = moveRectWithWallSlide(
    map,
    monster.x,
    monster.y,
    monster.width,
    monster.height,
    dx,
    dy,
  );
  monster.x = moved.x;
  monster.y = moved.y;
  if (Math.abs(dx) > 0.005) {
    monster.facingX = dx < 0 ? -1 : 1;
  }
  if (Math.hypot(moved.x - prevX, moved.y - prevY) > 0.005) {
    monster.isMoving = true;
  }
}

/**
 * Advances monster patrol, chase, melee strikes, Boss MQ5 leap-slam telegraphs & slime escorts,
 * and Boss MQ7 Warlordz purple Phantomite beam bursts.
 */
export function stepMonstersAndBosses(
  input: MonsterAiStepInput,
): MonsterAiStepResult {
  const {
    map,
    monsters,
    enemyProjectiles,
    telegraphs,
    templates,
    playerCenterX,
    playerCenterY,
    playerDef,
    dt,
  } = input;

  let nextEntityId = input.nextEntityId;
  let slashSoundIndex = input.slashSoundIndex ?? 0;
  let playerDamageTaken = 0;
  let playerHitKnockbackX = 0;
  let playerHitKnockbackY = 0;
  let playerHitOccurred = false;
  const playerHitSoundSet = new Set<SoundEffectKey>();
  const monsterMoveSounds: SoundEffectKey[] = [];
  const slamDetonations: Array<{ x: number; y: number; radius: number }> = [];
  const dashCastPositions: Array<{ x: number; y: number }> = [];

  const spawnedExtras: MonsterInstance[] = [];

  for (const monster of monsters) {
    if (monster.hp <= 0) continue;

    monster.attackCooldown = Math.max(0, monster.attackCooldown - dt);
    monster.attackAnimTimer = Math.max(0, monster.attackAnimTimer - dt);
    monster.specialCooldown = Math.max(0, monster.specialCooldown - dt);
    monster.hitFlashTimer = Math.max(0, monster.hitFlashTimer - dt);
    monster.moveSfxTimer = Math.max(0, monster.moveSfxTimer - dt);
    monster.isMoving = false;

    if (monster.slowTimer > 0) {
      monster.slowTimer = Math.max(0, monster.slowTimer - dt);
      if (monster.slowTimer <= 0) {
        monster.slowFactor = 1;
      }
    }

    const wasLaunched = monster.launchTimer > 0;
    if (monster.launchTimer > 0) {
      monster.launchTimer = Math.max(0, monster.launchTimer - dt);
      if (monster.launchTimer <= 0) {
        monster.launchDuration = 0;
      }
    }

    // Apply active knockback displacement first
    if (monster.knockbackTimer > 0) {
      const kbDt = Math.min(dt, monster.knockbackTimer);
      const moved = moveRectWithWallSlide(
        map,
        monster.x,
        monster.y,
        monster.width,
        monster.height,
        monster.knockbackVx * kbDt,
        monster.knockbackVy * kbDt,
      );
      monster.x = moved.x;
      monster.y = moved.y;
      monster.knockbackTimer = Math.max(0, monster.knockbackTimer - dt);
    }

    // Airborne monsters staggered by launch ("hất tung") cannot walk or initiate attacks
    if (wasLaunched && !monster.isBoss) {
      continue;
    }

    const monsterCenterX = monster.x + monster.width / 2;
    const monsterCenterY = monster.y + monster.height / 2;
    const toPlayerX = playerCenterX - monsterCenterX;
    const toPlayerY = playerCenterY - monsterCenterY;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerY);

    // Boss MQ5: The Big Wrecker leap-slam windup & shockwave resolution
    if (monster.slug === "the-big-wrecker" && monster.aiState === "windup") {
      monster.slamWindupTimer = Math.max(0, monster.slamWindupTimer - dt);

      // Lunge toward the locked warning circle during the final 0.35s of windup
      if (monster.slamWindupTimer <= 0.35 && monster.slamWindupTimer > 0) {
        const leapDx = monster.slamTargetX - monsterCenterX;
        const leapDy = monster.slamTargetY - monsterCenterY;
        stepSingleMonsterMovement(map, monster, leapDx, leapDy, monster.speed * 1.9, dt);
      }

      if (monster.slamWindupTimer <= 0) {
        monster.aiState = "chase";
        slamDetonations.push({
          x: monster.slamTargetX,
          y: monster.slamTargetY,
          radius: monster.slamRadiusPx,
        });

        const distPlayerToSlam = Math.hypot(
          playerCenterX - monster.slamTargetX,
          playerCenterY - monster.slamTargetY,
        );
        if (distPlayerToSlam <= monster.slamRadiusPx) {
          const slamDmg = calculateDamage({
            rawAtk: Math.round(monster.atk * 1.55),
            targetDef: playerDef,
          });
          playerDamageTaken += slamDmg;
          playerHitOccurred = true;
          playerHitSoundSet.add("hit");
          const kbLen = Math.max(1, distPlayerToSlam);
          playerHitKnockbackX += ((playerCenterX - monster.slamTargetX) / kbLen) * 14;
          playerHitKnockbackY += ((playerCenterY - monster.slamTargetY) / kbLen) * 14;
        }
      }
      continue;
    }

    // Boss MQ7: Warlordz short windup -> fast directional club-swing dash
    if (monster.slug === "warlordz" && monster.aiState === "windup") {
      monster.dashWindupTimer = Math.max(0, monster.dashWindupTimer - dt);
      if (monster.dashWindupTimer <= 0) {
        monster.aiState = "dash";
        monster.dashTimer = WARLORDZ_DASH_DURATION_SECONDS;
        monster.attackAnimTimer = WARLORDZ_DASH_DURATION_SECONDS;
        monster.dashHitApplied = false;
        dashCastPositions.push({ x: monsterCenterX, y: monsterCenterY });
      }
      continue;
    }

    if (monster.slug === "warlordz" && monster.aiState === "dash") {
      monster.dashTimer = Math.max(0, monster.dashTimer - dt);
      monster.attackAnimTimer = Math.max(monster.attackAnimTimer, 0.12);
      const prevCenterX = monster.x + monster.width / 2;
      const prevCenterY = monster.y + monster.height / 2;
      stepSingleMonsterMovement(
        map,
        monster,
        monster.dashDirX,
        monster.dashDirY,
        WARLORDZ_DASH_SPEED,
        dt,
      );
      const nextCenterX = monster.x + monster.width / 2;
      const nextCenterY = monster.y + monster.height / 2;

      const distToDashPath = distancePointToSegment(
        playerCenterX,
        playerCenterY,
        prevCenterX,
        prevCenterY,
        nextCenterX,
        nextCenterY,
      );
      if (
        !monster.dashHitApplied &&
        distToDashPath <= WARLORDZ_DASH_WIDTH_PX * 0.5 + 7
      ) {
        monster.dashHitApplied = true;
        const dashDmg = calculateDamage({
          rawAtk: Math.round(monster.atk * 1.35),
          targetDef: playerDef,
        });
        playerDamageTaken += dashDmg;
        playerHitOccurred = true;
        playerHitSoundSet.add("hit");
        playerHitKnockbackX += monster.dashDirX * 14;
        playerHitKnockbackY += monster.dashDirY * 14;
      }

      if (monster.dashTimer <= 0) {
        monster.aiState = "chase";
      }
      continue;
    }

    // Boss MQ5: Summon extra Slime backup once below 50% HP
    if (
      monster.slug === "the-big-wrecker" &&
      !monster.minionsSummoned &&
      monster.hp <= monster.maxHp * 0.5
    ) {
      monster.minionsSummoned = true;
      const slimeTemplate = templates["green-slime"];
      if (slimeTemplate) {
        const activeSlimes = monsters.filter(
          (m) => m.hp > 0 && m.slug === "green-slime",
        ).length;
        const toSpawn = Math.max(0, Math.min(2, 3 - activeSlimes));
        for (let i = 0; i < toSpawn; i += 1) {
          const angle = i * Math.PI + 0.4;
          const pos = findWalkableSpawnNear(
            map,
            monster.x,
            monster.y,
            REGULAR_MONSTER_HITBOX_SIZE,
            REGULAR_MONSTER_HITBOX_SIZE,
            angle,
            30,
          );
          spawnedExtras.push(
            createMonsterInstance(
              nextEntityId,
              slimeTemplate,
              pos.x,
              pos.y,
              monster.patrolRadiusPx,
              angle,
              true,
            ),
          );
          nextEntityId += 1;
        }
      }
    }

    const aggroRange = getAggroRange(monster);
    const leashRange = monster.patrolRadiusPx + (monster.isBoss ? 180 : 120);
    const distFromHome = Math.hypot(
      monster.x - monster.homeX,
      monster.y - monster.homeY,
    );

    const damaged = monster.hp < monster.maxHp;
    const shouldChase =
      (distToPlayer <= aggroRange || (damaged && distToPlayer <= aggroRange * 1.45)) &&
      distFromHome <= leashRange;

    if (shouldChase) {
      monster.aiState = "chase";

      // Boss MQ5 special: Start leap-slam with red warning telegraph circle
      if (
        monster.slug === "the-big-wrecker" &&
        monster.specialCooldown <= 0 &&
        distToPlayer <= 125
      ) {
        monster.aiState = "windup";
        monster.slamWindupTimer = THE_BIG_WRECKER_SLAM_WINDUP_SECONDS;
        monster.specialCooldown = THE_BIG_WRECKER_SLAM_COOLDOWN_SECONDS;
        monster.slamTargetX = playerCenterX;
        monster.slamTargetY = playerCenterY;
        telegraphs.push({
          id: nextEntityId,
          kind: "slam-warning",
          x: playerCenterX,
          y: playerCenterY,
          radius: monster.slamRadiusPx,
          remaining: THE_BIG_WRECKER_SLAM_WINDUP_SECONDS,
          duration: THE_BIG_WRECKER_SLAM_WINDUP_SECONDS,
          damage: calculateDamage({
            rawAtk: Math.round(monster.atk * 1.55),
            targetDef: playerDef,
          }),
          sourceMonsterId: monster.id,
        });
        nextEntityId += 1;
        continue;
      }

      // Boss MQ7 special: Warlordz directional club-swing dash with short warning
      if (
        monster.slug === "warlordz" &&
        monster.specialCooldown <= 0 &&
        distToPlayer <= 190 &&
        distToPlayer > 12
      ) {
        const dirLen = Math.max(0.001, distToPlayer);
        const dirX = toPlayerX / dirLen;
        const dirY = toPlayerY / dirLen;
        const dashRange = WARLORDZ_DASH_SPEED * WARLORDZ_DASH_DURATION_SECONDS;

        monster.aiState = "windup";
        monster.dashWindupTimer = WARLORDZ_DASH_WINDUP_SECONDS;
        monster.specialCooldown = WARLORDZ_DASH_COOLDOWN_SECONDS;
        monster.dashDirX = dirX;
        monster.dashDirY = dirY;
        monster.dashHitApplied = false;
        if (Math.abs(dirX) > 0.01) {
          monster.facingX = dirX < 0 ? -1 : 1;
        }

        telegraphs.push({
          id: nextEntityId,
          kind: "dash-warning",
          x: monsterCenterX,
          y: monsterCenterY,
          endX: monsterCenterX + dirX * dashRange,
          endY: monsterCenterY + dirY * dashRange,
          radius: WARLORDZ_DASH_WIDTH_PX * 0.5,
          remaining: WARLORDZ_DASH_WINDUP_SECONDS,
          duration: WARLORDZ_DASH_WINDUP_SECONDS,
          damage: calculateDamage({
            rawAtk: Math.round(monster.atk * 1.35),
            targetDef: playerDef,
          }),
          sourceMonsterId: monster.id,
        });
        nextEntityId += 1;
        continue;
      }

      const meleeReach = getMeleeReach(monster);
      if (Math.abs(toPlayerX) > 1) {
        monster.facingX = toPlayerX < 0 ? -1 : 1;
      }
      if (distToPlayer > meleeReach - 2) {
        stepSingleMonsterMovement(
          map,
          monster,
          toPlayerX,
          toPlayerY,
          monster.speed,
          dt,
        );
      }

      if (distToPlayer <= meleeReach && monster.attackCooldown <= 0) {
        monster.attackCooldown = getAttackInterval(monster);
        monster.attackAnimTimer = 0.42;
        const dmg = calculateDamage({
          rawAtk: monster.atk,
          targetDef: playerDef,
        });
        playerDamageTaken += dmg;
        playerHitOccurred = true;
        const attackSound = getMonsterAttackSound(monster, slashSoundIndex);
        if (monster.category === "GOBLIN") {
          slashSoundIndex = getNextSlashSound(slashSoundIndex).nextIndex;
        }
        playerHitSoundSet.add(attackSound);
        const len = Math.max(1, distToPlayer);
        playerHitKnockbackX += (toPlayerX / len) * 6;
        playerHitKnockbackY += (toPlayerY / len) * 6;
      }
    } else {
      monster.aiState = "patrol";

      // Return near home if leashed or outside patrol boundary
      if (distFromHome > monster.patrolRadiusPx) {
        stepSingleMonsterMovement(
          map,
          monster,
          monster.homeX - monster.x,
          monster.homeY - monster.y,
          monster.speed * 0.65,
          dt,
        );
      } else if (monster.patrolWaitTimer > 0) {
        monster.patrolWaitTimer = Math.max(0, monster.patrolWaitTimer - dt);
      } else {
        const patrolSpeed = monster.speed * 0.42;
        const dirX = Math.cos(monster.patrolAngle);
        const dirY = Math.sin(monster.patrolAngle);
        const prevX = monster.x;
        const prevY = monster.y;

        stepSingleMonsterMovement(map, monster, dirX, dirY, patrolSpeed, dt);

        // Rotate patrol heading if blocked or after stepping
        if (Math.hypot(monster.x - prevX, monster.y - prevY) < 0.05) {
          monster.patrolAngle = (monster.patrolAngle + 2.1) % (Math.PI * 2);
          monster.patrolWaitTimer = 0.6;
        } else if (
          Math.hypot(monster.x - monster.homeX, monster.y - monster.homeY) >=
          monster.patrolRadiusPx * 0.85
        ) {
          monster.patrolAngle = Math.atan2(
            monster.homeY - monster.y,
            monster.homeX - monster.x,
          );
          monster.patrolWaitTimer = 0.45;
        }
      }
    }
  }

  for (const monster of monsters) {
    if (
      monster.hp > 0 &&
      monster.slug === "the-big-wrecker" &&
      monster.isMoving &&
      monster.moveSfxTimer <= 0
    ) {
      const distToPlayer = Math.hypot(
        playerCenterX - (monster.x + monster.width / 2),
        playerCenterY - (monster.y + monster.height / 2),
      );
      if (distToPlayer <= BOSS_HUD_VISIBILITY_RANGE_PX) {
        monsterMoveSounds.push("big-wrecker-move");
        monster.moveSfxTimer = THE_BIG_WRECKER_MOVE_SFX_INTERVAL_SECONDS;
      }
    }
  }

  if (spawnedExtras.length > 0) {
    monsters.push(...spawnedExtras);
  }

  // Advance active telegraph timers (removed automatically once expired)
  for (let i = telegraphs.length - 1; i >= 0; i -= 1) {
    telegraphs[i].remaining -= dt;
    if (telegraphs[i].remaining <= 0) {
      telegraphs.splice(i, 1);
    }
  }

  // Advance Warlordz Phantomite beam projectiles & check player hit
  for (let i = enemyProjectiles.length - 1; i >= 0; i -= 1) {
    const proj = enemyProjectiles[i];
    const stepX = proj.vx * dt;
    const stepY = proj.vy * dt;
    const nextX = proj.x + stepX;
    const nextY = proj.y + stepY;
    proj.distanceTraveled += Math.hypot(stepX, stepY);

    const hitsWall = !isRectWalkable(
      map,
      nextX - proj.radius * 0.5,
      nextY - proj.radius * 0.5,
      proj.radius,
      proj.radius,
    );

    const hitsPlayer =
      Math.hypot(playerCenterX - nextX, playerCenterY - nextY) <=
      proj.radius + 7;

    if (hitsPlayer) {
      playerDamageTaken += proj.damage;
      playerHitOccurred = true;
      playerHitSoundSet.add("hit");
      const len = Math.max(1, Math.hypot(proj.vx, proj.vy));
      playerHitKnockbackX += (proj.vx / len) * 8;
      playerHitKnockbackY += (proj.vy / len) * 8;
      enemyProjectiles.splice(i, 1);
      continue;
    }

    if (hitsWall || proj.distanceTraveled >= proj.maxRange) {
      enemyProjectiles.splice(i, 1);
      continue;
    }

    proj.x = nextX;
    proj.y = nextY;
  }

  return {
    nextEntityId,
    nextSlashSoundIndex: slashSoundIndex,
    playerDamageTaken,
    playerHitKnockbackX,
    playerHitKnockbackY,
    playerHitOccurred,
    playerHitSounds: Array.from(playerHitSoundSet),
    monsterMoveSounds,
    slamDetonations,
    dashCastPositions,
  };
}

/**
 * Finds the active Boss in combat range (or already damaged) to display the large Boss HP bar.
 */
export function findActiveBoss(
  monsters: readonly MonsterInstance[],
  playerX: number,
  playerY: number,
  maxDistancePx = BOSS_HUD_VISIBILITY_RANGE_PX,
): MonsterInstance | null {
  let closest: MonsterInstance | null = null;
  let closestDist = Infinity;

  for (const monster of monsters) {
    if (!monster.isBoss || monster.hp <= 0) continue;
    const dist = Math.hypot(playerX - monster.x, playerY - monster.y);
    if (dist <= maxDistancePx || monster.hp < monster.maxHp) {
      if (dist < closestDist) {
        closestDist = dist;
        closest = monster;
      }
    }
  }

  return closest;
}
