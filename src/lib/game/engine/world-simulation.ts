import type { MonsterCategory, PathwayType } from "@/generated/prisma/enums";
import type { SpriteKey } from "@/lib/game/assets/manifest";
import {
  getNextDashSound,
  getNextSlashSound,
  type SoundEffectKey,
} from "@/lib/game/audio/sound-engine";
import {
  applyMonsterBurn,
  applyMonsterCrowdControl,
  buildMonsterTemplateLookup,
  createMonsterInstance,
  type EnemyProjectile,
  type MonsterInstance,
  type MonsterTemplate,
  type MonsterTemplateInput,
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
  DEFAULT_PATHWAY_CATALOG,
  getElementalSynergyMultiplier,
  type PathwayCatalogMap,
  type PathwaySkillSlot,
  type PathwaySkillSpec,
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
export const MONSTER_RESPAWN_SECONDS = 25;

export interface SimulationInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  dashPressed: boolean;
  attackPressed: boolean;
  skillPressed: boolean;
  skill2Pressed?: boolean;
  skill3Pressed?: boolean;
}

export interface ActiveSkillCast {
  slotNumber: PathwaySkillSlot;
  skill: PathwaySkillSpec;
  remaining: number;
  duration: number;
  facing: FacingDirection;
}

export interface WhirlpoolBuffState {
  remaining: number;
  duration: number;
  tickTimer: number;
  tickInterval: number;
  ticksRemaining: number;
  radiusPx: number;
  pullStrength: number;
  damageMultiplier: number;
  slowFactor: number;
  slowDurationSeconds: number;
  angle: number;
}

export interface RegenBuffState {
  remaining: number;
  duration: number;
  tickTimer: number;
  tickInterval: number;
  ticksRemaining: number;
  radiusPx: number;
  hpRestorePerTick: number;
  manaRestorePerTick: number;
}

export interface FlameCloakBuffState {
  remaining: number;
  duration: number;
  tickTimer: number;
  tickInterval: number;
  ticksRemaining: number;
  radiusPx: number;
  damageMultiplier: number;
  burnDamageMultiplier: number;
  burnDurationSeconds: number;
  skillDamageBoostMultiplier: number;
}

export interface WaterGlideBuffState {
  remaining: number;
  duration: number;
  radiusPx: number;
  speedMultiplier: number;
  wakeTimer: number;
}

export interface ThornBarrageBuffState {
  remaining: number;
  duration: number;
  tickTimer: number;
  tickInterval: number;
  ticksRemaining: number;
  projectileSpeed: number;
  rangePx: number;
  radiusPx: number;
  damageMultiplier: number;
  knockbackPx: number;
  slowFactor: number;
  slowDurationSeconds: number;
  projectileCount: number;
  volleyIndex: number;
}

export interface ActivePlayerBuffs {
  whirlpool: WhirlpoolBuffState | null;
  regen: RegenBuffState | null;
  flameCloak: FlameCloakBuffState | null;
  waterGlide: WaterGlideBuffState | null;
  thornBarrage: ThornBarrageBuffState | null;
}

export function createEmptyActiveBuffs(): ActivePlayerBuffs {
  return {
    whirlpool: null,
    regen: null,
    flameCloak: null,
    waterGlide: null,
    thornBarrage: null,
  };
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
  skillCooldowns: [number, number, number];
  skillMaxCooldowns: [number, number, number];
  activeCast: ActiveSkillCast | null;
  activeBuffs: ActivePlayerBuffs;
  portalCooldown: number;
}

