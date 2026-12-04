import type { PathwayType } from "@/generated/prisma/enums";
import type { SoundEffectKey } from "@/lib/game/audio/sound-engine";
import {
  findPortalAtRect,
  isRectWalkable,
  resolvePortalDestination,
} from "@/lib/game/maps/ldtk-loader";
import type { ParsedGameMap, ParsedWorldMaps } from "@/lib/game/maps/ldtk-types";
import {
  type ActivePathway,
  BASIC_ATTACK_COOLDOWN_SECONDS,
  calculateDamage,
  computeEffectiveStats,
  DASH_COOLDOWN_SECONDS,
  performBasicSwordAttack,
  regenerateMana,
  tryCastPathwaySkill,
  tryDash,
} from "@/lib/game/mechanics";

export type FacingDirection = "down" | "up" | "left" | "right";

export const PLAYER_HITBOX_SIZE = 14;
export const PLAYER_WALK_SPEED = 78;
export const PLAYER_DASH_SPEED = 240;
export const PLAYER_DASH_DURATION_SECONDS = 0.14;
export const PLAYER_SWING_DURATION_SECONDS = 0.22;
export const PORTAL_COOLDOWN_SECONDS = 0.4;

export interface SimulationInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  dashPressed: boolean;
  attackPressed: boolean;
  skillPressed: boolean;
}

export interface PlayerSimulationState {
  characterName: string;
  pathway: PathwayType;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  baseAtk: number;
  baseDef: number;
  coin: number;
  isWorldPurified: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  facing: FacingDirection;
  dashTimer: number;
  dashCooldown: number;
  dashVx: number;
  dashVy: number;
  swingTimer: number;
  swingCooldown: number;
  skillCooldown: number;
  portalCooldown: number;
}

export interface SkillProjectile {
  id: number;
  pathway: ActivePathway;
  spriteKey: "skill-first-flame" | "skill-high-flow" | "skill-seed-grow";
  x: number;
  y: number;
  vx: number;
  vy: number;
  distanceTraveled: number;
  maxRange: number;
  damage: number;
  explosionRadiusPx: number;
  piercing: boolean;
}

export interface DroppedCoin {
  id: number;
  x: number;
  y: number;
  amount: number;
  age: number;
}

export interface VisualEffect {
  id: number;
  kind: "slash" | "explosion" | "roots" | "dash" | "text";
  x: number;
  y: number;
  radius: number;
  color: string;
  ttl: number;
  maxTtl: number;
  text?: string;
}

export interface WorldSimulationState {
  world: ParsedWorldMaps;
  currentMapId: string;
  player: PlayerSimulationState;
  projectiles: SkillProjectile[];
  coins: DroppedCoin[];
  effects: VisualEffect[];
  elapsedTime: number;
  nextEntityId: number;
}

export interface SimulationStepResult {
  sounds: SoundEffectKey[];
  pickedCoins: number;
  mapChangedTo: string | null;
}

export interface InitialSimulationPlayer {
  characterName: string;
  pathway: PathwayType;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  baseAtk: number;
  baseDef: number;
  coin: number;
  isWorldPurified: boolean;
  currentMap: string;
  posX: number;
  posY: number;
}

const FACING_VECTORS: Readonly<Record<FacingDirection, readonly [number, number]>> = {
  down: [0, 1],
  up: [0, -1],
  left: [-1, 0],
  right: [1, 0],
};

function resolveInitialSpawn(
  world: ParsedWorldMaps,
  requestedMapId: string,
  posX: number,
  posY: number,
): { map: ParsedGameMap; x: number; y: number } {
  const fallbackMapId = world.mapIds[0] ?? "shivering_candle";
  const map = world.mapsById[requestedMapId] ?? world.mapsById[fallbackMapId];

  const hasSavedPosition = posX > 0 || posY > 0;
  if (
    hasSavedPosition &&
    isRectWalkable(map, posX, posY, PLAYER_HITBOX_SIZE, PLAYER_HITBOX_SIZE)
  ) {
    return { map, x: posX, y: posY };
  }

  return {
    map,
    x: map.playerSpawn.x,
    y: map.playerSpawn.y,
  };
}

/**
 * Initializes the 2D simulation state from persisted SaveSlot fields and parsed LDtk world maps.
 */
