"use client";

import * as React from "react";
import { Loader2Icon } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { saveCheckpointAction } from "@/app/actions/gameplay-actions";
import {
  acceptQuestAction,
  completeQuestAction,
  deliverCrystalToOrinAction,
  reportQuestProgressAction,
} from "@/app/actions/quest-actions";
import { CodexPanel } from "@/components/game/codex-panel";
import type {
  CodexItemRecord,
  CodexMonsterRecord,
} from "@/lib/queries/codex-queries";
import { ChapterCompleteBanner } from "@/components/game/chapter-complete-banner";
import { DeathOverlay } from "@/components/game/death-overlay";
import {
  type ActiveBossSnapshot,
  clearVirtualInputState,
  createEmptyVirtualInput,
  type GameCanvasSyncPatch,
  type GameHudSnapshot,
  type VirtualInputState,
} from "@/components/game/game-canvas";
import { MobileTouchControls } from "@/components/game/mobile-touch-controls";
import { LandscapeGate } from "@/components/layout/landscape-gate";
import { useIsTouchDevice } from "@/components/layout/use-landscape-enforcement";

const GameCanvas = dynamic(
  () => import("@/components/game/game-canvas").then((mod) => mod.GameCanvas),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Loading gameplay screen"
        className="flex h-full w-full animate-pulse items-center justify-center bg-[#0b0c14] text-sm text-muted-foreground"
      >
        Initializing Shivering Candle map...
      </div>
    ),
  },
);
import { GameHud } from "@/components/game/game-hud";
import { GmIngameBar } from "@/components/game/gm-ingame-bar";
import {
  InventoryPanel,
  type InventoryItemEntry,
} from "@/components/game/inventory-panel";
import {
  NpcShopModal,
  type NpcShopPurchaseSummary,
  type ShopItemData,
} from "@/components/game/npc-shop-modal";
import { PathwaySelectorModal } from "@/components/game/pathway-selector-modal";
import {
  type ActiveBuffSnapshot,
  PathwaySkillBar,
} from "@/components/game/pathway-skill-bar";
import {
  DEFAULT_PATHWAY_CATALOG,
  type PathwayCatalogMap,
} from "@/lib/game/pathway-catalog";
import {
  QuestPanel,
  type QuestPanelEntry,
} from "@/components/game/quest-panel";
import {
  VnDialogueModal,
  type VnDialogueStep,
} from "@/components/game/vn-dialogue-modal";
import { WorldMapPanel } from "@/components/game/world-map-panel";
import {
  GamePanel,
  GameRibbonTitle,
  GameStatBar,
} from "@/components/ui/tiny-swords";
import type { ItemType, PathwayType } from "@/generated/prisma/enums";
import {
  DEFAULT_BGM_VOLUME,
  type GameUiSoundKey,
  unlockWebAudio,
} from "@/lib/game/audio/sound-engine";
import {
  type NearbyInteractionTarget,
  type NpcDialogueAction,
  resolveNpcInteractionPlan,
  resolveWorldObjectInteraction,
} from "@/lib/game/engine/interaction-handler";
import type {
  DefeatedMonsterEvent,
  InitialSimulationPlayer,
} from "@/lib/game/engine/world-simulation";
import {
  type ActivePathway,
  isNewRegionUnlocked,
  MQ7_MIN_LEVEL,
} from "@/lib/game/mechanics";
import {
  applyOptimisticQuestCompletion,
  getTurnInConsumedItems,
} from "@/lib/game/quest-engine";
import { SEED_ITEMS, SEED_QUESTS } from "@/lib/game/seed-catalog";
import { cn } from "@/lib/utils";

export const MISSION_COMPLETE_RIBBON_DURATION_MS = 5000;

const QUEST_PREREQUISITE_BY_CODE: Readonly<Record<string, string | null>> =
  Object.fromEntries(
    SEED_QUESTS.map((q) => [q.code, q.prerequisiteQuestCode]),
  );

export interface GameShellShopItem extends ShopItemData {
  shopNpcCode: string | null;
}

export interface GameShellSaveData {
  id: string;
  slotNumber: number;
  characterName: string;
  title: string | null;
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
  currentMap: string;
  posX: number;
  posY: number;
  isWorldPurified: boolean;
}

export interface GameShellProps {
  initialSave: GameShellSaveData;
  initialInventory: readonly InventoryItemEntry[];
  initialQuests: readonly QuestPanelEntry[];
  shopItems: readonly GameShellShopItem[];
  monsters: readonly CodexMonsterRecord[];
  codexItems?: readonly CodexItemRecord[];
  dialogues: readonly VnDialogueStep[];
  pathwayCatalog?: PathwayCatalogMap;
  isGameMaster?: boolean;
}

type ActivePanel =
  | "none"
  | "inventory"
  | "map"
  | "codex"
  | "quest"
  | "pathway";

interface ActiveDialogueState {
  npcCode: string;
  npcName: string;
  contextKey: string;
  steps: VnDialogueStep[];
  completeLabel: string;
  actionOnComplete: NpcDialogueAction;
}

const AUTO_SAVE_DEBOUNCE_MS = 3500;
const AUTO_SAVE_MONSTER_DEBOUNCE_MS = 400;
const AUTO_SAVE_INTERVAL_MS = 15000;
const EXIT_SAVE_TIMEOUT_MS = 2000;

const NPC_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  elder: "Village Elder",
  luna: "Luna",
  bloomer: "Bloomer",
  gareth: "Gareth",
  orin: "Orin",
};

function applyInventoryItemDelta(
  items: readonly InventoryItemEntry[],
  itemSlug: string,
  delta: number,
  infusedPathway: PathwayType = "NONE",
  forceEquipped?: boolean,
): InventoryItemEntry[] {
  const next = [...items];
  const idx = next.findIndex(
    (entry) =>
      entry.slug === itemSlug &&
      (delta < 0 || entry.infusedPathway === infusedPathway),
  );

  if (delta < 0) {
    if (idx < 0) return next;
    const target = next[idx];
    const remaining = target.quantity + delta;
    if (remaining <= 0) {
      next.splice(idx, 1);
    } else {
      next[idx] = { ...target, quantity: remaining };
    }
    return next;
  }

  if (idx >= 0) {
    const existing = next[idx];
    next[idx] = {
      ...existing,
      quantity: existing.quantity + delta,
      isEquipped: forceEquipped ?? existing.isEquipped,
    };
    return next;
  }

  const seedItem = SEED_ITEMS.find((i) => i.slug === itemSlug);
  if (!seedItem) return next;

  next.push({
    saveInventoryId: `client-${itemSlug}-${infusedPathway}`,
    itemId: seedItem.slug,
    slug: seedItem.slug,
    name: seedItem.name,
    type: seedItem.type,
    lore: seedItem.lore,
    iconKey: seedItem.iconKey,
    quantity: delta,
    isEquipped: Boolean(forceEquipped),
    infusedPathway,
    atkBonus: seedItem.atkBonus,
    defBonus: seedItem.defBonus,
    hpRestore: seedItem.hpRestore,
    manaRestore: seedItem.manaRestore,
  });
  return next;
}

