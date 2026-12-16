import type { MonsterCategory, PathwayType } from "@/generated/prisma/enums";
import type { SpriteKey } from "@/lib/game/assets/manifest";
import {
  getNextDashSound,
  getNextSlashSound,
  type SoundEffectKey,
} from "@/lib/game/audio/sound-engine";
import {
  buildMonsterTemplateLookup,
  type EnemyProjectile,
  type MonsterInstance,
  type MonsterTemplate,
  type MonsterTemplateInput,
  applyMonsterCrowdControl,
  spawnMonstersForMap,
  stepMonstersAndBosses,
  type TelegraphZone,
} from "@/lib/game/engine/monster-ai";
import {
  findPortalAtRect,
  isRectWalkable,
  moveRectWithWallSlide,
  resolvePortalDestination,
} from "@/lib/game/maps/ldtk-loader";
import type { ParsedGameMap, ParsedWorldMaps } from "@/lib/game/maps/ldtk-types";
import {
  type ActivePathway,
  applyExpGain,
  BASIC_ATTACK_COOLDOWN_SECONDS,
  calculateDamage,
  computeEffectiveStats,
  DASH_COOLDOWN_SECONDS,
  getElementalSynergyMultiplier,
  getPathwaySkill,
  performBasicSwordAttack,
  regenerateMana,
  rollMonsterLoot,
  tryCastPathwaySkill,
  tryDash,
} from "@/lib/game/mechanics";
import { MAP_IDS } from "@/lib/game/seed-catalog";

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
  weaponAtkBonus: number;
  weaponDefBonus: number;
  armorDefBonus: number;
  weaponInfusedPathway: PathwayType;
  coin: number;
  isWorldPurified: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  facing: FacingDirection;
  facingX: 1 | -1;
  isMoving: boolean;
  attackComboStep: 0 | 1;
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
  knockbackPx: number;
  slowFactor: number;
  slowDurationSeconds: number;
  hitMonsterIds: number[];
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
  kind: "slash" | "explosion" | "boss-explosion" | "roots" | "dash" | "text" | "death";
  x: number;
  y: number;
  radius: number;
  color: string;
  ttl: number;
  maxTtl: number;
  text?: string;
  spriteKey?: SpriteKey;
  facingX?: 1 | -1;
}

export interface DefeatedMonsterEvent {
  slug: string;
  name: string;
  category: MonsterCategory;
  isBoss: boolean;
  expReward: number;
  droppedItemSlug: string | null;
}

export interface WorldSimulationState {
  world: ParsedWorldMaps;
  currentMapId: string;
  monsterTemplates: Readonly<Record<string, MonsterTemplate>>;
  player: PlayerSimulationState;
  monsters: MonsterInstance[];
  enemyProjectiles: EnemyProjectile[];
  telegraphs: TelegraphZone[];
  projectiles: SkillProjectile[];
  coins: DroppedCoin[];
  effects: VisualEffect[];
  elapsedTime: number;
  nextEntityId: number;
  slashSoundIndex: number;
  dashSoundIndex: number;
}

export interface SimulationStepResult {
  sounds: SoundEffectKey[];
  pickedCoins: number;
  mapChangedTo: string | null;
  defeatedMonsters: DefeatedMonsterEvent[];
  expEarned: number;
  levelsGained: number;
  playerDied: boolean;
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
  weaponAtkBonus?: number;
  weaponDefBonus?: number;
  armorDefBonus?: number;
  weaponInfusedPathway?: PathwayType;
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
  monsterDefinitions?: readonly MonsterTemplateInput[],
): WorldSimulationState {
  const spawn = resolveInitialSpawn(
    world,
    initialPlayer.currentMap,
    initialPlayer.posX,
    initialPlayer.posY,
  );
  const monsterTemplates = buildMonsterTemplateLookup(monsterDefinitions);
  const initialSpawn = spawnMonstersForMap(spawn.map, monsterTemplates, 1);

  return {
    world,
    currentMapId: spawn.map.id,
    monsterTemplates,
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
      weaponAtkBonus: initialPlayer.weaponAtkBonus ?? 0,
      weaponDefBonus: initialPlayer.weaponDefBonus ?? 0,
      armorDefBonus: initialPlayer.armorDefBonus ?? 0,
      weaponInfusedPathway: initialPlayer.weaponInfusedPathway ?? "NONE",
      coin: initialPlayer.coin,
      isWorldPurified: initialPlayer.isWorldPurified,
      x: spawn.x,
      y: spawn.y,
      width: PLAYER_HITBOX_SIZE,
      height: PLAYER_HITBOX_SIZE,
      facing: "down",
      facingX: 1,
      isMoving: false,
      attackComboStep: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashVx: 0,
      dashVy: 0,
      swingTimer: 0,
      swingCooldown: 0,
      skillCooldown: 0,
      portalCooldown: 0,
    },
    monsters: initialSpawn.monsters,
    enemyProjectiles: [],
    telegraphs: [],
    projectiles: [],
    coins: [],
    effects: [],
    elapsedTime: 0,
    nextEntityId: initialSpawn.nextEntityId,
    slashSoundIndex: 0,
    dashSoundIndex: 0,
  };
}