export function createWorldSimulation(
  world: ParsedWorldMaps,
  initialPlayer: InitialSimulationPlayer,
): WorldSimulationState {
  const spawn = resolveInitialSpawn(
    world,
    initialPlayer.currentMap,
    initialPlayer.posX,
    initialPlayer.posY,
  );

  return {
    world,
    currentMapId: spawn.map.id,
    player: {
      characterName: initialPlayer.characterName,
      pathway: initialPlayer.pathway,
      level: initialPlayer.level,
      exp: initialPlayer.exp,
      hp: initialPlayer.hp,
      maxHp: initialPlayer.maxHp,
      mana: initialPlayer.mana,
      maxMana: initialPlayer.maxMana,
      baseAtk: initialPlayer.baseAtk,
      baseDef: initialPlayer.baseDef,
      coin: initialPlayer.coin,
      isWorldPurified: initialPlayer.isWorldPurified,
      x: spawn.x,
      y: spawn.y,
      width: PLAYER_HITBOX_SIZE,
      height: PLAYER_HITBOX_SIZE,
      facing: "down",
      dashTimer: 0,
      dashCooldown: 0,
      dashVx: 0,
      dashVy: 0,
      swingTimer: 0,
      swingCooldown: 0,
      skillCooldown: 0,
      portalCooldown: 0,
    },
    projectiles: [],
    coins: [],
    effects: [],
    elapsedTime: 0,
    nextEntityId: 1,
  };
}

/**
 * Spawns a collectable gold Coin pickup at `(x, y)` on the active map.
 */
export function spawnCoinDrop(
  state: WorldSimulationState,
  x: number,
  y: number,
  amount: number,
): DroppedCoin {
  const coin: DroppedCoin = {
    id: state.nextEntityId,
    x,
    y,
    amount: Math.max(1, Math.floor(amount)),
    age: 0,
  };
  state.nextEntityId += 1;
  state.coins.push(coin);
  return coin;
}

/**
 * Moves an AABB by `(dx, dy)` resolving X and Y independently for smooth wall sliding.
 */
export function moveWithWallSlide(
  map: ParsedGameMap,
  x: number,
  y: number,
  width: number,
  height: number,
  dx: number,
  dy: number,
): { x: number; y: number } {
  let nextX = x;
  let nextY = y;

  if (dx !== 0) {
    if (isRectWalkable(map, nextX + dx, nextY, width, height)) {
      nextX += dx;
    } else {
      // Slide cleanly to tile boundary when pressing against a wall
      const step = Math.sign(dx);
      const maxSteps = Math.ceil(Math.abs(dx));
      for (let i = 0; i < maxSteps; i += 1) {
        if (isRectWalkable(map, nextX + step, nextY, width, height)) {
          nextX += step;
        } else {
          break;
        }
      }
    }
  }

  if (dy !== 0) {
    if (isRectWalkable(map, nextX, nextY + dy, width, height)) {
      nextY += dy;
    } else {
      const step = Math.sign(dy);
      const maxSteps = Math.ceil(Math.abs(dy));
      for (let i = 0; i < maxSteps; i += 1) {
        if (isRectWalkable(map, nextX, nextY + step, width, height)) {
          nextY += step;
        } else {
          break;
        }
      }
    }
  }

  return { x: nextX, y: nextY };
}

function resolveFacingFromInput(
  input: SimulationInput,
  currentFacing: FacingDirection,
): { vx: number; vy: number; facing: FacingDirection } {
  let vx = 0;
  let vy = 0;
  if (input.left) vx -= 1;
  if (input.right) vx += 1;
  if (input.up) vy -= 1;
  if (input.down) vy += 1;

  if (vx !== 0 && vy !== 0) {
    const invSqrt2 = 1 / Math.SQRT2;
    vx *= invSqrt2;
    vy *= invSqrt2;
  }

  let facing = currentFacing;
  if (Math.abs(vx) > 0.01 && Math.abs(vx) >= Math.abs(vy)) {
    facing = vx < 0 ? "left" : "right";
  } else if (Math.abs(vy) > 0.01) {
    facing = vy < 0 ? "up" : "down";
  }

  return { vx, vy, facing };
}

function getSkillColor(pathway: ActivePathway): string {
  if (pathway === "FLAMUS") return "#ff8552";
  if (pathway === "AQUAMUS") return "#4cc9f0";
  return "#4ade80";
}

