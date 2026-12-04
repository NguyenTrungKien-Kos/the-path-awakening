"use client";

import * as React from "react";
import { MessageSquareIcon, SaveIcon, SparklesIcon } from "lucide-react";
import { saveCheckpointAction } from "@/app/actions/gameplay-actions";
import {
  BestiaryPanel,
  type BestiaryMonsterEntry,
} from "@/components/game/bestiary-panel";
import { DeathOverlay } from "@/components/game/death-overlay";
import {
  GameCanvas,
  type GameCanvasSyncPatch,
  type GameHudSnapshot,
  type NearbyNpcInfo,
} from "@/components/game/game-canvas";
import { GameHud } from "@/components/game/game-hud";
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
  QuestPanel,
  type QuestPanelEntry,
} from "@/components/game/quest-panel";
import {
  VnDialogueModal,
  type VnDialogueStep,
} from "@/components/game/vn-dialogue-modal";
import { WorldMapPanel } from "@/components/game/world-map-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ItemType, PathwayType } from "@/generated/prisma/enums";
import type { ActivePathway } from "@/lib/game/mechanics";
import type { InitialSimulationPlayer } from "@/lib/game/engine/world-simulation";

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
  monsters: readonly BestiaryMonsterEntry[];
  dialogues: readonly VnDialogueStep[];
}

type ActivePanel =
  | "none"
  | "inventory"
  | "map"
  | "bestiary"
  | "quest"
  | "pathway";

interface ActiveDialogueState {
  npcCode: string;
  npcName: string;
  contextKey: string;
  steps: VnDialogueStep[];
  openPathwayOnComplete: boolean;
}

const NPC_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  elder: "Già Làng",
  luna: "Luna",
  bloomer: "Bloomer",
  gareth: "Gareth",
  orin: "Orin",
};