/**
 * Respawns all monsters for the current active map (used on area transition or revive).
 */
export function respawnMonstersForCurrentMap(state: WorldSimulationState): void {
  const map = state.world.mapsById[state.currentMapId];
  if (!map) {
    state.monsters = [];
    state.enemyProjectiles = [];
    state.telegraphs = [];
    return;
  }
  const spawned = spawnMonstersForMap(map, state.monsterTemplates, state.nextEntityId);
  state.monsters = spawned.monsters;
  state.nextEntityId = spawned.nextEntityId;
  state.enemyProjectiles = [];
  state.telegraphs = [];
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
  return moveRectWithWallSlide(map, x, y, width, height, dx, dy);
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

function getPlayerCombatStats(player: PlayerSimulationState) {
  return computeEffectiveStats({
    baseAtk: player.baseAtk,
    baseDef: player.baseDef,
    maxHp: player.maxHp,
    maxMana: player.maxMana,
    weaponAtkBonus: player.weaponAtkBonus,
    weaponDefBonus: player.weaponDefBonus,
    armorDefBonus: player.armorDefBonus,
    weaponInfusedPathway: player.weaponInfusedPathway,
    playerPathway: player.pathway,
  });
}

function applyDamageToMonster(
  state: WorldSimulationState,
  monster: MonsterInstance,
  rawAtk: number,
  skillMultiplier: number,
  knockbackPx: number,
  slowFactor: number,
  slowDurationSeconds: number,
  sourceX: number,
  sourceY: number,
  sounds: SoundEffectKey[],
  defeatedMonsters: DefeatedMonsterEvent[],
): { expAwarded: number; levelsGained: number } {
  if (monster.hp <= 0) {
    return { expAwarded: 0, levelsGained: 0 };
  }

  const player = state.player;
  const elementalMultiplier = getElementalSynergyMultiplier(
    player.pathway,
    player.weaponInfusedPathway,
    monster.category,
  );
  const damage = calculateDamage({
    rawAtk,
    targetDef: monster.def,
    skillMultiplier,
    elementalMultiplier,
  });

  monster.hp = Math.max(0, monster.hp - damage);
  monster.hitFlashTimer = 0.14;

  const monsterCenterX = monster.x + monster.width / 2;
  const monsterCenterY = monster.y + monster.height / 2;
  applyMonsterCrowdControl(
    monster,
    monsterCenterX - sourceX,
    monsterCenterY - sourceY,
    knockbackPx,
    slowFactor,
    slowDurationSeconds,
  );

  sounds.push("hit");
  pushEffect(state, {
    kind: "text",
    x: monsterCenterX,
    y: monster.y - 4,
    radius: 0,
    color: "#fca5a5",
    ttl: 0.55,
    maxTtl: 0.55,
    text: `-${damage}`,
  });

  if (monster.hp > 0) {
    return { expAwarded: 0, levelsGained: 0 };
  }

  pushEffect(state, {
    kind: "death",
    x: monster.x,
    y: monster.y,
    radius: monster.width,
    color: "#a855f7",
    ttl: 0.48,
    maxTtl: 0.48,
    spriteKey: monster.spriteKey,
    facingX: monster.facingX,
  });

  if (monster.isBoss) {
    pushEffect(state, {
      kind: "boss-explosion",
      x: monsterCenterX,
      y: monsterCenterY,
      radius: 56,
      color: "#f59e0b",
      ttl: 0.65,
      maxTtl: 0.65,
    });
  }

  const loot = rollMonsterLoot(monster);
  if (loot.coins > 0) {
    spawnCoinDrop(state, monsterCenterX - 8, monsterCenterY - 8, loot.coins);
  }

  defeatedMonsters.push({
    slug: monster.slug,
    name: monster.name,
    category: monster.category,
    isBoss: monster.isBoss,
    expReward: monster.expReward,
    droppedItemSlug: loot.droppedItemSlug,
  });

  const levelResult = applyExpGain(
    {
      level: player.level,
      exp: player.exp,
      hp: player.hp,
      maxHp: player.maxHp,
      mana: player.mana,
      maxMana: player.maxMana,
      baseAtk: player.baseAtk,
      baseDef: player.baseDef,
    },
    monster.expReward,
  );

  player.level = levelResult.level;
  player.exp = levelResult.exp;
  player.hp = levelResult.hp;
  player.maxHp = levelResult.maxHp;
  player.mana = levelResult.mana;
  player.maxMana = levelResult.maxMana;
  player.baseAtk = levelResult.baseAtk;
  player.baseDef = levelResult.baseDef;

  if (levelResult.levelsGained > 0) {
    sounds.push("level-up");
    pushEffect(state, {
      kind: "text",
      x: player.x + player.width / 2,
      y: player.y - 12,
      radius: 0,
      color: "#fde047",
      ttl: 1.1,
      maxTtl: 1.1,
      text: `LEVEL ${player.level}!`,
    });
  }

  return {
    expAwarded: monster.expReward,
    levelsGained: levelResult.levelsGained,
  };
}

function triggerProjectileImpact(
  state: WorldSimulationState,
  proj: SkillProjectile,
  rawAtk: number,
  sounds: SoundEffectKey[],
  defeatedMonsters: DefeatedMonsterEvent[],
): { expEarned: number; levelsGained: number } {
  const impactX = proj.x + 8;
  const impactY = proj.y + 8;
  let expEarned = 0;
  let levelsGained = 0;

  if (proj.pathway === "FLAMUS") {
    pushEffect(state, {
      kind: "explosion",
      x: impactX,
      y: impactY,
      radius: proj.explosionRadiusPx,
      color: getSkillColor(proj.pathway),
      ttl: 0.28,
      maxTtl: 0.28,
    });

    const spec = getPathwaySkill("FLAMUS");
    const multiplier = spec?.damageMultiplier ?? 1.85;
    for (const monster of state.monsters) {
      if (monster.hp <= 0) continue;
      const mx = monster.x + monster.width / 2;
      const my = monster.y + monster.height / 2;
      if (Math.hypot(mx - impactX, my - impactY) <= proj.explosionRadiusPx + monster.width * 0.5) {
        const res = applyDamageToMonster(
          state,
          monster,
          rawAtk,
          multiplier,
          proj.knockbackPx,
          1,
          0,
          impactX,
          impactY,
          sounds,
          defeatedMonsters,
        );
        expEarned += res.expAwarded;
        levelsGained += res.levelsGained;
      }
    }
  } else if (proj.pathway === "BLOOMUS") {
    pushEffect(state, {
      kind: "roots",
      x: impactX,
      y: impactY,
      radius: proj.explosionRadiusPx,
      color: getSkillColor(proj.pathway),
      ttl: 0.45,
      maxTtl: 0.45,
    });

    const spec = getPathwaySkill("BLOOMUS");
    const multiplier = spec?.damageMultiplier ?? 1.4;
    for (const monster of state.monsters) {
      if (monster.hp <= 0) continue;
      const mx = monster.x + monster.width / 2;
      const my = monster.y + monster.height / 2;
      if (Math.hypot(mx - impactX, my - impactY) <= proj.explosionRadiusPx + monster.width * 0.5) {
        const res = applyDamageToMonster(
          state,
          monster,
          rawAtk,
          multiplier,
          proj.knockbackPx,
          proj.slowFactor,
          proj.slowDurationSeconds,
          impactX,
          impactY,
          sounds,
          defeatedMonsters,
        );
        expEarned += res.expAwarded;
        levelsGained += res.levelsGained;
      }
    }
  }

  return { expEarned, levelsGained };
}

/**
 * Advances the 2D world simulation by `deltaSeconds` (clamped for stability).
 * Handles WASD movement, wall sliding, Space dash, J sword slash, K Pathway skill,
 * passive Mana regeneration, Monster/Boss AI & combat, Coin pickup, and MapPortal transitions.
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
  const defeatedMonsters: DefeatedMonsterEvent[] = [];
  let expEarned = 0;
  let levelsGained = 0;
  let playerDied = false;

  // Always tick active visual effects
  state.effects = state.effects
    .map((effect) => ({ ...effect, ttl: effect.ttl - dt }))
    .filter((effect) => effect.ttl > 0);

  const player = state.player;
  if (player.hp <= 0) {
    player.isMoving = false;
    return {
      sounds,
      pickedCoins,
      mapChangedTo,
      defeatedMonsters,
      expEarned,
      levelsGained,
      playerDied,
    };
  }

  const currentMap = state.world.mapsById[state.currentMapId];
  if (!currentMap) {
    player.isMoving = false;
    return {
      sounds,
      pickedCoins,
      mapChangedTo,
      defeatedMonsters,
      expEarned,
      levelsGained,
      playerDied,
    };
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
  if (input.left && !input.right) {
    player.facingX = -1;
  } else if (input.right && !input.left) {
    player.facingX = 1;
  }

  const combatStats = getPlayerCombatStats(player);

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
      const nextDash = getNextDashSound(state.dashSoundIndex);
      state.dashSoundIndex = nextDash.nextIndex;
      sounds.push(nextDash.sound);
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
    player.isMoving = true;
  } else {
    player.isMoving = false;
  }

  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;

  // Basic Sword Slash (J - 0 Mana)
  if (input.attackPressed && player.swingCooldown <= 0) {
    const slash = performBasicSwordAttack(player.mana);
    player.mana = slash.nextMana;
    player.swingTimer = PLAYER_SWING_DURATION_SECONDS;
    player.swingCooldown = BASIC_ATTACK_COOLDOWN_SECONDS;
    player.attackComboStep = player.attackComboStep === 0 ? 1 : 0;
    const nextSlash = getNextSlashSound(state.slashSoundIndex);
    state.slashSoundIndex = nextSlash.nextIndex;
    sounds.push(nextSlash.sound);

    const [fx, fy] = FACING_VECTORS[player.facing];
    const slashCenterX = playerCenterX + fx * 15;
    const slashCenterY = playerCenterY + fy * 15;
    pushEffect(state, {
      kind: "slash",
      x: slashCenterX,
      y: slashCenterY,
      radius: 12,
      color: "#fef08a",
      ttl: 0.16,
      maxTtl: 0.16,
    });

    for (const monster of state.monsters) {
      if (monster.hp <= 0) continue;
      const mx = monster.x + monster.width / 2;
      const my = monster.y + monster.height / 2;
      const hitReach = 18 + monster.width * 0.5;
      if (Math.hypot(mx - slashCenterX, my - slashCenterY) <= hitReach) {
        const res = applyDamageToMonster(
          state,
          monster,
          combatStats.totalAtk,
          1,
          16,
          1,
          0,
          playerCenterX,
          playerCenterY,
          sounds,
          defeatedMonsters,
        );
        expEarned += res.expAwarded;
        levelsGained += res.levelsGained;
      }
    }
  }

  // Pathway Skill (K - 16-20 Mana)
  if (input.skillPressed && player.skillCooldown <= 0) {
    const cast = tryCastPathwaySkill(player.pathway, player.mana);
    if (cast.ok && cast.skill) {
      player.mana = cast.nextMana;
      player.skillCooldown = cast.skill.cooldownSeconds;
      sounds.push(getSkillSound(cast.skill.pathway));

      const [fx, fy] = FACING_VECTORS[player.facing];
      const damage = calculateDamage({
        rawAtk: combatStats.totalAtk,
        targetDef: 0,
        skillMultiplier: cast.skill.damageMultiplier,
      });

      state.projectiles.push({
        id: state.nextEntityId,
        pathway: cast.skill.pathway,
        spriteKey: cast.skill.spriteKey,
        x: playerCenterX - 8 + fx * 10,
        y: playerCenterY - 8 + fy * 10,
        vx: fx * cast.skill.projectileSpeed,
        vy: fy * cast.skill.projectileSpeed,
        distanceTraveled: 0,
        maxRange: cast.skill.rangePx,
        damage,
        explosionRadiusPx: cast.skill.explosionRadiusPx,
        piercing: cast.skill.piercing,
        knockbackPx: cast.skill.knockbackPx,
        slowFactor: cast.skill.slowFactor,
        slowDurationSeconds: cast.skill.slowDurationSeconds,
        hitMonsterIds: [],
      });
      state.nextEntityId += 1;
    }
  }

  // Advance player Pathway projectiles & resolve monster hits / wall impacts
  const survivingProjectiles: SkillProjectile[] = [];
  for (const proj of state.projectiles) {
    const stepX = proj.vx * dt;
    const stepY = proj.vy * dt;
    const nextX = proj.x + stepX;
    const nextY = proj.y + stepY;
    const traveled = proj.distanceTraveled + Math.hypot(stepX, stepY);

    const projCenterX = nextX + 8;
    const projCenterY = nextY + 8;

    let collidedMonster: MonsterInstance | null = null;
    for (const monster of state.monsters) {
      if (monster.hp <= 0) continue;
      if (proj.hitMonsterIds.includes(monster.id)) continue;

      const mx = monster.x + monster.width / 2;
      const my = monster.y + monster.height / 2;
      if (Math.hypot(mx - projCenterX, my - projCenterY) <= 8 + monster.width * 0.5) {
        if (proj.piercing) {
          proj.hitMonsterIds.push(monster.id);
          const spec = getPathwaySkill(proj.pathway);
          const res = applyDamageToMonster(
            state,
            monster,
            combatStats.totalAtk,
            spec?.damageMultiplier ?? 1.5,
            proj.knockbackPx,
            proj.slowFactor,
            proj.slowDurationSeconds,
            projCenterX - proj.vx * 0.05,
            projCenterY - proj.vy * 0.05,
            sounds,
            defeatedMonsters,
          );
          expEarned += res.expAwarded;
          levelsGained += res.levelsGained;
        } else {
          collidedMonster = monster;
          break;
        }
      }
    }

    const hitsWall = !isRectWalkable(currentMap, nextX + 3, nextY + 3, 10, 10);
    const expired = traveled >= proj.maxRange;

    if (collidedMonster || hitsWall || expired) {
      const impactRes = triggerProjectileImpact(
        state,
        { ...proj, x: nextX, y: nextY },
        combatStats.totalAtk,
        sounds,
        defeatedMonsters,
      );
      expEarned += impactRes.expEarned;
      levelsGained += impactRes.levelsGained;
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

  // Prune defeated monsters before AI step
  state.monsters = state.monsters.filter((m) => m.hp > 0);

  // Advance Monster & Boss AI
  const aiResult = stepMonstersAndBosses({
    map: currentMap,
    monsters: state.monsters,
    enemyProjectiles: state.enemyProjectiles,
    telegraphs: state.telegraphs,
    templates: state.monsterTemplates,
    playerCenterX,
    playerCenterY,
    playerDef: combatStats.totalDef,
    dt,
    nextEntityId: state.nextEntityId,
    slashSoundIndex: state.slashSoundIndex,
  });
  state.nextEntityId = aiResult.nextEntityId;
  state.slashSoundIndex = aiResult.nextSlashSoundIndex;

  for (const slam of aiResult.slamDetonations) {
    sounds.push("hit");
    pushEffect(state, {
      kind: "explosion",
      x: slam.x,
      y: slam.y,
      radius: slam.radius,
      color: "#ef4444",
      ttl: 0.35,
      maxTtl: 0.35,
    });
  }

  for (const dashPos of aiResult.dashCastPositions) {
    sounds.push("dash");
    pushEffect(state, {
      kind: "dash",
      x: dashPos.x,
      y: dashPos.y,
      radius: 18,
      color: "#c084fc",
      ttl: 0.25,
      maxTtl: 0.25,
    });
  }

  if (aiResult.playerHitOccurred && aiResult.playerDamageTaken > 0) {
    player.hp = Math.max(0, player.hp - aiResult.playerDamageTaken);
    if (aiResult.playerHitSounds.length > 0) {
      sounds.push(...aiResult.playerHitSounds);
    } else {
      sounds.push("hit");
    }
    pushEffect(state, {
      kind: "text",
      x: playerCenterX,
      y: player.y - 6,
      radius: 0,
      color: "#ef4444",
      ttl: 0.65,
      maxTtl: 0.65,
      text: `-${aiResult.playerDamageTaken}`,
    });

    if (aiResult.playerHitKnockbackX !== 0 || aiResult.playerHitKnockbackY !== 0) {
      const nudged = moveWithWallSlide(
        currentMap,
        player.x,
        player.y,
        player.width,
        player.height,
        aiResult.playerHitKnockbackX,
        aiResult.playerHitKnockbackY,
      );
      player.x = nudged.x;
      player.y = nudged.y;
    }

    if (player.hp <= 0) {
      sounds.push("death");
      playerDied = true;
    }
  }

  // Coin pickups
  const postMoveCenterX = player.x + player.width / 2;
  const postMoveCenterY = player.y + player.height / 2;
  const remainingCoins: DroppedCoin[] = [];
  for (const coin of state.coins) {
    const dist = Math.hypot(
      postMoveCenterX - (coin.x + 8),
      postMoveCenterY - (coin.y + 8),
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

  // Map portal traversal (auto-respawns monsters in target zone for leveling)
  if (player.hp > 0 && player.portalCooldown <= 0) {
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
        if (dest.targetMap.id === MAP_IDS.SHIVERING_CANDLE) {
          player.hp = player.maxHp;
          player.mana = player.maxMana;
        }
        respawnMonstersForCurrentMap(state);
        mapChangedTo = dest.targetMap.id;
      }
    }
  }

  return {
    sounds,
    pickedCoins,
    mapChangedTo,
    defeatedMonsters,
    expEarned,
    levelsGained,
    playerDied,
  };
}