function getSkillSound(pathway: ActivePathway): SoundEffectKey {
  if (pathway === "FLAMUS") return "skill-flamus";
  if (pathway === "AQUAMUS") return "skill-aquamus";
  return "skill-bloomus";
}

function pushEffect(
  state: WorldSimulationState,
  effect: Omit<VisualEffect, "id">,
): void {
  state.effects.push({
    ...effect,
    id: state.nextEntityId,
  });
  state.nextEntityId += 1;
}

/**
 * Advances the 2D world simulation by `deltaSeconds` (clamped for stability).
 * Handles WASD movement, wall sliding, Space dash, J sword slash, K Pathway skill,
 * passive Mana regeneration, Coin pickup, and MapPortal transitions.
 */
export function stepWorldSimulation(
  state: WorldSimulationState,
  input: SimulationInput,
  deltaSeconds: number,
): SimulationStepResult {
  const dt = Math.min(0.05, Math.max(0, deltaSeconds));
  state.elapsedTime += dt;

  const sounds: SoundEffectKey[] = [];
  let pickedCoins = 0;
  let mapChangedTo: string | null = null;

  // Always tick active visual effects
  state.effects = state.effects
    .map((effect) => ({ ...effect, ttl: effect.ttl - dt }))
    .filter((effect) => effect.ttl > 0);

  const player = state.player;
  if (player.hp <= 0) {
    return { sounds, pickedCoins, mapChangedTo };
  }

  const currentMap = state.world.mapsById[state.currentMapId];
  if (!currentMap) {
    return { sounds, pickedCoins, mapChangedTo };
  }

  // Tick cooldowns & passive Mana regen
  player.dashTimer = Math.max(0, player.dashTimer - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  player.skillCooldown = Math.max(0, player.skillCooldown - dt);
  player.portalCooldown = Math.max(0, player.portalCooldown - dt);
  player.mana = regenerateMana(player.mana, player.maxMana, dt);

  const { vx, vy, facing } = resolveFacingFromInput(input, player.facing);
  player.facing = facing;

  // Dash (Space - 12 Mana)
  if (input.dashPressed && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    const dashResult = tryDash(player.mana);
    if (dashResult.ok) {
      player.mana = dashResult.nextMana;
      player.dashTimer = PLAYER_DASH_DURATION_SECONDS;
      player.dashCooldown = DASH_COOLDOWN_SECONDS;
      const [fx, fy] = FACING_VECTORS[player.facing];
      const dirX = vx !== 0 || vy !== 0 ? vx : fx;
      const dirY = vx !== 0 || vy !== 0 ? vy : fy;
      player.dashVx = dirX * PLAYER_DASH_SPEED;
      player.dashVy = dirY * PLAYER_DASH_SPEED;
      sounds.push("dash");
      pushEffect(state, {
        kind: "dash",
        x: player.x + player.width / 2,
        y: player.y + player.height / 2,
        radius: 10,
        color: "#cbd5e1",
        ttl: 0.18,
        maxTtl: 0.18,
      });
    }
  }

  // Movement (dash overrides walk velocity briefly)
  const moveDx =
    player.dashTimer > 0 ? player.dashVx * dt : vx * PLAYER_WALK_SPEED * dt;
  const moveDy =
    player.dashTimer > 0 ? player.dashVy * dt : vy * PLAYER_WALK_SPEED * dt;

  if (moveDx !== 0 || moveDy !== 0) {
    const moved = moveWithWallSlide(
      currentMap,
      player.x,
      player.y,
      player.width,
      player.height,
      moveDx,
      moveDy,
    );
    player.x = moved.x;
    player.y = moved.y;
  }

  // Basic Sword Slash (J - 0 Mana)
  if (input.attackPressed && player.swingCooldown <= 0) {
    const slash = performBasicSwordAttack(player.mana);
    player.mana = slash.nextMana;
    player.swingTimer = PLAYER_SWING_DURATION_SECONDS;
    player.swingCooldown = BASIC_ATTACK_COOLDOWN_SECONDS;
    sounds.push("slash");

    const [fx, fy] = FACING_VECTORS[player.facing];
    pushEffect(state, {
      kind: "slash",
      x: player.x + player.width / 2 + fx * 14,
      y: player.y + player.height / 2 + fy * 14,
      radius: 12,
      color: "#fef08a",
      ttl: 0.16,
      maxTtl: 0.16,
    });
  }

  // Pathway Skill (K - 16-20 Mana)
  if (input.skillPressed && player.skillCooldown <= 0) {
    const cast = tryCastPathwaySkill(player.pathway, player.mana);
    if (cast.ok && cast.skill) {
      player.mana = cast.nextMana;
      player.skillCooldown = cast.skill.cooldownSeconds;
      sounds.push(getSkillSound(cast.skill.pathway));

      const [fx, fy] = FACING_VECTORS[player.facing];
      const stats = computeEffectiveStats({
        baseAtk: player.baseAtk,
        baseDef: player.baseDef,
        maxHp: player.maxHp,
        maxMana: player.maxMana,
        playerPathway: player.pathway,
      });
      const damage = calculateDamage({
        rawAtk: stats.totalAtk,
        targetDef: 0,
        skillMultiplier: cast.skill.damageMultiplier,
      });

      state.projectiles.push({
        id: state.nextEntityId,
        pathway: cast.skill.pathway,
        spriteKey: cast.skill.spriteKey,
        x: player.x + player.width / 2 - 8 + fx * 10,
        y: player.y + player.height / 2 - 8 + fy * 10,
        vx: fx * cast.skill.projectileSpeed,
        vy: fy * cast.skill.projectileSpeed,
        distanceTraveled: 0,
        maxRange: cast.skill.rangePx,
        damage,
        explosionRadiusPx: cast.skill.explosionRadiusPx,
        piercing: cast.skill.piercing,
      });
      state.nextEntityId += 1;
    }
  }

  // Advance projectiles & trigger impact effects on walls or max range
  const survivingProjectiles: SkillProjectile[] = [];
  for (const proj of state.projectiles) {
    const stepX = proj.vx * dt;
    const stepY = proj.vy * dt;
    const nextX = proj.x + stepX;
    const nextY = proj.y + stepY;
    const traveled = proj.distanceTraveled + Math.hypot(stepX, stepY);

    const hitsWall = !isRectWalkable(currentMap, nextX + 3, nextY + 3, 10, 10);
    const expired = traveled >= proj.maxRange;

    if (hitsWall || expired) {
      if (proj.pathway === "FLAMUS") {
        pushEffect(state, {
          kind: "explosion",
          x: proj.x + 8,
          y: proj.y + 8,
          radius: proj.explosionRadiusPx,
          color: getSkillColor(proj.pathway),
          ttl: 0.28,
          maxTtl: 0.28,
        });
      } else if (proj.pathway === "BLOOMUS") {
        pushEffect(state, {
          kind: "roots",
          x: proj.x + 8,
          y: proj.y + 8,
          radius: proj.explosionRadiusPx,
          color: getSkillColor(proj.pathway),
          ttl: 0.45,
          maxTtl: 0.45,
        });
      }
      continue;
    }

    survivingProjectiles.push({
      ...proj,
      x: nextX,
      y: nextY,
      distanceTraveled: traveled,
    });
  }
  state.projectiles = survivingProjectiles;

  // Coin pickups
  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const remainingCoins: DroppedCoin[] = [];
  for (const coin of state.coins) {
    const dist = Math.hypot(
      playerCenterX - (coin.x + 8),
      playerCenterY - (coin.y + 8),
    );
    if (dist <= 16) {
      player.coin += coin.amount;
      pickedCoins += coin.amount;
      sounds.push("coin");
      pushEffect(state, {
        kind: "text",
        x: coin.x + 8,
        y: coin.y,
        radius: 0,
        color: "#fde047",
        ttl: 0.7,
        maxTtl: 0.7,
        text: `+${coin.amount} Coin`,
      });
    } else {
      remainingCoins.push({ ...coin, age: coin.age + dt });
    }
  }
  state.coins = remainingCoins;

  // Map portal traversal
  if (player.portalCooldown <= 0) {
    const portal = findPortalAtRect(
      currentMap,
      player.x,
      player.y,
      player.width,
      player.height,
    );
    if (portal) {
      const dest = resolvePortalDestination(state.world, portal);
      if (dest) {
        state.currentMapId = dest.targetMap.id;
        player.x = dest.x;
        player.y = dest.y;
        player.dashTimer = 0;
        player.portalCooldown = PORTAL_COOLDOWN_SECONDS;
        state.projectiles = [];
        state.coins = [];
        mapChangedTo = dest.targetMap.id;
      }
    }
  }

  return {
    sounds,
    pickedCoins,
    mapChangedTo,
  };
}