function getEquippedCombatBonuses(items: readonly InventoryItemEntry[]): {
  weaponAtkBonus: number;
  weaponDefBonus: number;
  armorDefBonus: number;
  weaponInfusedPathway: PathwayType;
} {
  const weapon = items.find((item) => item.isEquipped && item.type === "WEAPON");
  const armor = items.find((item) => item.isEquipped && item.type === "ARMOR");
  return {
    weaponAtkBonus: weapon?.atkBonus ?? 0,
    weaponDefBonus: weapon?.defBonus ?? 0,
    armorDefBonus: armor?.defBonus ?? 0,
    weaponInfusedPathway: weapon?.infusedPathway ?? "NONE",
  };
}

/**
 * Coordinates the 2D Canvas engine with the HUD, Visual Novel dialogues,
 * Pathway Spark selector, NPC Shops, Minecraft-style Inventory, World Map,
 * World Codex, Quest log, Death Overlay, and automatic latest-progress DB syncing.
 */
export function GameShell({
  initialSave,
  initialInventory,
  initialQuests,
  shopItems,
  monsters,
  codexItems = [],
  dialogues,
  pathwayCatalog = DEFAULT_PATHWAY_CATALOG,
  isGameMaster = false,
}: GameShellProps) {
  const router = useRouter();
  const [canvasInitialPlayer] = React.useState<InitialSimulationPlayer>(() => {
    const equipped = getEquippedCombatBonuses(initialInventory);
    return {
      characterName: initialSave.characterName,
      pathway: initialSave.pathway,
      level: initialSave.level,
      exp: initialSave.exp,
      hp: initialSave.hp,
      maxHp: initialSave.maxHp,
      mana: initialSave.mana,
      maxMana: initialSave.maxMana,
      baseAtk: initialSave.baseAtk,
      baseDef: initialSave.baseDef,
      weaponAtkBonus: equipped.weaponAtkBonus,
      weaponDefBonus: equipped.weaponDefBonus,
      armorDefBonus: equipped.armorDefBonus,
      weaponInfusedPathway: equipped.weaponInfusedPathway,
      coin: initialSave.coin,
      isWorldPurified: initialSave.isWorldPurified,
      currentMap: initialSave.currentMap,
      posX: initialSave.posX,
      posY: initialSave.posY,
    };
  });

  const [player, setPlayer] = React.useState<GameShellSaveData>(initialSave);
  const [inventory, setInventory] =
    React.useState<InventoryItemEntry[]>([...initialInventory]);
  const [quests, setQuests] = React.useState<QuestPanelEntry[]>([
    ...initialQuests,
  ]);

  const [activePanel, setActivePanel] = React.useState<ActivePanel>("none");
  const [activeDialogue, setActiveDialogue] =
    React.useState<ActiveDialogueState | null>(null);
  const [activeShopNpc, setActiveShopNpc] = React.useState<
    "bloomer" | "orin" | null
  >(null);
  const [collectedObjectKeys, setCollectedObjectKeys] = React.useState<string[]>(
    [],
  );
  const [notifications, setNotifications] = React.useState({
    quest: false,
    inventory: false,
    map: false,
  });
  const [showChapterComplete, setShowChapterComplete] = React.useState(false);
  const [showMissionCompleteRibbon, setShowMissionCompleteRibbon] =
    React.useState(false);
  const missionRibbonTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [isMuted, setIsMuted] = React.useState(false);
  const [isExiting, setIsExiting] = React.useState(false);
  const [activeBoss, setActiveBoss] =
    React.useState<ActiveBossSnapshot | null>(null);
  const [skillState, setSkillState] = React.useState<{
    cooldowns: [number, number, number];
    maxCooldowns: [number, number, number];
    buffs: ActiveBuffSnapshot;
  }>({
    cooldowns: [0, 0, 0],
    maxCooldowns: [0, 0, 0],
    buffs: {
      whirlpool: 0,
      regen: 0,
      flameCloak: 0,
      waterGlide: 0,
      thornBarrage: 0,
    },
  });
  const [syncPatch, setSyncPatch] = React.useState<
    GameCanvasSyncPatch | undefined
  >(undefined);
  const virtualInputRef = React.useRef<VirtualInputState | null>(
    createEmptyVirtualInput(),
  );
  const playUiSoundRef = React.useRef<((key: GameUiSoundKey) => void) | null>(null);
  const playUiSound = React.useCallback((key: GameUiSoundKey) => {
    playUiSoundRef.current?.(key);
  }, []);
  const handleUiSoundReady = React.useCallback(
    (playerFn: ((key: GameUiSoundKey) => void) | null) => {
      playUiSoundRef.current = playerFn;
    },
    [],
  );
  const triggerMissionCompleteRibbon = React.useCallback(() => {
    if (missionRibbonTimerRef.current !== null) {
      clearTimeout(missionRibbonTimerRef.current);
      missionRibbonTimerRef.current = null;
    }
    setShowMissionCompleteRibbon(true);
    missionRibbonTimerRef.current = setTimeout(() => {
      missionRibbonTimerRef.current = null;
      setShowMissionCompleteRibbon(false);
    }, MISSION_COMPLETE_RIBBON_DURATION_MS);
  }, []);

  React.useEffect(() => {
    return () => {
      if (missionRibbonTimerRef.current !== null) {
        clearTimeout(missionRibbonTimerRef.current);
        missionRibbonTimerRef.current = null;
      }
    };
  }, []);
  const [isPortraitBlocked, setIsPortraitBlocked] = React.useState(false);
  const isTouchDevice = useIsTouchDevice();
  const touchControlsEnabled = isTouchDevice;

  const questsRef = React.useRef(quests);
  React.useEffect(() => {
    questsRef.current = quests;
  }, [quests]);
  const visitedMapsRef = React.useRef(new Set([initialSave.currentMap]));
  const chapterBannerShownRef = React.useRef(
    isNewRegionUnlocked(initialSave.level, initialSave.isWorldPurified),
  );
  const syncedCoinRef = React.useRef(initialSave.coin);
  const pendingExpRef = React.useRef(0);
  const lastMapRef = React.useRef(initialSave.currentMap);
  const latestPosRef = React.useRef({
    currentMap: initialSave.currentMap,
    posX: initialSave.posX,
    posY: initialSave.posY,
    hp: initialSave.hp,
    mana: initialSave.mana,
    coin: initialSave.coin,
  });
  const lastSavedSnapshotRef = React.useRef({
    currentMap: initialSave.currentMap,
    posX: initialSave.posX,
    posY: initialSave.posY,
    hp: initialSave.hp,
    mana: initialSave.mana,
    coin: initialSave.coin,
  });
  const pendingPlayMsRef = React.useRef(0);
  const lastPlayTickRef = React.useRef<number | null>(null);
  const wasPausedRef = React.useRef(false);
  const changeVersionRef = React.useRef(0);
  const savedVersionRef = React.useRef(0);
  const serverSyncEpochRef = React.useRef(0);
  const isSavingRef = React.useRef(false);
  const queuedSaveRef = React.useRef(false);
  const exitRequestedRef = React.useRef(false);
  const inFlightSavePromiseRef = React.useRef<Promise<boolean> | null>(null);
  const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const pushCanvasPatch = React.useCallback(
    (patch: Omit<GameCanvasSyncPatch, "version">) => {
      setSyncPatch((prev) => ({
        ...patch,
        version: (prev?.version ?? 0) + 1,
      }));
    },
    [],
  );

  const accumulatePlayTime = React.useCallback((currentlyPaused: boolean) => {
    const now = Date.now();
    if (!wasPausedRef.current && lastPlayTickRef.current !== null) {
      pendingPlayMsRef.current += Math.max(0, now - lastPlayTickRef.current);
    }
    lastPlayTickRef.current = now;
    wasPausedRef.current = currentlyPaused;
  }, []);

  const hasPendingProgress = React.useCallback(() => {
    const latest = latestPosRef.current;
    const saved = lastSavedSnapshotRef.current;
    const snapshotDirty =
      latest.currentMap !== saved.currentMap ||
      latest.posX !== saved.posX ||
      latest.posY !== saved.posY ||
      latest.hp !== saved.hp ||
      latest.mana !== saved.mana ||
      latest.coin !== saved.coin;

    return (
      changeVersionRef.current > savedVersionRef.current ||
      snapshotDirty ||
      latest.coin > syncedCoinRef.current ||
      Math.floor(pendingExpRef.current) > 0 ||
      Math.floor(pendingPlayMsRef.current / 1000) > 0
    );
  }, []);

  const flushAutoSave = React.useCallback(
    async (options?: { revalidateSaves?: boolean }): Promise<boolean> => {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      if (options?.revalidateSaves) {
        exitRequestedRef.current = true;
      }

      accumulatePlayTime(wasPausedRef.current);

      if (isSavingRef.current) {
        queuedSaveRef.current = true;
        if (inFlightSavePromiseRef.current) {
          return inFlightSavePromiseRef.current;
        }
        return false;
      }

      if (!hasPendingProgress()) {
        return false;
      }

      const runSaveLoop = async (): Promise<boolean> => {
        isSavingRef.current = true;
        let didRevalidateSaves = false;

        try {
          do {
            queuedSaveRef.current = false;
            accumulatePlayTime(wasPausedRef.current);

            if (!hasPendingProgress()) {
              break;
            }

            const capturedVersion = changeVersionRef.current;
            const epochAtStart = serverSyncEpochRef.current;
            const target = { ...latestPosRef.current };
            const coinGained = Math.max(
              0,
              Math.min(5000, target.coin - syncedCoinRef.current),
            );
            const expToFlush = Math.max(
              0,
              Math.min(5000, Math.floor(pendingExpRef.current)),
            );
            const playSecondsToFlush = Math.max(
              0,
              Math.min(3600, Math.floor(pendingPlayMsRef.current / 1000)),
            );
            const shouldRevalidateSaves = exitRequestedRef.current;

            const result = await saveCheckpointAction({
              saveSlotId: initialSave.id,
              currentMap: target.currentMap as
                | "shivering_candle"
                | "east_late_night"
                | "west_late_night"
                | "south_late_night"
                | "ancient_temple",
              posX: Math.max(0, target.posX),
              posY: Math.max(0, target.posY),
              hp: Math.max(0, Math.round(target.hp)),
              mana: Math.max(0, Math.round(target.mana)),
              coinGained,
              expGained: expToFlush,
              playTimeDeltaSeconds: playSecondsToFlush,
              ...(shouldRevalidateSaves ? { revalidateSaves: true } : {}),
            });

            if (result.ok) {
              if (shouldRevalidateSaves) {
                didRevalidateSaves = true;
              }
              pendingExpRef.current = Math.max(
                0,
                pendingExpRef.current - expToFlush,
              );
              pendingPlayMsRef.current = Math.max(
                0,
                pendingPlayMsRef.current - playSecondsToFlush * 1000,
              );
              savedVersionRef.current = Math.max(
                savedVersionRef.current,
                capturedVersion,
              );

              if (serverSyncEpochRef.current === epochAtStart) {
                syncedCoinRef.current = result.coin;
                lastSavedSnapshotRef.current = { ...target };
              }
            } else {
              break;
            }
          } while (
            !exitRequestedRef.current &&
            (queuedSaveRef.current ||
              changeVersionRef.current > savedVersionRef.current)
          );
        } catch {
          // Silent retry on the next auto-save tick or state change
        } finally {
          isSavingRef.current = false;
          inFlightSavePromiseRef.current = null;
        }

        return didRevalidateSaves;
      };

      const promise = runSaveLoop();
      inFlightSavePromiseRef.current = promise;
      return promise;
    },
    [accumulatePlayTime, hasPendingProgress, initialSave.id],
  );

  const scheduleAutoSave = React.useCallback(
    (delayMs = AUTO_SAVE_DEBOUNCE_MS) => {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        void flushAutoSave();
      }, delayMs);
    },
    [flushAutoSave],
  );

  const pushNotifications = React.useCallback(
    (
      patch: Partial<
        Record<"quest" | "inventory" | "map", boolean>
      >,
    ) => {
      setNotifications((prev) => {
        const nextQuest = patch.quest ?? prev.quest;
        const nextInventory = patch.inventory ?? prev.inventory;
        const nextMap = patch.map ?? prev.map;
        if (
          nextQuest === prev.quest &&
          nextInventory === prev.inventory &&
          nextMap === prev.map
        ) {
          return prev;
        }
        return {
          quest: nextQuest,
          inventory: nextInventory,
          map: nextMap,
        };
      });
    },
    [],
  );

  const handleHudUpdate = React.useCallback(
    (snapshot: GameHudSnapshot) => {
      const prev = latestPosRef.current;
      const snapshotChanged =
        prev.currentMap !== snapshot.currentMapId ||
        prev.posX !== snapshot.posX ||
        prev.posY !== snapshot.posY ||
        prev.hp !== snapshot.hp ||
        prev.mana !== snapshot.mana ||
        prev.coin !== snapshot.coin;

      latestPosRef.current = {
        currentMap: snapshot.currentMapId,
        posX: snapshot.posX,
        posY: snapshot.posY,
        hp: snapshot.hp,
        mana: snapshot.mana,
        coin: snapshot.coin,
      };

      setPlayer((prevPlayer) => ({
        ...prevPlayer,
        pathway: snapshot.pathway,
        level: snapshot.level,
        exp: snapshot.exp,
        hp: snapshot.hp,
        maxHp: snapshot.maxHp,
        mana: snapshot.mana,
        maxMana: snapshot.maxMana,
        coin: snapshot.coin,
        currentMap: snapshot.currentMapId,
        posX: snapshot.posX,
        posY: snapshot.posY,
      }));
      setActiveBoss(snapshot.activeBoss);
      setSkillState((prev) => {
        const nextCd = snapshot.skillCooldowns ?? [0, 0, 0];
        const nextMax = snapshot.skillMaxCooldowns ?? [0, 0, 0];
        const nextBuffs = snapshot.activeBuffs ?? prev.buffs;
        if (
          prev.cooldowns[0] === nextCd[0] &&
          prev.cooldowns[1] === nextCd[1] &&
          prev.cooldowns[2] === nextCd[2] &&
          prev.buffs.whirlpool === nextBuffs.whirlpool &&
          prev.buffs.regen === nextBuffs.regen &&
          prev.buffs.flameCloak === nextBuffs.flameCloak &&
          prev.buffs.waterGlide === nextBuffs.waterGlide &&
          prev.buffs.thornBarrage === nextBuffs.thornBarrage
        ) {
          return prev;
        }
        return {
          cooldowns: [nextCd[0], nextCd[1], nextCd[2]],
          maxCooldowns: [nextMax[0], nextMax[1], nextMax[2]],
          buffs: nextBuffs,
        };
      });

      // Unlock eligible SIDE quests / MQ7 in client UI immediately on level-up
      const mq6Completed = questsRef.current.some(
        (q) => q.code === "MQ6" && q.status === "COMPLETED",
      );
      const unlocksOnLevel = questsRef.current.some(
        (q) =>
          q.status === "LOCKED" &&
          ((q.type === "SIDE" && snapshot.level >= q.minLevel) ||
            (q.code === "MQ7" &&
              mq6Completed &&
              snapshot.level >= MQ7_MIN_LEVEL)),
      );
      if (unlocksOnLevel) {
        pushNotifications({ quest: true });
      }

      setQuests((prevQuests) => {
        const mq6Done = prevQuests.some(
          (q) => q.code === "MQ6" && q.status === "COMPLETED",
        );
        let changed = false;
        const next = prevQuests.map((q) => {
          if (q.status !== "LOCKED") return q;
          if (q.type === "SIDE" && snapshot.level >= q.minLevel) {
            changed = true;
            return { ...q, status: "AVAILABLE" as const };
          }
          if (
            q.code === "MQ7" &&
            mq6Done &&
            snapshot.level >= MQ7_MIN_LEVEL
          ) {
            changed = true;
            return { ...q, status: "AVAILABLE" as const };
          }
          return q;
        });
        return changed ? next : prevQuests;
      });

      if (
        !chapterBannerShownRef.current &&
        isNewRegionUnlocked(snapshot.level, player.isWorldPurified)
      ) {
        chapterBannerShownRef.current = true;
        setShowChapterComplete(true);
        playUiSound("mission-complete");
        pushNotifications({ map: true });
      }

      if (snapshot.currentMapId !== lastMapRef.current) {
        lastMapRef.current = snapshot.currentMapId;
        changeVersionRef.current += 1;
        setCollectedObjectKeys([]);
        if (!visitedMapsRef.current.has(snapshot.currentMapId)) {
          visitedMapsRef.current.add(snapshot.currentMapId);
          pushNotifications({ map: true });
        }
        void flushAutoSave();
      } else if (snapshotChanged) {
        changeVersionRef.current += 1;
        scheduleAutoSave(AUTO_SAVE_DEBOUNCE_MS);
      }
    },
    [
      flushAutoSave,
      playUiSound,
      player.isWorldPurified,
      pushNotifications,
      scheduleAutoSave,
    ],
  );

  const openNpcDialogue = React.useCallback(
    (npcCode: string, displayName: string) => {
      const hasCrystal = inventory.some(
        (item) => item.slug === "phantomite-crystal" && item.quantity > 0,
      );
      const plan = resolveNpcInteractionPlan(
        npcCode,
        player.pathway,
        quests,
        player.level,
        dialogues,
        hasCrystal,
      );
      setActiveDialogue({
        npcCode,
        npcName: displayName || NPC_DISPLAY_NAMES[npcCode] || npcCode,
        contextKey: plan.contextKey,
        steps: plan.steps,
        completeLabel: plan.completeLabel,
        actionOnComplete: plan.actionOnComplete,
      });
    },
    [dialogues, inventory, player.level, player.pathway, quests],
  );

  const syncQuestUpdatesFromServer = React.useCallback(
    (
      updatedQuests: ReadonlyArray<{
        code: string;
        progress: number;
        status: QuestPanelEntry["status"];
      }>,
      grantedItem: { itemSlug: string; quantity: number } | null,
    ) => {
      if (updatedQuests.length > 0) {
        setQuests((prev) =>
          prev.map((q) => {
            const match = updatedQuests.find((u) => u.code === q.code);
            return match
              ? { ...q, progress: match.progress, status: match.status }
              : q;
          }),
        );
        pushNotifications({ quest: true });
      }

      if (grantedItem) {
        setInventory((prev) => {
          let next = prev;
          if (grantedItem.itemSlug === "sacred-water-flask") {
            next = applyInventoryItemDelta(next, "empty-flask", -1);
          }
          return applyInventoryItemDelta(
            next,
            grantedItem.itemSlug,
            grantedItem.quantity,
          );
        });
        pushNotifications({ inventory: true });
      }
    },
    [pushNotifications],
  );

  const handleInteractTarget = React.useCallback(
    async (target: NearbyInteractionTarget) => {
      if (target.kind === "npc") {
        openNpcDialogue(target.npcCode, target.displayName);
        return;
      }

      const hasEmptyFlask = inventory.some(
        (item) => item.slug === "empty-flask" && item.quantity > 0,
      );
      const outcome = resolveWorldObjectInteraction(
        target,
        quests,
        hasEmptyFlask,
      );

      if (outcome.consumeObjectNode && target.kind === "quest-object") {
        setCollectedObjectKeys((prev) =>
          prev.includes(target.objectKey) ? prev : [...prev, target.objectKey],
        );
      }

      if (outcome.shouldReportProgress) {
        const res = await reportQuestProgressAction({
          saveSlotId: initialSave.id,
          eventKind: outcome.eventKind,
          targetSlug: outcome.targetSlug,
          mapId: outcome.mapId,
        });
        if (res.ok) {
          syncQuestUpdatesFromServer(res.updatedQuests, res.grantedItem);
        } else {
          pushNotifications({ quest: true });
        }
      } else {
        pushNotifications({ quest: true });
      }
    },
    [
      initialSave.id,
      inventory,
      openNpcDialogue,
      pushNotifications,
      quests,
      syncQuestUpdatesFromServer,
    ],
  );

  const handleMonstersDefeated = React.useCallback(
    async (events: DefeatedMonsterEvent[]) => {
      for (const defeated of events) {
        const hasKillOrBossQuest = quests.some(
          (q) =>
            q.status === "IN_PROGRESS" &&
            (((q.code === "MQ2" || q.code === "MQ4") &&
              (defeated.slug === "green-slime" ||
                defeated.slug === "spider")) ||
              (q.code === "MQ3" && defeated.slug === "corrupted-goblin") ||
              (q.code === "MQ5" && defeated.slug === "the-big-wrecker") ||
              (q.code === "MQ7" && defeated.slug === "warlordz") ||
              (q.code === "SQ1" && defeated.slug === "spider") ||
              (q.code === "SQ2" && defeated.slug === "green-slime") ||
              (q.code === "SQ3" && defeated.slug === "corrupted-goblin") ||
              (q.code === "SQ4" && defeated.slug === "goblin-stalker")),
        );

        if (hasKillOrBossQuest) {
          const res = await reportQuestProgressAction({
            saveSlotId: initialSave.id,
            eventKind: defeated.isBoss ? "DEFEAT_BOSS" : "KILL",
            targetSlug: defeated.slug,
            mapId: latestPosRef.current.currentMap,
          });
          if (res.ok) {
            syncQuestUpdatesFromServer(res.updatedQuests, res.grantedItem);
          }
        }
      }
      if (events.length > 0) {
        scheduleAutoSave(AUTO_SAVE_MONSTER_DEBOUNCE_MS);
      }
    },
    [
      initialSave.id,
      quests,
      scheduleAutoSave,
      syncQuestUpdatesFromServer,
    ],
  );

  const handleDialogueComplete = React.useCallback(async () => {
    if (!activeDialogue) return;
    const action = activeDialogue.actionOnComplete;
    const npcCode = activeDialogue.npcCode;
    if (action.type === "NONE") {
      playUiSound("ui-close");
    } else if (action.type === "OPEN_PATHWAY") {
      playUiSound("ui-interact");
    } else if (action.type !== "COMPLETE_QUEST") {
      playUiSound("ui-confirm");
    }
    setActiveDialogue(null);

    if (action.type === "OPEN_PATHWAY") {
      if (player.pathway === "NONE") {
        setActivePanel("pathway");
      }
      return;
    }

    if (action.type === "ACCEPT_QUEST") {
      const previousQuests = quests;
      setQuests((prev) =>
        prev.map((q) =>
          q.code === action.questCode ? { ...q, status: "IN_PROGRESS" } : q,
        ),
      );
      try {
        const res = await acceptQuestAction({
          saveSlotId: initialSave.id,
          questCode: action.questCode,
          npcCode,
        });
        if (!res.ok) {
          setQuests(previousQuests);
          pushNotifications({ quest: true });
          return;
        }

        setQuests((prev) =>
          prev.map((q) =>
            q.code === res.questCode ? { ...q, status: res.status } : q,
          ),
        );
        if (res.grantedItemSlug) {
          const grantedSlug = res.grantedItemSlug;
          setInventory((prev) => applyInventoryItemDelta(prev, grantedSlug, 1));
        }
        pushNotifications({
          quest: true,
          ...(res.grantedItemSlug ? { inventory: true } : {}),
        });
      } catch {
        setQuests(previousQuests);
        pushNotifications({ quest: true });
      }
      return;
    }

    if (action.type === "DELIVER_CRYSTAL_ORIN") {
      const res = await deliverCrystalToOrinAction({
        saveSlotId: initialSave.id,
      });
      if (!res.ok) {
        pushNotifications({ quest: true });
        return;
      }
      if (!res.alreadyDelivered) {
        setInventory((prev) =>
          applyInventoryItemDelta(prev, "phantomite-crystal", -1),
        );
        pushNotifications({ quest: true, inventory: true });
      } else {
        pushNotifications({ quest: true });
      }
      return;
    }

    if (action.type === "COMPLETE_QUEST") {
      const previousQuests = quests;
      const previousLevel = player.level;
      const { nextQuests: optimisticQuests, nextLevel } =
        applyOptimisticQuestCompletion(
          quests,
          action.questCode,
          player,
          QUEST_PREREQUISITE_BY_CODE,
        );
      setQuests(optimisticQuests);
      if (nextLevel > previousLevel) {
        pushCanvasPatch({ level: nextLevel });
      }

      try {
        const res = await completeQuestAction({
          saveSlotId: initialSave.id,
          questCode: action.questCode,
          npcCode,
        });
        if (!res.ok) {
          setQuests(previousQuests);
          if (nextLevel > previousLevel) {
            pushCanvasPatch({ level: previousLevel });
          }
          pushNotifications({ quest: true });
          return;
        }

        syncedCoinRef.current = res.coin;
        latestPosRef.current.coin = res.coin;
        latestPosRef.current.hp = res.hp;
        latestPosRef.current.mana = res.mana;
        lastSavedSnapshotRef.current = {
          ...lastSavedSnapshotRef.current,
          coin: res.coin,
          hp: res.hp,
          mana: res.mana,
        };
        serverSyncEpochRef.current += 1;

        setPlayer((prev) => ({
          ...prev,
          level: res.level,
          exp: res.exp,
          hp: res.hp,
          maxHp: res.maxHp,
          mana: res.mana,
          maxMana: res.maxMana,
          baseAtk: res.baseAtk,
          baseDef: res.baseDef,
          coin: res.coin,
          title: res.title,
          isWorldPurified: res.isWorldPurified,
        }));

        setQuests((prev) =>
          prev.map((q) => {
            if (q.code === res.questCode) {
              return { ...q, status: "COMPLETED" };
            }
            if (res.unlockedQuestCodes.includes(q.code)) {
              return { ...q, status: "AVAILABLE" };
            }
            const wasLocked =
              previousQuests.find((pq) => pq.code === q.code)?.status ===
              "LOCKED";
            if (wasLocked) {
              return { ...q, status: "LOCKED" };
            }
            return q;
          }),
        );

        let nextInventory = [...inventory];
        const wasKnightsBladeEquipped = nextInventory.some(
          (item) => item.slug === "knights-blade" && item.isEquipped,
        );
        if (res.questCode === "MQ6") {
          nextInventory = applyInventoryItemDelta(
            nextInventory,
            "phantomite-crystal",
            -1,
          );
        }
        for (const consumed of getTurnInConsumedItems(res.questCode)) {
          nextInventory = applyInventoryItemDelta(
            nextInventory,
            consumed.itemSlug,
            -consumed.quantity,
          );
        }
        for (const reward of res.rewardItems) {
          const isPathwayBlade = reward.itemSlug === "pathway-blade";
          nextInventory = applyInventoryItemDelta(
            nextInventory,
            reward.itemSlug,
            reward.quantity,
            isPathwayBlade ? player.pathway : "NONE",
            isPathwayBlade ? wasKnightsBladeEquipped : undefined,
          );
        }
        setInventory(nextInventory);

        pushCanvasPatch({
          level: res.level,
          exp: res.exp,
          hp: res.hp,
          maxHp: res.maxHp,
          mana: res.mana,
          maxMana: res.maxMana,
          baseAtk: res.baseAtk,
          baseDef: res.baseDef,
          coin: res.coin,
          isWorldPurified: res.isWorldPurified,
          ...getEquippedCombatBonuses(nextInventory),
        });

        pushNotifications({
          quest: true,
          ...(res.rewardItems.length > 0 || res.forgedWeapon
            ? { inventory: true }
            : {}),
          ...(res.newRegionMessage || res.newRegionUnlocked
            ? { map: true }
            : {}),
        });

        triggerMissionCompleteRibbon();
        playUiSound("mission-complete");

        if (res.newRegionUnlocked && !chapterBannerShownRef.current) {
          chapterBannerShownRef.current = true;
          setShowChapterComplete(true);
        }
      } catch {
        setQuests(previousQuests);
        if (nextLevel > previousLevel) {
          pushCanvasPatch({ level: previousLevel });
        }
        pushNotifications({ quest: true });
      }
    }
  }, [
    activeDialogue,
    initialSave.id,
    inventory,
    player,
    playUiSound,
    pushCanvasPatch,
    pushNotifications,
    quests,
    triggerMissionCompleteRibbon,
  ]);

  const handlePathwayAwakened = (pathway: ActivePathway) => {
    setActivePanel("none");
    setPlayer((prev) => ({ ...prev, pathway }));
    setQuests((prev) =>
      prev.map((q) =>
        q.code === "MQ1" && q.status === "LOCKED"
          ? { ...q, status: "AVAILABLE" }
          : q,
      ),
    );
    pushNotifications({ quest: true });
    pushCanvasPatch({ pathway });

    const awakenKey = `pathway_awaken_${pathway.toLowerCase()}`;
    const followUp = dialogues.filter(
      (d) => d.npcCode === "elder" && d.contextKey === awakenKey,
    );
    if (followUp.length > 0) {
      setActiveDialogue({
        npcCode: "elder",
        npcName: "Village Elder",
        contextKey: awakenKey,
        steps: followUp,
        completeLabel: "Begin Journey",
        actionOnComplete: { type: "NONE" },
      });
    }
  };

  const handleShopPurchased = (summary: NpcShopPurchaseSummary) => {
    syncedCoinRef.current = summary.remainingCoin;
    latestPosRef.current.coin = summary.remainingCoin;
    lastSavedSnapshotRef.current = {
      ...lastSavedSnapshotRef.current,
      coin: summary.remainingCoin,
    };
    serverSyncEpochRef.current += 1;
    setPlayer((prev) => ({ ...prev, coin: summary.remainingCoin }));
    pushCanvasPatch({ coin: summary.remainingCoin });

    const catalogItem = shopItems.find((i) => i.slug === summary.itemSlug);
    if (!catalogItem) return;

    setInventory((prev) => {
      const existingIndex = prev.findIndex(
        (entry) => entry.saveInventoryId === summary.saveInventoryId,
      );
      if (existingIndex >= 0) {
        return prev.map((entry, idx) =>
          idx === existingIndex
            ? { ...entry, quantity: entry.quantity + summary.quantity }
            : entry,
        );
      }
      return [
        ...prev,
        {
          saveInventoryId: summary.saveInventoryId,
          itemId: catalogItem.id,
          slug: catalogItem.slug,
          name: catalogItem.name,
          type: catalogItem.type,
          lore: catalogItem.lore,
          iconKey: catalogItem.iconKey,
          quantity: summary.quantity,
          isEquipped: false,
          infusedPathway: "NONE",
          atkBonus: catalogItem.atkBonus,
          defBonus: catalogItem.defBonus,
          hpRestore: catalogItem.hpRestore,
          manaRestore: catalogItem.manaRestore,
        },
      ];
    });
    pushNotifications({ inventory: true });
  };

  const handleItemToggled = (result: {
    saveInventoryId: string;
    itemType: ItemType;
    isEquipped: boolean;
  }) => {
    const nextInventory = inventory.map((entry) => {
      if (entry.saveInventoryId === result.saveInventoryId) {
        return { ...entry, isEquipped: result.isEquipped };
      }
      if (result.isEquipped && entry.type === result.itemType) {
        return { ...entry, isEquipped: false };
      }
      return entry;
    });
    setInventory(nextInventory);
    pushCanvasPatch(getEquippedCombatBonuses(nextInventory));
  };

  const handleItemConsumed = (result: {
    saveInventoryId: string;
    remainingQuantity: number;
    hp: number;
    mana: number;
  }) => {
    setInventory((prev) =>
      result.remainingQuantity <= 0
        ? prev.filter((e) => e.saveInventoryId !== result.saveInventoryId)
        : prev.map((e) =>
            e.saveInventoryId === result.saveInventoryId
              ? { ...e, quantity: result.remainingQuantity }
              : e,
          ),
    );
    latestPosRef.current.hp = result.hp;
    latestPosRef.current.mana = result.mana;
    lastSavedSnapshotRef.current = {
      ...lastSavedSnapshotRef.current,
      hp: result.hp,
      mana: result.mana,
    };
    serverSyncEpochRef.current += 1;
    setPlayer((prev) => ({ ...prev, hp: result.hp, mana: result.mana }));
    pushCanvasPatch({ hp: result.hp, mana: result.mana });
  };

  const handleRevived = (result: {
    hp: number;
    mana: number;
    currentMap: string;
    posX: number;
    posY: number;
  }) => {
    lastMapRef.current = result.currentMap;
    latestPosRef.current = {
      ...latestPosRef.current,
      currentMap: result.currentMap,
      posX: result.posX,
      posY: result.posY,
      hp: result.hp,
      mana: result.mana,
    };
    lastSavedSnapshotRef.current = {
      ...latestPosRef.current,
    };
    serverSyncEpochRef.current += 1;
    setPlayer((prev) => ({
      ...prev,
      hp: result.hp,
      mana: result.mana,
      currentMap: result.currentMap,
      posX: result.posX,
      posY: result.posY,
    }));
    pushCanvasPatch({
      hp: result.hp,
      mana: result.mana,
      currentMap: result.currentMap,
      posX: result.posX,
      posY: result.posY,
    });
  };

  const handleGmTeleported = (targetMap: string) => {
    lastMapRef.current = targetMap;
    latestPosRef.current = {
      ...latestPosRef.current,
      currentMap: targetMap,
    };
    lastSavedSnapshotRef.current = {
      ...lastSavedSnapshotRef.current,
      currentMap: targetMap,
    };
    serverSyncEpochRef.current += 1;
    setPlayer((prev) => ({
      ...prev,
      currentMap: targetMap,
    }));
    if (!visitedMapsRef.current.has(targetMap)) {
      visitedMapsRef.current.add(targetMap);
      pushNotifications({ map: true });
    }
    pushCanvasPatch({
      currentMap: targetMap,
    });
  };

  const handleGmLevelAdjusted = (stats: {
    level: number;
    exp: number;
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
    baseAtk: number;
    baseDef: number;
  }) => {
    latestPosRef.current = {
      ...latestPosRef.current,
      hp: stats.hp,
      mana: stats.mana,
    };
    lastSavedSnapshotRef.current = {
      ...lastSavedSnapshotRef.current,
      hp: stats.hp,
      mana: stats.mana,
    };
    serverSyncEpochRef.current += 1;
    setPlayer((prev) => ({
      ...prev,
      ...stats,
    }));
    const mq6Done = questsRef.current.some(
      (q) => q.code === "MQ6" && q.status === "COMPLETED",
    );
    const unlocksQuest = questsRef.current.some(
      (q) =>
        q.status === "LOCKED" &&
        ((q.type === "SIDE" && stats.level >= q.minLevel) ||
          (q.code === "MQ7" && mq6Done && stats.level >= MQ7_MIN_LEVEL)),
    );
    if (unlocksQuest) {
      pushNotifications({ quest: true });
    }
    setQuests((prev) => {
      const mq6Completed = prev.some(
        (q) => q.code === "MQ6" && q.status === "COMPLETED",
      );
      return prev.map((q) => {
        if (q.status !== "LOCKED") return q;
        if (q.type === "SIDE" && stats.level >= q.minLevel) {
          return { ...q, status: "AVAILABLE" };
        }
        if (q.code === "MQ7" && mq6Completed && stats.level >= MQ7_MIN_LEVEL) {
          return { ...q, status: "AVAILABLE" };
        }
        return q;
      });
    });
    pushCanvasPatch(stats);
  };

  const ownedQuantities = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of inventory) {
      counts[entry.slug] = (counts[entry.slug] ?? 0) + entry.quantity;
    }
    return counts;
  }, [inventory]);

  const activeShopItems = React.useMemo(() => {
    if (!activeShopNpc) return [];
    return shopItems.filter((item) => item.shopNpcCode === activeShopNpc);
  }, [activeShopNpc, shopItems]);

  const isDead = player.hp <= 0;
  const isPaused =
    isExiting ||
    isDead ||
    isPortraitBlocked ||
    showChapterComplete ||
    activePanel !== "none" ||
    activeDialogue !== null ||
    activeShopNpc !== null;

  React.useEffect(() => {
    accumulatePlayTime(isPaused);
    if (isPortraitBlocked) {
      clearVirtualInputState(virtualInputRef.current);
    }
    if (
      activeDialogue !== null ||
      activeShopNpc !== null ||
      isDead ||
      isPortraitBlocked
    ) {
      void flushAutoSave();
    }
  }, [
    accumulatePlayTime,
    activeDialogue,
    activeShopNpc,
    flushAutoSave,
    isDead,
    isPaused,
    isPortraitBlocked,
  ]);

  React.useEffect(() => {
    if (lastPlayTickRef.current === null) {
      lastPlayTickRef.current = Date.now();
    }

    const intervalId = setInterval(() => {
      accumulatePlayTime(wasPausedRef.current);
      if (hasPendingProgress()) {
        void flushAutoSave();
      }
    }, AUTO_SAVE_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearVirtualInputState(virtualInputRef.current);
        void flushAutoSave();
      }
    };

    const handleWindowBlur = () => {
      clearVirtualInputState(virtualInputRef.current);
    };

    const handlePageHide = () => {
      void flushAutoSave();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      clearInterval(intervalId);
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [accumulatePlayTime, flushAutoSave, hasPendingProgress]);

  const handleExitToSaves = React.useCallback(async () => {
    if (exitRequestedRef.current) {
      return;
    }
    playUiSound("ui-close");
    exitRequestedRef.current = true;
    setIsExiting(true);
    accumulatePlayTime(true);

    let didRevalidateSaves = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    try {
      didRevalidateSaves = await Promise.race([
        flushAutoSave({ revalidateSaves: true }),
        new Promise<boolean>((resolve) => {
          timeoutId = setTimeout(() => resolve(false), EXIT_SAVE_TIMEOUT_MS);
        }),
      ]);
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      router.push("/saves");
      if (!didRevalidateSaves) {
        router.refresh();
      }
    }
  }, [accumulatePlayTime, flushAutoSave, playUiSound, router]);

  return (
    <LandscapeGate onBlockedChange={setIsPortraitBlocked}>
      <div className="ts-cursor-default relative h-full w-full overflow-hidden bg-[#0b0c14] select-none">
        {/* Full-Stage 16:9 Game Canvas */}
        <GameCanvas
          initialPlayer={canvasInitialPlayer}
          monsterDefinitions={monsters}
          pathwayCatalog={pathwayCatalog}
          quests={quests}
          collectedObjectKeys={collectedObjectKeys}
          hideBuiltInHud={true}
          paused={isPaused}
          virtualInputRef={virtualInputRef}
          isTouchMode={touchControlsEnabled}
          externalMuted={isMuted}
          externalBgmVolume={DEFAULT_BGM_VOLUME}
          syncPatch={syncPatch}
          onHudUpdate={handleHudUpdate}
          onExpEarned={(amount) => {
            pendingExpRef.current += amount;
            if (amount > 0) {
              changeVersionRef.current += 1;
              scheduleAutoSave(AUTO_SAVE_DEBOUNCE_MS);
            }
          }}
          onMonstersDefeated={(events) => {
            void handleMonstersDefeated(events);
          }}
          onInteractTarget={(target) => {
            void handleInteractTarget(target);
          }}
          onUiSoundReady={handleUiSoundReady}
        />

        {/* Top HUD Overlay */}
        <div className="safe-area-hud pointer-events-none absolute inset-x-0 top-0 z-20">
        <GameHud
          overlay={true}
          characterName={player.characterName}
          title={player.title}
          pathway={player.pathway}
          level={player.level}
          hp={player.hp}
          maxHp={player.maxHp}
          mana={player.mana}
          maxMana={player.maxMana}
          coin={player.coin}
          currentMapId={player.currentMap}
          hasQuestNotification={notifications.quest}
          hasInventoryNotification={notifications.inventory}
          hasMapNotification={notifications.map}
          isMuted={isMuted}
          onOpenQuest={() => {
            playUiSound("ui-interact");
            pushNotifications({ quest: false });
            setActivePanel("quest");
          }}
          onOpenInventory={() => {
            playUiSound("ui-interact");
            pushNotifications({ inventory: false });
            setActivePanel("inventory");
          }}
          onOpenMap={() => {
            playUiSound("ui-interact");
            pushNotifications({ map: false });
            setActivePanel("map");
          }}
          onOpenCodex={() => {
            playUiSound("ui-interact");
            setActivePanel("codex");
          }}
          onToggleMute={() => setIsMuted((prev) => !prev)}
          onBeforeExit={handleExitToSaves}
          isExiting={isExiting}
        />
      </div>

      {isExiting && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[1px]"
        >
          <GamePanel variant="special-paper" scale="sm">
            <div className="flex items-center gap-2.5 px-2 py-1 text-sm font-semibold text-[#fff8ea]">
              <Loader2Icon aria-hidden="true" className="size-4 animate-spin text-amber-300" />
              <span>Saving progress &amp; returning to Save Slots...</span>
            </div>
          </GamePanel>
        </div>
      )}

      {/* Top-Center Mission Complete Ribbon (5s toast at Boss HP bar position) */}
      {showMissionCompleteRibbon && !isDead && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Mission Complete"
          data-testid="mission-complete-ribbon"
          className={cn(
            "ts-hud-boss-position pointer-events-none absolute top-2.5 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center",
            activeBoss && "mt-20 sm:mt-24 [@media(max-height:500px)]:mt-12",
          )}
        >
          <div className="ts-hud-boss-scale animate-in fade-in zoom-in-95 duration-200">
            <GameRibbonTitle
              color="yellow"
              size="small"
              as="div"
              className="whitespace-nowrap drop-shadow-[0_8px_16px_rgba(0,0,0,0.8)]"
            >
              Mission Complete
            </GameRibbonTitle>
          </div>
        </div>
      )}

      {/* Top-Center Active Boss HP Bar (BigBar + Ribbon_Red inside SpecialPaper) */}
      {activeBoss && !isDead && (
        <div
          role="region"
          aria-label="Active Boss Health"
          className="ts-hud-boss-position pointer-events-none absolute top-2.5 left-1/2 z-20 flex w-64 -translate-x-1/2 flex-col items-center sm:w-80 [@media(max-height:500px)]:w-80"
        >
          <GamePanel
            variant="special-paper"
            scale="sm"
            className="ts-hud-boss-scale w-full drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)]"
          >
            <div className="flex flex-col gap-1">
              <div className="flex justify-center">
                <GameRibbonTitle
                  color="red"
                  size="small"
                  as="div"
                  className="max-w-full whitespace-nowrap drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]"
                >
                  {activeBoss.name} (Lv.{activeBoss.level})
                </GameRibbonTitle>
              </div>
              <GameStatBar
                value={activeBoss.hp}
                max={activeBoss.maxHp}
                tone="boss"
                color={activeBoss.slug === "warlordz" ? "purple" : "red"}
                size="big"
                ariaLabel={`${activeBoss.name} HP Bar`}
                showValue
              />
            </div>
          </GamePanel>
        </div>
      )}

      {touchControlsEnabled ? (
        <MobileTouchControls
          virtualInputRef={virtualInputRef}
          pathway={player.pathway}
          mana={player.mana}
          skillCooldowns={skillState.cooldowns}
          pathwayCatalog={pathwayCatalog}
          visible={!isPaused && !isDead && !isPortraitBlocked}
          onUnlockAudio={() => {
            unlockWebAudio();
          }}
        />
      ) : (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2">
          <PathwaySkillBar
            pathway={player.pathway}
            mana={player.mana}
            skillCooldowns={skillState.cooldowns}
            skillMaxCooldowns={skillState.maxCooldowns}
            activeBuffs={skillState.buffs}
            pathwayCatalog={pathwayCatalog}
            visible={!isPaused && !isDead && !isPortraitBlocked}
          />
        </div>
      )}

      {/* GM In-Game Overlay (Bottom-Center when touch controls are active, Bottom-Right on desktop) */}
      {isGameMaster && (
        <div
          data-testid="gm-ingame-bar-wrapper"
          className={
            touchControlsEnabled
              ? "pointer-events-none absolute bottom-[max(0.625rem,env(safe-area-inset-bottom,0px))] left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2"
              : "pointer-events-none absolute right-3 bottom-2.5 z-20 flex flex-col items-end gap-2"
          }
        >
          <div className="pointer-events-auto">
            <GmIngameBar
              embedded={true}
              saveSlotId={player.id}
              currentMapId={player.currentMap}
              currentLevel={player.level}
              onTeleported={handleGmTeleported}
              onLevelAdjusted={handleGmLevelAdjusted}
            />
          </div>
        </div>
      )}

      {/* Modals & Panels */}
      {activeDialogue && (
        <VnDialogueModal
          open={true}
          npcCode={activeDialogue.npcCode}
          npcName={activeDialogue.npcName}
          steps={activeDialogue.steps}
          completeLabel={activeDialogue.completeLabel}
          hasShop={
            activeDialogue.npcCode === "bloomer" ||
            activeDialogue.npcCode === "orin"
          }
          shopLabel={
            activeDialogue.npcCode === "orin" ? "Open Orin's Smithy" : "Open Apothecary"
          }
          onOpenShop={() => {
            playUiSound("ui-interact");
            const targetShop =
              activeDialogue.npcCode === "orin" ? "orin" : "bloomer";
            setActiveDialogue(null);
            setActiveShopNpc(targetShop);
          }}
          onComplete={() => {
            void handleDialogueComplete();
          }}
          onClose={() => {
            playUiSound("ui-close");
            setActiveDialogue(null);
          }}
          onUiSound={playUiSound}
        />
      )}

      <PathwaySelectorModal
        open={activePanel === "pathway"}
        saveSlotId={player.id}
        pathwayCatalog={pathwayCatalog}
        onAwakened={handlePathwayAwakened}
        onClose={() => {
          playUiSound("ui-close");
          setActivePanel("none");
        }}
        onUiSound={playUiSound}
      />

      {activeShopNpc && (
        <NpcShopModal
          open={true}
          saveSlotId={player.id}
          npcCode={activeShopNpc}
          npcName={NPC_DISPLAY_NAMES[activeShopNpc] ?? activeShopNpc}
          playerCoin={player.coin}
          items={activeShopItems}
          ownedQuantities={ownedQuantities}
          onPurchased={handleShopPurchased}
          onClose={() => {
            playUiSound("ui-close");
            setActiveShopNpc(null);
          }}
          onUiSound={playUiSound}
        />
      )}

      <InventoryPanel
        open={activePanel === "inventory"}
        saveSlotId={player.id}
        characterName={player.characterName}
        pathway={player.pathway}
        level={player.level}
        baseAtk={player.baseAtk}
        baseDef={player.baseDef}
        maxHp={player.maxHp}
        maxMana={player.maxMana}
        items={inventory}
        onItemToggled={handleItemToggled}
        onItemConsumed={handleItemConsumed}
        onClose={() => {
          playUiSound("ui-close");
          setActivePanel("none");
        }}
        onUiSound={playUiSound}
      />

      <WorldMapPanel
        open={activePanel === "map"}
        currentMapId={player.currentMap}
        isWorldPurified={player.isWorldPurified}
        playerLevel={player.level}
        onClose={() => {
          playUiSound("ui-close");
          setActivePanel("none");
        }}
        onUiSound={playUiSound}
      />

      <CodexPanel
        open={activePanel === "codex"}
        monsters={monsters}
        items={codexItems}
        onClose={() => {
          playUiSound("ui-close");
          setActivePanel("none");
        }}
        onUiSound={playUiSound}
      />

      <QuestPanel
        open={activePanel === "quest"}
        quests={quests}
        playerPathway={player.pathway}
        onClose={() => {
          playUiSound("ui-close");
          setActivePanel("none");
        }}
        onUiSound={playUiSound}
      />

      <DeathOverlay
        open={isDead}
        saveSlotId={player.id}
        onRevived={handleRevived}
        onUiSound={playUiSound}
      />

      <ChapterCompleteBanner
        open={showChapterComplete}
        characterName={player.characterName}
        title={player.title}
        pathway={player.pathway}
        level={player.level}
        coin={player.coin}
        onDismiss={() => {
          playUiSound("ui-close");
          setShowChapterComplete(false);
        }}
        onUiSound={playUiSound}
      />
      </div>
    </LandscapeGate>
  );
}