export interface SkillProjectile {
  id: number;
  pathway: ActivePathway;
  slotNumber: PathwaySkillSlot;
  kind: "energy-slash" | "fireball" | "thorn";
  spriteKey: "skill-first-flame" | "skill-high-flow" | "skill-seed-grow";
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radiusPx: number;
  distanceTraveled: number;
  maxRange: number;
  damage: number;
  damageMultiplier: number;
  explosionRadiusPx: number;
  piercing: boolean;
  knockbackPx: number;
  launchDurationSeconds: number;
  slowFactor: number;
  slowDurationSeconds: number;
  burnDamageMultiplier: number;
  burnDurationSeconds: number;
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
  kind:
    | "slash"
    | "explosion"
    | "fireball-explosion"
    | "boss-explosion"
    | "slime-slam-explosion"
    | "roots"
    | "dash"
    | "water-wake"
    | "text"
    | "death";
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

export interface PendingMonsterRespawn {
  slug: string;
  homeX: number;
  homeY: number;
  patrolRadiusPx: number;
  patrolAngle: number;
  remainingSeconds: number;
}

export interface WorldSimulationState {
  world: ParsedWorldMaps;
  currentMapId: string;
  monsterTemplates: Readonly<Record<string, MonsterTemplate>>;
  pathwayCatalog: PathwayCatalogMap;
  suppressEastMonsters: boolean;
  unlockedMapIds: ReadonlySet<string> | null;
  player: PlayerSimulationState;
  monsters: MonsterInstance[];
  pendingMonsterRespawns: PendingMonsterRespawn[];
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

export interface CreateWorldSimulationOptions {
  suppressEastMonsters?: boolean;
  unlockedMapIds?: ReadonlySet<string> | readonly string[] | null;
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
 * Returns whether monsters and bosses are currently removed from `mapId` (e.g. `east_late_night` before `MQ1` is turned in).
 */
export function isMapMonstersSuppressed(
  state: Pick<WorldSimulationState, "suppressEastMonsters">,
  mapId: string,
): boolean {
  return state.suppressEastMonsters && mapId === MAP_IDS.EAST_LATE_NIGHT;
}

function clearActiveMapMonsters(state: WorldSimulationState): void {
  state.monsters = [];
  state.pendingMonsterRespawns = [];
  state.enemyProjectiles = [];
  state.telegraphs = [];
}

function normalizeUnlockedMapIds(
  unlockedMapIds?: ReadonlySet<string> | readonly string[] | null,
): ReadonlySet<string> | null {
  if (!unlockedMapIds) {
    return null;
  }
  const set = new Set<string>(unlockedMapIds);
  set.add(MAP_IDS.SHIVERING_CANDLE);
  return set;
}

/**
 * Returns whether the player is permitted to travel to `targetMapId` via a MapPortal.
 * `shivering_candle` is always open, and `null` disables quest-gating (used in standalone tests).
 */
export function isMapUnlockedForSimulation(
  state: Pick<WorldSimulationState, "unlockedMapIds">,
  targetMapId: string,
): boolean {
  if (state.unlockedMapIds === null) {
    return true;
  }
  if (targetMapId === MAP_IDS.SHIVERING_CANDLE) {
    return true;
  }
  return state.unlockedMapIds.has(targetMapId);
}

/**
 * Updates the set of quest-unlocked maps in an active simulation.
 */
export function setUnlockedMapIds(
  state: WorldSimulationState,
  unlockedMapIds?: ReadonlySet<string> | readonly string[] | null,
): void {
  state.unlockedMapIds = normalizeUnlockedMapIds(unlockedMapIds);
}

/**
 * Initializes the 2D simulation state from persisted SaveSlot fields and parsed LDtk world maps.
 */
export function createWorldSimulation(
  world: ParsedWorldMaps,
  initialPlayer: InitialSimulationPlayer,
  monsterDefinitions?: readonly MonsterTemplateInput[],
  pathwayCatalog: PathwayCatalogMap = DEFAULT_PATHWAY_CATALOG,
  options?: CreateWorldSimulationOptions,
): WorldSimulationState {
  const spawn = resolveInitialSpawn(
    world,
    initialPlayer.currentMap,
    initialPlayer.posX,
    initialPlayer.posY,
  );
  const monsterTemplates = buildMonsterTemplateLookup(monsterDefinitions);
  const suppressEastMonsters = Boolean(options?.suppressEastMonsters);
  const unlockedMapIds = normalizeUnlockedMapIds(options?.unlockedMapIds);
  const initialSpawn =
    suppressEastMonsters && spawn.map.id === MAP_IDS.EAST_LATE_NIGHT
      ? { monsters: [], nextEntityId: 1 }
      : spawnMonstersForMap(spawn.map, monsterTemplates, 1);

  return {
    world,
    currentMapId: spawn.map.id,
    monsterTemplates,
    pathwayCatalog,
    suppressEastMonsters,
    unlockedMapIds,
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
      skillCooldowns: [0, 0, 0],
      skillMaxCooldowns: [0, 0, 0],
      activeCast: null,
      activeBuffs: createEmptyActiveBuffs(),
      portalCooldown: 0,
    },
    monsters: initialSpawn.monsters,
    pendingMonsterRespawns: [],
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
 * Leaves the map completely empty when its monsters are suppressed (e.g. `east_late_night` during `MQ1`).
 */
export function respawnMonstersForCurrentMap(state: WorldSimulationState): void {
  const map = state.world.mapsById[state.currentMapId];
  if (!map || isMapMonstersSuppressed(state, state.currentMapId)) {
    clearActiveMapMonsters(state);
    return;
  }
  const spawned = spawnMonstersForMap(map, state.monsterTemplates, state.nextEntityId);
  state.monsters = spawned.monsters;
  state.pendingMonsterRespawns = [];
  state.nextEntityId = spawned.nextEntityId;
  state.enemyProjectiles = [];
  state.telegraphs = [];
}

/**
 * Updates whether `east_late_night` monsters and boss are removed from the simulation.
 * Immediately clears active entities or spawns them back when toggled inside `east_late_night`.
 */
export function setEastMonstersSuppressed(
  state: WorldSimulationState,
  suppressed: boolean,
): void {
  if (state.suppressEastMonsters === suppressed) {
    return;
  }
  state.suppressEastMonsters = suppressed;
  if (state.currentMapId !== MAP_IDS.EAST_LATE_NIGHT) {
    return;
  }
  if (suppressed) {
    clearActiveMapMonsters(state);
  } else {
    respawnMonstersForCurrentMap(state);
  }
}

function processPendingMonsterRespawns(
  state: WorldSimulationState,
  dt: number,
): void {
  if (isMapMonstersSuppressed(state, state.currentMapId)) {
    state.pendingMonsterRespawns = [];
    return;
  }
  if (state.pendingMonsterRespawns.length === 0 || dt <= 0) return;

  const remaining: PendingMonsterRespawn[] = [];
  for (const entry of state.pendingMonsterRespawns) {
    const nextRemaining = entry.remainingSeconds - dt;
    if (nextRemaining > 1e-6) {
      remaining.push({ ...entry, remainingSeconds: nextRemaining });
      continue;
    }

    const template = state.monsterTemplates[entry.slug];
    if (!template) continue;

    const respawned = createMonsterInstance(
      state.nextEntityId,
      template,
      entry.homeX,
      entry.homeY,
      entry.patrolRadiusPx,
      entry.patrolAngle,
      false,
    );
    state.nextEntityId += 1;
    state.monsters.push(respawned);

    pushEffect(state, {
      kind: "dash",
      x: respawned.x + respawned.width / 2,
      y: respawned.y + respawned.height / 2,
      radius: 12,
      color: "#c084fc",
      ttl: 0.28,
      maxTtl: 0.28,
    });
  }

  state.pendingMonsterRespawns = remaining;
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

function getSkillSound(
  pathway: ActivePathway,
  slotNumber: PathwaySkillSlot,
): SoundEffectKey {
  if (pathway === "FLAMUS") {
    if (slotNumber === 1) return "skill-flamus-1";
    if (slotNumber === 2) return "skill-flamus-2";
    return "skill-flamus-3";
  }
  if (pathway === "AQUAMUS") {
    if (slotNumber === 1) return "skill-aquamus-1";
    if (slotNumber === 2) return "skill-aquamus-2";
    return "skill-aquamus-3";
  }
  if (slotNumber === 1) return "skill-bloomus-1";
  if (slotNumber === 2) return "skill-bloomus-2";
  return "skill-bloomus-3";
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

function finalizeMonsterDeathIfNeeded(
  state: WorldSimulationState,
  monster: MonsterInstance,
  sounds: SoundEffectKey[],
  defeatedMonsters: DefeatedMonsterEvent[],
): { expAwarded: number; levelsGained: number } {
  if (monster.hp > 0) {
    return { expAwarded: 0, levelsGained: 0 };
  }

  const player = state.player;
  const monsterCenterX = monster.x + monster.width / 2;
  const monsterCenterY = monster.y + monster.height / 2;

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

  if (!monster.isBoss && !monster.isBossMinion) {
    state.pendingMonsterRespawns.push({
      slug: monster.slug,
      homeX: monster.homeX,
      homeY: monster.homeY,
      patrolRadiusPx: monster.patrolRadiusPx,
      patrolAngle: monster.patrolAngle,
      remainingSeconds: MONSTER_RESPAWN_SECONDS,
    });
  }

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
  options?: {
    launchDurationSeconds?: number;
    textColor?: string;
    silentHit?: boolean;
  },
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
    options?.launchDurationSeconds ?? 0,
  );

  if (!options?.silentHit) {
    sounds.push("hit");
  }
  pushEffect(state, {
    kind: "text",
    x: monsterCenterX,
    y: monster.y - 4,
    radius: 0,
    color: options?.textColor ?? "#fca5a5",
    ttl: 0.55,
    maxTtl: 0.55,
    text: `-${damage}`,
  });

  return finalizeMonsterDeathIfNeeded(state, monster, sounds, defeatedMonsters);
}

function applyDirectDamageToMonster(
  state: WorldSimulationState,
  monster: MonsterInstance,
  amount: number,
  textColor: string,
  sounds: SoundEffectKey[],
  defeatedMonsters: DefeatedMonsterEvent[],
): { expAwarded: number; levelsGained: number } {
  if (monster.hp <= 0 || amount <= 0) {
    return { expAwarded: 0, levelsGained: 0 };
  }

  const damage = Math.max(1, Math.round(amount));
  monster.hp = Math.max(0, monster.hp - damage);
  monster.hitFlashTimer = 0.1;

  pushEffect(state, {
    kind: "text",
    x: monster.x + monster.width / 2,
    y: monster.y - 5,
    radius: 0,
    color: textColor,
    ttl: 0.45,
    maxTtl: 0.45,
    text: `-${damage}`,
  });

  return finalizeMonsterDeathIfNeeded(state, monster, sounds, defeatedMonsters);
}

function computeExpectedTickCount(
  durationSeconds: number,
  tickIntervalSeconds: number,
): number {
  if (durationSeconds <= 0) return 0;
  const safeInterval = Math.max(0.15, tickIntervalSeconds);
  return Math.max(1, Math.round(durationSeconds / safeInterval));
}

function getActiveSkillDamageBoost(player: PlayerSimulationState): number {
  const cloak = player.activeBuffs.flameCloak;
  if (!cloak || cloak.remaining <= 0) return 1;
  return Math.max(1, cloak.skillDamageBoostMultiplier);
}

function executePathwaySkill(
  state: WorldSimulationState,
  skill: PathwaySkillSpec,
  facing: FacingDirection,
  rawAtk: number,
  sounds: SoundEffectKey[],
): void {
  const player = state.player;
  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const [fx, fy] = FACING_VECTORS[facing];
  const facingAngle = Math.atan2(fy, fx);
  const boost =
    skill.effectType === "FLAME_CLOAK" ? 1 : getActiveSkillDamageBoost(player);
  const effectiveMultiplier = skill.damageMultiplier * boost;

  sounds.push(getSkillSound(skill.pathway, skill.slotNumber));

  if (skill.effectType === "ENERGY_SLASH") {
    const damage = calculateDamage({
      rawAtk,
      targetDef: 0,
      skillMultiplier: effectiveMultiplier,
    });

    state.projectiles.push({
      id: state.nextEntityId,
      pathway: skill.pathway,
      slotNumber: skill.slotNumber,
      kind: "energy-slash",
      spriteKey: skill.spriteKey,
      x: playerCenterX + fx * 10,
      y: playerCenterY + fy * 10,
      vx: fx * skill.projectileSpeed,
      vy: fy * skill.projectileSpeed,
      angle: facingAngle,
      radiusPx: Math.max(10, skill.radiusPx),
      distanceTraveled: 0,
      maxRange: Math.max(20, skill.rangePx),
      damage,
      damageMultiplier: effectiveMultiplier,
      explosionRadiusPx: 0,
      piercing: true,
      knockbackPx: skill.knockbackPx,
      launchDurationSeconds: skill.launchDurationSeconds,
      slowFactor: skill.slowFactor,
      slowDurationSeconds: skill.slowDurationSeconds,
      burnDamageMultiplier: skill.burnDamageMultiplier,
      burnDurationSeconds: skill.burnDurationSeconds,
      hitMonsterIds: [],
    });
    state.nextEntityId += 1;
    return;
  }

  if (skill.effectType === "FIREBALL_AOE") {
    const blastRadius = Math.max(16, skill.radiusPx || skill.explosionRadiusPx);
    const damage = calculateDamage({
      rawAtk,
      targetDef: 0,
      skillMultiplier: effectiveMultiplier,
    });

    state.projectiles.push({
      id: state.nextEntityId,
      pathway: skill.pathway,
      slotNumber: skill.slotNumber,
      kind: "fireball",
      spriteKey: skill.spriteKey,
      x: playerCenterX + fx * 10,
      y: playerCenterY + fy * 10,
      vx: fx * skill.projectileSpeed,
      vy: fy * skill.projectileSpeed,
      angle: facingAngle,
      radiusPx: 11,
      distanceTraveled: 0,
      maxRange: Math.max(24, skill.rangePx),
      damage,
      damageMultiplier: effectiveMultiplier,
      explosionRadiusPx: blastRadius,
      piercing: false,
      knockbackPx: skill.knockbackPx,
      launchDurationSeconds: skill.launchDurationSeconds,
      slowFactor: 1,
      slowDurationSeconds: 0,
      burnDamageMultiplier: skill.burnDamageMultiplier,
      burnDurationSeconds: skill.burnDurationSeconds,
      hitMonsterIds: [],
    });
    state.nextEntityId += 1;
    return;
  }

  if (skill.effectType === "WHIRLPOOL_AURA") {
    const duration = Math.max(0.5, skill.durationSeconds);
    const tickInterval = Math.max(0.15, skill.tickIntervalSeconds || 0.5);
    player.activeBuffs.whirlpool = {
      remaining: duration,
      duration,
      tickTimer: tickInterval,
      tickInterval,
      ticksRemaining: computeExpectedTickCount(duration, tickInterval),
      radiusPx: Math.max(24, skill.radiusPx),
      pullStrength: Math.max(0, skill.pullStrength),
      damageMultiplier: effectiveMultiplier,
      slowFactor: skill.slowFactor,
      slowDurationSeconds: skill.slowDurationSeconds,
      angle: 0,
    };
    return;
  }

  if (skill.effectType === "REGEN_AURA") {
    const duration = Math.max(0.5, skill.durationSeconds);
    const tickInterval = Math.max(0.15, skill.tickIntervalSeconds || 0.5);
    player.activeBuffs.regen = {
      remaining: duration,
      duration,
      tickTimer: tickInterval,
      tickInterval,
      ticksRemaining: computeExpectedTickCount(duration, tickInterval),
      radiusPx: Math.max(20, skill.radiusPx),
      hpRestorePerTick: Math.max(0, Math.round(skill.hpRestorePerTick)),
      manaRestorePerTick: Math.max(0, Math.round(skill.manaRestorePerTick)),
    };
    return;
  }

  if (skill.effectType === "FLAME_CLOAK") {
    const duration = Math.max(0.5, skill.durationSeconds);
    const tickInterval = Math.max(0.15, skill.tickIntervalSeconds || 0.6);
    player.activeBuffs.flameCloak = {
      remaining: duration,
      duration,
      tickTimer: tickInterval,
      tickInterval,
      ticksRemaining: computeExpectedTickCount(duration, tickInterval),
      radiusPx: Math.max(22, skill.radiusPx),
      damageMultiplier: skill.damageMultiplier,
      burnDamageMultiplier: Math.max(0, skill.burnDamageMultiplier),
      burnDurationSeconds: Math.max(0, skill.burnDurationSeconds),
      skillDamageBoostMultiplier: Math.max(1, skill.skillDamageBoostMultiplier),
    };
    pushEffect(state, {
      kind: "explosion",
      x: playerCenterX,
      y: playerCenterY,
      radius: Math.max(24, skill.radiusPx),
      color: "#ff6b35",
      ttl: 0.3,
      maxTtl: 0.3,
    });
    return;
  }

  if (skill.effectType === "WATER_GLIDE") {
    const duration = Math.max(0.5, skill.durationSeconds);
    player.activeBuffs.waterGlide = {
      remaining: duration,
      duration,
      radiusPx: Math.max(18, skill.radiusPx),
      speedMultiplier: Math.max(1, skill.speedMultiplier),
      wakeTimer: 0,
    };
    return;
  }

  if (skill.effectType === "THORN_BARRAGE") {
    const duration = Math.max(0.5, skill.durationSeconds);
    const tickInterval = Math.max(0.15, skill.tickIntervalSeconds || 0.45);
    player.activeBuffs.thornBarrage = {
      remaining: duration,
      duration,
      tickTimer: 0.01,
      tickInterval,
      ticksRemaining: computeExpectedTickCount(duration, tickInterval),
      projectileSpeed: Math.max(60, skill.projectileSpeed),
      rangePx: Math.max(40, skill.rangePx),
      radiusPx: Math.max(4, skill.radiusPx),
      damageMultiplier: effectiveMultiplier,
      knockbackPx: skill.knockbackPx,
      slowFactor: skill.slowFactor,
      slowDurationSeconds: skill.slowDurationSeconds,
      projectileCount: Math.max(1, Math.min(24, Math.round(skill.projectileCount || 8))),
      volleyIndex: 0,
    };
  }
}

function triggerProjectileImpact(
  state: WorldSimulationState,
  proj: SkillProjectile,
  rawAtk: number,
  sounds: SoundEffectKey[],
  defeatedMonsters: DefeatedMonsterEvent[],
): { expEarned: number; levelsGained: number } {
  const impactX = proj.x;
  const impactY = proj.y;
  let expEarned = 0;
  let levelsGained = 0;

  if (proj.kind === "fireball") {
    const blastRadius = Math.max(16, proj.explosionRadiusPx);
    pushEffect(state, {
      kind: "fireball-explosion",
      x: impactX,
      y: impactY,
      radius: blastRadius,
      color: "#ff6b35",
      ttl: 0.42,
      maxTtl: 0.42,
    });
    sounds.push("skill-flamus");

    for (const monster of state.monsters) {
      if (monster.hp <= 0) continue;
      const mx = monster.x + monster.width / 2;
      const my = monster.y + monster.height / 2;
      if (Math.hypot(mx - impactX, my - impactY) <= blastRadius + monster.width * 0.5) {
        const res = applyDamageToMonster(
          state,
          monster,
          rawAtk,
          proj.damageMultiplier,
          proj.knockbackPx,
          1,
          0,
          impactX,
          impactY,
          sounds,
          defeatedMonsters,
          {
            launchDurationSeconds: proj.launchDurationSeconds,
            textColor: "#fdba74",
          },
        );
        expEarned += res.expAwarded;
        levelsGained += res.levelsGained;
        if (proj.burnDamageMultiplier > 0 && proj.burnDurationSeconds > 0 && monster.hp > 0) {
          const burnDmg = calculateDamage({
            rawAtk,
            targetDef: monster.def,
            skillMultiplier: proj.burnDamageMultiplier,
          });
          applyMonsterBurn(monster, burnDmg, proj.burnDurationSeconds, 0.6);
        }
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

  // Respawn any defeated regular monsters whose 25s in-map cooldown has elapsed
  processPendingMonsterRespawns(state, dt);

  // Tick cooldowns & passive Mana regen
  player.dashTimer = Math.max(0, player.dashTimer - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  player.skillCooldowns[0] = Math.max(0, player.skillCooldowns[0] - dt);
  player.skillCooldowns[1] = Math.max(0, player.skillCooldowns[1] - dt);
  player.skillCooldowns[2] = Math.max(0, player.skillCooldowns[2] - dt);
  player.skillCooldown = player.skillCooldowns[0];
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

  // Movement (dash overrides walk velocity briefly; Aquamus Water Glide boosts walk speed)
  const glideMultiplier =
    player.activeBuffs.waterGlide && player.activeBuffs.waterGlide.remaining > 0
      ? Math.max(1, player.activeBuffs.waterGlide.speedMultiplier)
      : 1;
  const effectiveWalkSpeed = PLAYER_WALK_SPEED * glideMultiplier;
  const moveDx =
    player.dashTimer > 0 ? player.dashVx * dt : vx * effectiveWalkSpeed * dt;
  const moveDy =
    player.dashTimer > 0 ? player.dashVy * dt : vy * effectiveWalkSpeed * dt;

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

        // Flamus Skill 3 (Inferno Shroud): infuse basic slashes with fire burn tick damage
        const cloak = player.activeBuffs.flameCloak;
        if (
          cloak &&
          cloak.remaining > 0 &&
          cloak.burnDamageMultiplier > 0 &&
          cloak.burnDurationSeconds > 0 &&
          monster.hp > 0
        ) {
          const burnDmg = calculateDamage({
            rawAtk: combatStats.totalAtk,
            targetDef: monster.def,
            skillMultiplier: cloak.burnDamageMultiplier,
          });
          applyMonsterBurn(
            monster,
            burnDmg,
            cloak.burnDurationSeconds,
            cloak.tickInterval,
          );
        }
      }
    }
  }

  // Advance active cast windup (respects GM-configured castTimeSeconds)
  if (player.activeCast) {
    player.activeCast.remaining -= dt;
    if (player.activeCast.remaining <= 0) {
      const completed = player.activeCast;
      player.activeCast = null;
      executePathwaySkill(
        state,
        completed.skill,
        completed.facing,
        combatStats.totalAtk,
        sounds,
      );
    }
  }

  // Pathway Skills: Slot 1 (K), Slot 2 (U), Slot 3 (I)
  const pressedSlots: Array<PathwaySkillSlot> = [];
  if (input.skillPressed) pressedSlots.push(1);
  if (input.skill2Pressed) pressedSlots.push(2);
  if (input.skill3Pressed) pressedSlots.push(3);

  for (const slot of pressedSlots) {
    if (player.activeCast) break;
    const slotIndex = slot - 1;
    if (player.skillCooldowns[slotIndex] > 0) continue;
    const cast = tryCastPathwaySkill(
      player.pathway,
      player.mana,
      slot,
      state.pathwayCatalog,
    );
    if (cast.ok && cast.skill) {
      player.mana = cast.nextMana;
      player.skillCooldowns[slotIndex] = cast.skill.cooldownSeconds;
      player.skillMaxCooldowns[slotIndex] = cast.skill.cooldownSeconds;
      player.skillCooldown = player.skillCooldowns[0];

      if (cast.skill.castTimeSeconds > 0) {
        player.activeCast = {
          slotNumber: slot,
          skill: cast.skill,
          remaining: cast.skill.castTimeSeconds,
          duration: cast.skill.castTimeSeconds,
          facing: player.facing,
        };
      } else {
        executePathwaySkill(
          state,
          cast.skill,
          player.facing,
          combatStats.totalAtk,
          sounds,
        );
      }
      break;
    }
  }

  // Advance active Pathway buffs (Whirlpool, Regen, Flame Cloak, Water Glide, Thorn Barrage)
  const whirlpool = player.activeBuffs.whirlpool;
  if (whirlpool) {
    whirlpool.remaining = Math.max(0, whirlpool.remaining - dt);
    whirlpool.angle += dt * 7.5;

    // Continuously pull nearby monsters toward player center
    const pullOuterRadius = whirlpool.radiusPx + 18;
    for (const monster of state.monsters) {
      if (monster.hp <= 0) continue;
      const mx = monster.x + monster.width / 2;
      const my = monster.y + monster.height / 2;
      const toCenterX = playerCenterX - mx;
      const toCenterY = playerCenterY - my;
      const dist = Math.hypot(toCenterX, toCenterY);
      if (dist > 12 && dist <= pullOuterRadius && whirlpool.pullStrength > 0) {
        const resistance = monster.isBoss ? 0.35 : 1;
        const stepDist = Math.min(
          dist - 12,
          whirlpool.pullStrength * resistance * dt,
        );
        const pulled = moveRectWithWallSlide(
          currentMap,
          monster.x,
          monster.y,
          monster.width,
          monster.height,
          (toCenterX / dist) * stepDist,
          (toCenterY / dist) * stepDist,
        );
        monster.x = pulled.x;
        monster.y = pulled.y;
      }
    }

    whirlpool.tickTimer -= dt;
    while (whirlpool.tickTimer <= 0 && whirlpool.ticksRemaining > 0) {
      whirlpool.tickTimer += whirlpool.tickInterval;
      whirlpool.ticksRemaining -= 1;
      for (const monster of state.monsters) {
        if (monster.hp <= 0) continue;
        const mx = monster.x + monster.width / 2;
        const my = monster.y + monster.height / 2;
        if (
          Math.hypot(mx - playerCenterX, my - playerCenterY) <=
          whirlpool.radiusPx + monster.width * 0.5
        ) {
          const res = applyDamageToMonster(
            state,
            monster,
            combatStats.totalAtk,
            whirlpool.damageMultiplier,
            0,
            whirlpool.slowFactor,
            whirlpool.slowDurationSeconds,
            playerCenterX,
            playerCenterY,
            sounds,
            defeatedMonsters,
            { textColor: "#7dd3fc", silentHit: true },
          );
          expEarned += res.expAwarded;
          levelsGained += res.levelsGained;
        }
      }
    }

    if (whirlpool.remaining <= 0) {
      player.activeBuffs.whirlpool = null;
    }
  }

  const regen = player.activeBuffs.regen;
  if (regen) {
    regen.remaining = Math.max(0, regen.remaining - dt);
    regen.tickTimer -= dt;
    while (regen.tickTimer <= 0 && regen.ticksRemaining > 0) {
      regen.tickTimer += regen.tickInterval;
      regen.ticksRemaining -= 1;

      if (regen.hpRestorePerTick > 0) {
        const beforeHp = player.hp;
        player.hp = Math.min(player.maxHp, player.hp + regen.hpRestorePerTick);
        const gainedHp = Math.round(player.hp - beforeHp);
        if (gainedHp > 0) {
          pushEffect(state, {
            kind: "text",
            x: playerCenterX - 6,
            y: player.y - 8,
            radius: 0,
            color: "#4ade80",
            ttl: 0.65,
            maxTtl: 0.65,
            text: `+${gainedHp} HP`,
          });
        }
      }

      if (regen.manaRestorePerTick > 0) {
        const beforeMana = player.mana;
        player.mana = Math.min(
          player.maxMana,
          player.mana + regen.manaRestorePerTick,
        );
        const gainedMana = Math.round(player.mana - beforeMana);
        if (gainedMana > 0) {
          pushEffect(state, {
            kind: "text",
            x: playerCenterX + 8,
            y: player.y - 16,
            radius: 0,
            color: "#38bdf8",
            ttl: 0.65,
            maxTtl: 0.65,
            text: `+${gainedMana} MN`,
          });
        }
      }
    }

    if (regen.remaining <= 0) {
      player.activeBuffs.regen = null;
    }
  }

  const flameCloak = player.activeBuffs.flameCloak;
  if (flameCloak) {
    flameCloak.remaining = Math.max(0, flameCloak.remaining - dt);
    flameCloak.tickTimer -= dt;
    while (flameCloak.tickTimer <= 0 && flameCloak.ticksRemaining > 0) {
      flameCloak.tickTimer += flameCloak.tickInterval;
      flameCloak.ticksRemaining -= 1;

      for (const monster of state.monsters) {
        if (monster.hp <= 0) continue;
        const mx = monster.x + monster.width / 2;
        const my = monster.y + monster.height / 2;
        if (
          Math.hypot(mx - playerCenterX, my - playerCenterY) <=
          flameCloak.radiusPx + monster.width * 0.5
        ) {
          const res = applyDamageToMonster(
            state,
            monster,
            combatStats.totalAtk,
            flameCloak.damageMultiplier,
            6,
            1,
            0,
            playerCenterX,
            playerCenterY,
            sounds,
            defeatedMonsters,
            { textColor: "#fb923c", silentHit: true },
          );
          expEarned += res.expAwarded;
          levelsGained += res.levelsGained;

          if (
            flameCloak.burnDamageMultiplier > 0 &&
            flameCloak.burnDurationSeconds > 0 &&
            monster.hp > 0
          ) {
            const burnDmg = calculateDamage({
              rawAtk: combatStats.totalAtk,
              targetDef: monster.def,
              skillMultiplier: flameCloak.burnDamageMultiplier,
            });
            applyMonsterBurn(
              monster,
              burnDmg,
              flameCloak.burnDurationSeconds,
              flameCloak.tickInterval,
            );
          }
        }
      }
    }

    if (flameCloak.remaining <= 0) {
      player.activeBuffs.flameCloak = null;
    }
  }

  const waterGlide = player.activeBuffs.waterGlide;
  if (waterGlide) {
    waterGlide.remaining = Math.max(0, waterGlide.remaining - dt);
    waterGlide.wakeTimer -= dt;
    if (player.isMoving && waterGlide.wakeTimer <= 0) {
      waterGlide.wakeTimer = 0.11;
      pushEffect(state, {
        kind: "water-wake",
        x: playerCenterX,
        y: player.y + player.height - 1,
        radius: 10,
        color: "#38bdf8",
        ttl: 0.34,
        maxTtl: 0.34,
      });
    }
    if (waterGlide.remaining <= 0) {
      player.activeBuffs.waterGlide = null;
    }
  }

  const thornBarrage = player.activeBuffs.thornBarrage;
  if (thornBarrage) {
    thornBarrage.remaining = Math.max(0, thornBarrage.remaining - dt);
    thornBarrage.tickTimer -= dt;
    while (thornBarrage.tickTimer <= 0 && thornBarrage.ticksRemaining > 0) {
      thornBarrage.tickTimer += thornBarrage.tickInterval;
      thornBarrage.ticksRemaining -= 1;

      const count = thornBarrage.projectileCount;
      const baseAngle = thornBarrage.volleyIndex * 0.39;
      thornBarrage.volleyIndex += 1;

      const thornDmg = calculateDamage({
        rawAtk: combatStats.totalAtk,
        targetDef: 0,
        skillMultiplier: thornBarrage.damageMultiplier,
      });

      for (let i = 0; i < count; i += 1) {
        const angle = baseAngle + (i / count) * Math.PI * 2;
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        state.projectiles.push({
          id: state.nextEntityId,
          pathway: "BLOOMUS",
          slotNumber: 3,
          kind: "thorn",
          spriteKey: "skill-seed-grow",
          x: playerCenterX + dirX * 10,
          y: playerCenterY + dirY * 10,
          vx: dirX * thornBarrage.projectileSpeed,
          vy: dirY * thornBarrage.projectileSpeed,
          angle,
          radiusPx: thornBarrage.radiusPx,
          distanceTraveled: 0,
          maxRange: thornBarrage.rangePx,
          damage: thornDmg,
          damageMultiplier: thornBarrage.damageMultiplier,
          explosionRadiusPx: 0,
          piercing: false,
          knockbackPx: thornBarrage.knockbackPx,
          launchDurationSeconds: 0,
          slowFactor: thornBarrage.slowFactor,
          slowDurationSeconds: thornBarrage.slowDurationSeconds,
          burnDamageMultiplier: 0,
          burnDurationSeconds: 0,
          hitMonsterIds: [],
        });
        state.nextEntityId += 1;
      }
    }

    if (thornBarrage.remaining <= 0) {
      player.activeBuffs.thornBarrage = null;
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

    let collidedMonster: MonsterInstance | null = null;
    for (const monster of state.monsters) {
      if (monster.hp <= 0) continue;
      if (proj.hitMonsterIds.includes(monster.id)) continue;

      const mx = monster.x + monster.width / 2;
      const my = monster.y + monster.height / 2;
      if (Math.hypot(mx - nextX, my - nextY) <= proj.radiusPx + monster.width * 0.5) {
        if (proj.piercing) {
          proj.hitMonsterIds.push(monster.id);
          const res = applyDamageToMonster(
            state,
            monster,
            combatStats.totalAtk,
            proj.damageMultiplier,
            proj.knockbackPx,
            proj.slowFactor,
            proj.slowDurationSeconds,
            nextX - proj.vx * 0.05,
            nextY - proj.vy * 0.05,
            sounds,
            defeatedMonsters,
            {
              launchDurationSeconds: proj.launchDurationSeconds,
              textColor: proj.kind === "energy-slash" ? "#fef9c3" : undefined,
            },
          );
          expEarned += res.expAwarded;
          levelsGained += res.levelsGained;
        } else {
          collidedMonster = monster;
          break;
        }
      }
    }

    const wallBoxSize = proj.kind === "fireball" ? 12 : proj.kind === "thorn" ? 6 : 10;
    const hitsWall = !isRectWalkable(
      currentMap,
      nextX - wallBoxSize / 2,
      nextY - wallBoxSize / 2,
      wallBoxSize,
      wallBoxSize,
    );
    const expired = traveled >= proj.maxRange;

    if (collidedMonster && proj.kind === "thorn") {
      const res = applyDamageToMonster(
        state,
        collidedMonster,
        combatStats.totalAtk,
        proj.damageMultiplier,
        proj.knockbackPx,
        proj.slowFactor,
        proj.slowDurationSeconds,
        nextX - proj.vx * 0.05,
        nextY - proj.vy * 0.05,
        sounds,
        defeatedMonsters,
        { textColor: "#86efac", silentHit: true },
      );
      expEarned += res.expAwarded;
      levelsGained += res.levelsGained;
      continue;
    }

    if (collidedMonster || hitsWall || expired) {
      if (proj.kind === "fireball") {
        const impactRes = triggerProjectileImpact(
          state,
          { ...proj, x: nextX, y: nextY },
          combatStats.totalAtk,
          sounds,
          defeatedMonsters,
        );
        expEarned += impactRes.expEarned;
        levelsGained += impactRes.levelsGained;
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

  // Tick burning fire DoT on monsters (from Flamus Inferno Shroud)
  for (const monster of state.monsters) {
    if (monster.hp <= 0 || monster.burnTimer <= 0) continue;
    monster.burnTimer = Math.max(0, monster.burnTimer - dt);
    monster.burnTickTimer -= dt;
    if (monster.burnTickTimer <= 0 && monster.burnDamagePerTick > 0) {
      monster.burnTickTimer = Math.max(0.15, monster.burnTickInterval);
      const burnRes = applyDirectDamageToMonster(
        state,
        monster,
        monster.burnDamagePerTick,
        "#fb923c",
        sounds,
        defeatedMonsters,
      );
      expEarned += burnRes.expAwarded;
      levelsGained += burnRes.levelsGained;
    }
    if (monster.burnTimer <= 0) {
      monster.burnDamagePerTick = 0;
      monster.burnTickTimer = 0;
    }
  }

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
      kind: "slime-slam-explosion",
      x: slam.x,
      y: slam.y,
      radius: slam.radius,
      color: "#4ade80",
      ttl: 0.48,
      maxTtl: 0.48,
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
      player.activeCast = null;
      player.activeBuffs = createEmptyActiveBuffs();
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
    if (portal && isMapUnlockedForSimulation(state, portal.targetMap)) {
      const dest = resolvePortalDestination(state.world, portal);
      if (dest) {
        state.currentMapId = dest.targetMap.id;
        player.x = dest.x;
        player.y = dest.y;
        player.dashTimer = 0;
        player.activeCast = null;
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