function selectDialogueContext(
  npcCode: string,
  pathway: PathwayType,
  quests: readonly QuestPanelEntry[],
  allDialogues: readonly VnDialogueStep[],
): { contextKey: string; steps: VnDialogueStep[]; openPathwayOnComplete: boolean } {
  const npcDialogues = allDialogues.filter((d) => d.npcCode === npcCode);

  if (npcCode === "elder" && pathway === "NONE") {
    const introSteps = npcDialogues.filter(
      (d) => d.contextKey === "intro_greeting",
    );
    if (introSteps.length > 0) {
      return {
        contextKey: "intro_greeting",
        steps: introSteps,
        openPathwayOnComplete: true,
      };
    }
  }

  const relevantQuest = quests.find(
    (q) =>
      (q.giverNpcCode === npcCode || q.turnInNpcCode === npcCode) &&
      (q.status === "READY_TO_TURN_IN" ||
        q.status === "IN_PROGRESS" ||
        q.status === "AVAILABLE"),
  );

  if (relevantQuest) {
    const codeLower = relevantQuest.code.toLowerCase();
    const suffix =
      relevantQuest.status === "READY_TO_TURN_IN"
        ? "complete"
        : relevantQuest.status === "IN_PROGRESS"
          ? "progress"
          : "start";
    const candidateKey = `${codeLower}_${suffix}`;
    const matched = npcDialogues.filter((d) => d.contextKey === candidateKey);
    if (matched.length > 0) {
      return {
        contextKey: candidateKey,
        steps: matched,
        openPathwayOnComplete: false,
      };
    }
  }

  const idleSteps = npcDialogues.filter((d) => d.contextKey === "idle");
  if (idleSteps.length > 0) {
    return { contextKey: "idle", steps: idleSteps, openPathwayOnComplete: false };
  }

  const fallbackSteps = npcDialogues.slice(0, 1);
  return {
    contextKey: fallbackSteps[0]?.contextKey ?? "idle",
    steps: fallbackSteps,
    openPathwayOnComplete: false,
  };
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
 * Bestiary, Quest log, Death Overlay, and DB checkpoint syncing.
 */
export function GameShell({
  initialSave,
  initialInventory,
  initialQuests,
  shopItems,
  monsters,
  dialogues,
}: GameShellProps) {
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
  const [nearbyNpc, setNearbyNpc] = React.useState<NearbyNpcInfo | null>(null);
  const [isMuted, setIsMuted] = React.useState(false);
  const [checkpointStatus, setCheckpointStatus] = React.useState<string | null>(
    null,
  );
  const [isSavingCheckpoint, setIsSavingCheckpoint] = React.useState(false);
  const [syncPatch, setSyncPatch] = React.useState<
    GameCanvasSyncPatch | undefined
  >(undefined);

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

  const pushCanvasPatch = React.useCallback(
    (patch: Omit<GameCanvasSyncPatch, "version">) => {
      setSyncPatch((prev) => ({
        ...patch,
        version: (prev?.version ?? 0) + 1,
      }));
    },
    [],
  );

  const persistCheckpoint = React.useCallback(
    async (override?: Partial<typeof latestPosRef.current>) => {
      const target = { ...latestPosRef.current, ...override };
      const coinGained = Math.max(0, Math.min(5000, target.coin - syncedCoinRef.current));
      const expToFlush = Math.max(0, Math.min(5000, Math.floor(pendingExpRef.current)));

      setIsSavingCheckpoint(true);
      try {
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
          playTimeDeltaSeconds: 0,
        });

        if (result.ok) {
          syncedCoinRef.current = result.coin;
          pendingExpRef.current = Math.max(0, pendingExpRef.current - expToFlush);
          setCheckpointStatus("Đã lưu checkpoint");
        }
      } catch {
        setCheckpointStatus("Chưa thể lưu checkpoint");
      } finally {
        setIsSavingCheckpoint(false);
      }
    },
    [initialSave.id],
  );

  const handleHudUpdate = React.useCallback(
    (snapshot: GameHudSnapshot) => {
      latestPosRef.current = {
        currentMap: snapshot.currentMapId,
        posX: snapshot.posX,
        posY: snapshot.posY,
        hp: snapshot.hp,
        mana: snapshot.mana,
        coin: snapshot.coin,
      };

      setPlayer((prev) => ({
        ...prev,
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

      if (snapshot.currentMapId !== lastMapRef.current) {
        lastMapRef.current = snapshot.currentMapId;
        void persistCheckpoint({
          currentMap: snapshot.currentMapId,
          posX: snapshot.posX,
          posY: snapshot.posY,
          hp: snapshot.hp,
          mana: snapshot.mana,
          coin: snapshot.coin,
        });
      }
    },
    [persistCheckpoint],
  );

  const openNpcDialogue = React.useCallback(
    (npc: NearbyNpcInfo) => {
      const selected = selectDialogueContext(
        npc.npcCode,
        player.pathway,
        quests,
        dialogues,
      );
      setActiveDialogue({
        npcCode: npc.npcCode,
        npcName: npc.displayName || NPC_DISPLAY_NAMES[npc.npcCode] || npc.npcCode,
        contextKey: selected.contextKey,
        steps: selected.steps,
        openPathwayOnComplete: selected.openPathwayOnComplete,
      });
    },
    [dialogues, player.pathway, quests],
  );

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
    pushCanvasPatch({ pathway });

    const awakenKey = `pathway_awaken_${pathway.toLowerCase()}`;
    const followUp = dialogues.filter(
      (d) => d.npcCode === "elder" && d.contextKey === awakenKey,
    );
    if (followUp.length > 0) {
      setActiveDialogue({
        npcCode: "elder",
        npcName: "Già Làng",
        contextKey: awakenKey,
        steps: followUp,
        openPathwayOnComplete: false,
      });
    }
  };

  const handleShopPurchased = (summary: NpcShopPurchaseSummary) => {
    syncedCoinRef.current = summary.remainingCoin;
    latestPosRef.current.coin = summary.remainingCoin;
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

  const ownedQuantities = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of inventory) {
      counts[entry.slug] = (counts[entry.slug] ?? 0) + entry.quantity;
    }
    return counts;
  }, [inventory]);

  const activeQuestCount = React.useMemo(
    () =>
      quests.filter(
        (q) =>
          q.status === "AVAILABLE" ||
          q.status === "IN_PROGRESS" ||
          q.status === "READY_TO_TURN_IN",
      ).length,
    [quests],
  );

  const activeShopItems = React.useMemo(() => {
    if (!activeShopNpc) return [];
    return shopItems.filter((item) => item.shopNpcCode === activeShopNpc);
  }, [activeShopNpc, shopItems]);

  const isDead = player.hp <= 0;
  const isPaused =
    isDead ||
    activePanel !== "none" ||
    activeDialogue !== null ||
    activeShopNpc !== null;

  return (
    <div className="space-y-3">
      <GameHud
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
        activeQuestCount={activeQuestCount}
        isMuted={isMuted}
        onOpenQuest={() => setActivePanel("quest")}
        onOpenInventory={() => setActivePanel("inventory")}
        onOpenMap={() => setActivePanel("map")}
        onOpenBestiary={() => setActivePanel("bestiary")}
        onToggleMute={() => setIsMuted((prev) => !prev)}
      />

      {/* Contextual Action Bar: NPC Talk Prompt, Pathway Reminder, Checkpoint Save */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/80 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {nearbyNpc ? (
            <Button
              type="button"
              size="sm"
              onClick={() => openNpcDialogue(nearbyNpc)}
            >
              <MessageSquareIcon aria-hidden="true" className="size-4" />
              <span>[E] Nói chuyện với {nearbyNpc.displayName}</span>
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">
              Tiến lại gần NPC trong làng và bấm <strong className="text-foreground">E</strong> để trò chuyện.
            </span>
          )}

          {player.pathway === "NONE" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setActivePanel("pathway")}
            >
              <SparklesIcon aria-hidden="true" className="size-4 text-primary" />
              <span>Thức tỉnh Pathway Spark</span>
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {checkpointStatus && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              {checkpointStatus}
            </Badge>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSavingCheckpoint || isDead}
            onClick={() => void persistCheckpoint()}
          >
            <SaveIcon aria-hidden="true" className="size-4" />
            <span>{isSavingCheckpoint ? "Đang lưu..." : "Lưu Checkpoint"}</span>
          </Button>
        </div>
      </div>

      <GameCanvas
        initialPlayer={canvasInitialPlayer}
        monsterDefinitions={monsters}
        hideBuiltInHud={true}
        paused={isPaused}
        externalMuted={isMuted}
        syncPatch={syncPatch}
        onHudUpdate={handleHudUpdate}
        onExpEarned={(amount) => {
          pendingExpRef.current += amount;
        }}
        onNearbyNpcChange={setNearbyNpc}
        onInteractNpc={openNpcDialogue}
      />

      {/* Modals & Panels */}
      {activeDialogue && (
        <VnDialogueModal
          open={true}
          npcCode={activeDialogue.npcCode}
          npcName={activeDialogue.npcName}
          steps={activeDialogue.steps}
          hasShop={
            activeDialogue.npcCode === "bloomer" ||
            activeDialogue.npcCode === "orin"
          }
          shopLabel={
            activeDialogue.npcCode === "orin" ? "Mở Lò Rèn Orin" : "Mở Quầy Thuốc"
          }
          onOpenShop={() => {
            const targetShop =
              activeDialogue.npcCode === "orin" ? "orin" : "bloomer";
            setActiveDialogue(null);
            setActiveShopNpc(targetShop);
          }}
          onComplete={() => {
            const shouldOpenPathway = activeDialogue.openPathwayOnComplete;
            setActiveDialogue(null);
            if (shouldOpenPathway && player.pathway === "NONE") {
              setActivePanel("pathway");
            }
          }}
          onClose={() => setActiveDialogue(null)}
        />
      )}

      <PathwaySelectorModal
        open={activePanel === "pathway"}
        saveSlotId={player.id}
        onAwakened={handlePathwayAwakened}
        onClose={() => setActivePanel("none")}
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
          onClose={() => setActiveShopNpc(null)}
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
        onClose={() => setActivePanel("none")}
      />

      <WorldMapPanel
        open={activePanel === "map"}
        currentMapId={player.currentMap}
        isWorldPurified={player.isWorldPurified}
        playerLevel={player.level}
        onClose={() => setActivePanel("none")}
      />

      <BestiaryPanel
        open={activePanel === "bestiary"}
        monsters={monsters}
        onClose={() => setActivePanel("none")}
      />

      <QuestPanel
        open={activePanel === "quest"}
        quests={quests}
        playerPathway={player.pathway}
        onClose={() => setActivePanel("none")}
      />

      <DeathOverlay
        open={isDead}
        saveSlotId={player.id}
        onRevived={handleRevived}
      />
    </div>
  );
}
