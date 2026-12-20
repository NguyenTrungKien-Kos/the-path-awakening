"use client";

import * as React from "react";
import {
  BackpackIcon,
  ShieldIcon,
  SparklesIcon,
  SwordIcon,
  XIcon,
} from "lucide-react";
import {
  consumeItemAction,
  toggleEquipItemAction,
} from "@/app/actions/gameplay-actions";
import type { ItemType, PathwayType } from "@/generated/prisma/enums";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
  GameSlotFrame,
} from "@/components/ui/tiny-swords";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import { computeEffectiveStats } from "@/lib/game/mechanics";
import { cn } from "@/lib/utils";

export interface InventoryItemEntry {
  saveInventoryId: string;
  itemId: string;
  slug: string;
  name: string;
  type: ItemType;
  lore: string;
  iconKey: string;
  quantity: number;
  isEquipped: boolean;
  infusedPathway: PathwayType;
  atkBonus: number;
  defBonus: number;
  hpRestore: number;
  manaRestore: number;
}

export interface InventoryPanelProps {
  open: boolean;
  saveSlotId: string;
  characterName: string;
  pathway: PathwayType;
  level?: number;
  baseAtk: number;
  baseDef: number;
  maxHp: number;
  maxMana: number;
  items: readonly InventoryItemEntry[];
  onItemToggled?: (result: {
    saveInventoryId: string;
    itemType: ItemType;
    isEquipped: boolean;
  }) => void;
  onItemConsumed?: (result: {
    saveInventoryId: string;
    remainingQuantity: number;
    hp: number;
    mana: number;
  }) => void;
  onClose: () => void;
}

const BAG_GRID_SLOTS = 20;

const ITEM_TYPE_LABELS: Readonly<Record<ItemType, string>> = {
  WEAPON: "Weapon",
  ARMOR: "Armor",
  POTION: "Potion",
  MATERIAL: "Material",
  QUEST_ITEM: "Quest Item",
  CRYSTAL: "Crystal",
};

const INFUSION_LABELS: Readonly<Record<PathwayType, string>> = {
  NONE: "",
  FLAMUS: "Infused Flamus (+Fire)",
  AQUAMUS: "Infused Aquamus (+Water)",
  BLOOMUS: "Infused Bloomus (+Nature)",
};

function resolveItemSprite(iconKey: string): SpriteKey {
  if (isValidSpriteKey(iconKey)) {
    return iconKey;
  }
  return "item-rusty-sword";
}

function formatDetailedStats(item: InventoryItemEntry): Array<{
  label: string;
  value: string;
}> {
  const rows: Array<{ label: string; value: string }> = [];
  if (item.atkBonus > 0) rows.push({ label: "Attack", value: `+${item.atkBonus} ATK` });
  if (item.defBonus > 0) rows.push({ label: "Defense", value: `+${item.defBonus} DEF` });
  if (item.hpRestore > 0) rows.push({ label: "Restore HP", value: `+${item.hpRestore} HP` });
  if (item.manaRestore > 0) rows.push({ label: "Restore Mana", value: `+${item.manaRestore} MN` });
  if (item.infusedPathway !== "NONE") {
    rows.push({
      label: "Element",
      value: INFUSION_LABELS[item.infusedPathway],
    });
  }
  rows.push({ label: "Quantity", value: `${item.quantity}` });
  return rows;
}

function InventoryPanelBody({
  saveSlotId,
  characterName,
  pathway,
  baseAtk,
  baseDef,
  maxHp,
  maxMana,
  items,
  onItemToggled,
  onItemConsumed,
}: Omit<InventoryPanelProps, "open" | "onClose" | "level">) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [isMutating, setIsMutating] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const equippedWeapon = items.find(
    (entry) => entry.isEquipped && entry.type === "WEAPON",
  );
  const equippedArmor = items.find(
    (entry) => entry.isEquipped && entry.type === "ARMOR",
  );

  const effectiveStats = computeEffectiveStats({
    baseAtk,
    baseDef,
    maxHp,
    maxMana,
    weaponAtkBonus: equippedWeapon?.atkBonus ?? 0,
    weaponDefBonus: equippedWeapon?.defBonus ?? 0,
    armorDefBonus: equippedArmor?.defBonus ?? 0,
    weaponInfusedPathway: equippedWeapon?.infusedPathway ?? "NONE",
    playerPathway: pathway,
  });

  const selectedItem =
    items.find((entry) => entry.saveInventoryId === selectedId) ?? null;

  const bagSlots = Array.from({ length: BAG_GRID_SLOTS }, (_, index) => {
    return items[index] ?? null;
  });

  async function handleToggleEquip(item: InventoryItemEntry) {
    if (isMutating) return;
    setStatusMessage(null);
    setIsMutating(true);
    try {
      const result = await toggleEquipItemAction({
        saveSlotId,
        saveInventoryId: item.saveInventoryId,
      });

      if (!result.ok) {
        setStatusMessage({ kind: "error", text: result.error });
        return;
      }

      setStatusMessage({
        kind: "success",
        text: result.isEquipped
          ? `Equipped ${item.name}.`
          : `Unequipped ${item.name}.`,
      });
      onItemToggled?.({
        saveInventoryId: result.saveInventoryId,
        itemType: result.itemType,
        isEquipped: result.isEquipped,
      });
    } catch {
      setStatusMessage({
        kind: "error",
        text: "Unable to update equipment right now.",
      });
    } finally {
      setIsMutating(false);
    }
  }

  async function handleConsume(item: InventoryItemEntry) {
    if (isMutating) return;
    setStatusMessage(null);
    setIsMutating(true);
    try {
      const result = await consumeItemAction({
        saveSlotId,
        saveInventoryId: item.saveInventoryId,
      });

      if (!result.ok) {
        setStatusMessage({ kind: "error", text: result.error });
        return;
      }

      setStatusMessage({
        kind: "success",
        text: `Used ${item.name} (+${result.hpRestored} HP, +${result.manaRestored} MN).`,
      });
      onItemConsumed?.({
        saveInventoryId: result.saveInventoryId,
        remainingQuantity: result.remainingQuantity,
        hp: result.hp,
        mana: result.mana,
      });
    } catch {
      setStatusMessage({
        kind: "error",
        text: "Unable to use this item right now.",
      });
    } finally {
      setIsMutating(false);
    }
  }

  return (
    <DialogContent
      showCloseButton={false}
      className="overflow-x-hidden border-0 bg-transparent p-0 shadow-none sm:max-w-4xl [@media(max-height:500px)]:w-[min(38rem,82vw)] [@media(max-height:500px)]:max-w-[82vw] [@media(max-height:500px)]:max-h-[78dvh]"
    >
      <GamePanel
        variant="wood-table"
        scale="md"
        className="ts-mobile-frame w-full min-w-0 overflow-hidden drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
      >
        <div className="min-w-0 space-y-4 [@media(max-height:500px)]:space-y-1.5">
          <DialogHeader>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 [@media(max-height:500px)]:flex-nowrap [@media(max-height:500px)]:gap-1.5">
              <DialogTitle asChild>
                <GameRibbonTitle
                  color="yellow"
                  size="small"
                  as="h2"
                  className="min-w-0 [@media(max-height:500px)]:min-h-6 [@media(max-height:500px)]:flex-1 [@media(max-height:500px)]:text-[11px]"
                >
                  <BackpackIcon aria-hidden="true" className="mr-1.5 size-4 shrink-0 [@media(max-height:500px)]:size-3.5" />
                  <span className="truncate">Equipment &amp; Inventory — {characterName}</span>
                </GameRibbonTitle>
              </DialogTitle>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5 font-mono text-xs [@media(max-height:500px)]:flex-nowrap [@media(max-height:500px)]:gap-1">
                <GameRibbonTitle
                  color="red"
                  size="tag"
                  as="span"
                  className="[@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
                >
                  ATK {effectiveStats.totalAtk}
                </GameRibbonTitle>
                <GameRibbonTitle
                  color="blue"
                  size="tag"
                  as="span"
                  className="[@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
                >
                  DEF {effectiveStats.totalDef}
                </GameRibbonTitle>
                <DialogClose asChild>
                  <GameButton
                    type="button"
                    variant="red"
                    size="tiny"
                    shape="square"
                    aria-label="Close dialog"
                    className="shrink-0 [@media(max-height:500px)]:size-7"
                    icon={<XIcon aria-hidden="true" className="size-3.5" />}
                  />
                </DialogClose>
              </div>
            </div>
            <DialogDescription className="text-sm text-[#e5d5b5] [@media(max-height:500px)]:hidden">
              Click an item slot in the bag grid to enlarge its sprite, read its
              Lore, and equip or consume it.
            </DialogDescription>
          </DialogHeader>

          {statusMessage && (
            <p
              role={statusMessage.kind === "error" ? "alert" : "status"}
              className={
                statusMessage.kind === "error"
                  ? "rounded-lg border-2 border-red-400/60 bg-red-950/75 px-3 py-2 text-sm text-red-200"
                  : "rounded-lg border-2 border-emerald-400/50 bg-emerald-950/75 px-3 py-2 text-sm text-emerald-200"
              }
            >
              {statusMessage.text}
            </p>
          )}

          <div className="grid min-w-0 gap-4 sm:grid-cols-[1.1fr_0.9fr] [@media(max-height:500px)]:max-h-[58dvh] [@media(max-height:500px)]:grid-cols-[auto_minmax(0,1fr)] [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:overflow-x-hidden [@media(max-height:500px)]:overflow-y-auto [@media(max-height:500px)]:pr-0.5">
            {/* Left: WoodTable_Slots Equipment + Bag Grid */}
            <div className="min-w-0 space-y-4 rounded-xl border border-amber-200/15 bg-black/25 p-3.5 [@media(max-height:500px)]:space-y-1.5 [@media(max-height:500px)]:p-1.5">
              {/* Equipped Gear Slots */}
              <div className="space-y-2 [@media(max-height:500px)]:space-y-1">
                <p className="text-xs font-bold tracking-wide text-amber-200 uppercase [@media(max-height:500px)]:text-[10px]">
                  Equipped Gear
                </p>
                <div className="grid grid-cols-2 gap-2.5 [@media(max-height:500px)]:gap-1">
                  <button
                    type="button"
                    disabled={!equippedWeapon}
                    onClick={() =>
                      equippedWeapon &&
                      setSelectedId(equippedWeapon.saveInventoryId)
                    }
                    aria-label={
                      equippedWeapon
                        ? `Equipped weapon slot: ${equippedWeapon.name}`
                        : "Empty weapon slot"
                    }
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:p-1",
                      equippedWeapon
                        ? "ts-cursor-pointer border-amber-300/45 bg-black/35 hover:border-amber-300"
                        : "border-dashed border-amber-200/20 bg-black/20 text-[#d9ceb8]/60",
                    )}
                  >
                    <GameSlotFrame
                      variant="wood-table"
                      size="sm"
                      className="[@media(max-height:500px)]:size-8 [@media(max-height:500px)]:p-0.5"
                    >
                      {equippedWeapon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={getSpriteSrc(
                            resolveItemSprite(equippedWeapon.iconKey),
                          )}
                          alt={equippedWeapon.name}
                          width={28}
                          height={28}
                          className="pixel-art size-7 object-contain [@media(max-height:500px)]:size-5"
                        />
                      ) : (
                        <SwordIcon
                          aria-hidden="true"
                          className="size-4 opacity-50"
                        />
                      )}
                    </GameSlotFrame>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[#d9ceb8] [@media(max-height:500px)]:text-[9px]">
                        Weapon
                      </span>
                      <span className="block truncate text-xs font-semibold text-[#fff8ea] [@media(max-height:500px)]:max-w-14 [@media(max-height:500px)]:text-[10px]">
                        {equippedWeapon ? equippedWeapon.name : "Empty"}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!equippedArmor}
                    onClick={() =>
                      equippedArmor &&
                      setSelectedId(equippedArmor.saveInventoryId)
                    }
                    aria-label={
                      equippedArmor
                        ? `Equipped armor slot: ${equippedArmor.name}`
                        : "Empty armor slot"
                    }
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:p-1",
                      equippedArmor
                        ? "ts-cursor-pointer border-amber-300/45 bg-black/35 hover:border-amber-300"
                        : "border-dashed border-amber-200/20 bg-black/20 text-[#d9ceb8]/60",
                    )}
                  >
                    <GameSlotFrame
                      variant="wood-table"
                      size="sm"
                      className="[@media(max-height:500px)]:size-8 [@media(max-height:500px)]:p-0.5"
                    >
                      {equippedArmor ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={getSpriteSrc(
                            resolveItemSprite(equippedArmor.iconKey),
                          )}
                          alt={equippedArmor.name}
                          width={28}
                          height={28}
                          className="pixel-art size-7 object-contain [@media(max-height:500px)]:size-5"
                        />
                      ) : (
                        <ShieldIcon
                          aria-hidden="true"
                          className="size-4 opacity-50"
                        />
                      )}
                    </GameSlotFrame>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-[#d9ceb8] [@media(max-height:500px)]:text-[9px]">
                        Armor
                      </span>
                      <span className="block truncate text-xs font-semibold text-[#fff8ea] [@media(max-height:500px)]:max-w-14 [@media(max-height:500px)]:text-[10px]">
                        {equippedArmor ? equippedArmor.name : "Empty"}
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* WoodTable_Slots Bag Grid */}
              <div className="space-y-2 [@media(max-height:500px)]:space-y-1">
                <p className="text-xs font-bold tracking-wide text-amber-200 uppercase [@media(max-height:500px)]:text-[10px]">
                  Bag Grid ({items.length}/{BAG_GRID_SLOTS})
                </p>
                <div
                  role="grid"
                  aria-label="Inventory grid"
                  className="grid grid-cols-4 gap-2 sm:grid-cols-5 [@media(max-height:500px)]:w-fit [@media(max-height:500px)]:grid-cols-5 [@media(max-height:500px)]:gap-1"
                >
                  {bagSlots.map((slotItem, index) => {
                    if (!slotItem) {
                      return (
                        <GameSlotFrame
                          key={`empty-slot-${index}`}
                          variant="wood-table"
                          size="md"
                          aria-hidden="true"
                          className="aspect-square h-auto w-full opacity-55 [@media(max-height:500px)]:size-8 [@media(max-height:500px)]:p-0.5"
                        />
                      );
                    }

                    const isSelected =
                      selectedItem?.saveInventoryId === slotItem.saveInventoryId;

                    return (
                      <GameSlotFrame
                        key={slotItem.saveInventoryId}
                        variant="wood-table"
                        size="md"
                        selected={isSelected}
                        aria-label={`Select ${slotItem.name}`}
                        badge={
                          slotItem.quantity > 1
                            ? `×${slotItem.quantity}`
                            : undefined
                        }
                        onClick={() => {
                          setSelectedId(slotItem.saveInventoryId);
                          setStatusMessage(null);
                        }}
                        className="aspect-square h-auto w-full [@media(max-height:500px)]:size-8 [@media(max-height:500px)]:p-0.5"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getSpriteSrc(resolveItemSprite(slotItem.iconKey))}
                          alt={slotItem.name}
                          width={36}
                          height={36}
                          className="pixel-art size-9 object-contain [@media(max-height:500px)]:size-5"
                        />
                        {slotItem.isEquipped && (
                          <span
                            title="Equipped"
                            className="absolute top-0.5 left-0.5 rounded bg-amber-400 px-1 font-mono text-[10px] font-bold text-[#1b1109]"
                          >
                            E
                          </span>
                        )}
                      </GameSlotFrame>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: SpecialPaper Inspector Panel */}
            <aside
              aria-label="Selected item details"
              aria-live="polite"
              className="min-w-0"
            >
              <GamePanel
                variant="special-paper"
                scale="sm"
                className="flex h-full w-full min-w-0 flex-col justify-between overflow-hidden"
              >
                {selectedItem ? (
                  <div className="min-w-0 space-y-4 [@media(max-height:500px)]:space-y-1.5">
                    <div className="flex flex-col items-center gap-3 rounded-lg border border-amber-200/15 bg-black/25 p-4 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:p-1.5">
                      <GameSlotFrame
                        variant="banner"
                        size="lg"
                        className="size-24 [@media(max-height:500px)]:size-11"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getSpriteSrc(
                            resolveItemSprite(selectedItem.iconKey),
                          )}
                          alt={`Enlarged ${selectedItem.name}`}
                          width={72}
                          height={72}
                          className="pixel-art size-18 object-contain [@media(max-height:500px)]:size-8"
                        />
                      </GameSlotFrame>
                      <div className="min-w-0 space-y-1.5 text-center [@media(max-height:500px)]:space-y-1 [@media(max-height:500px)]:text-left">
                        <h3 className="truncate text-base font-bold text-[#fff8ea] [@media(max-height:500px)]:text-xs">
                          {selectedItem.name}
                        </h3>
                        <div className="flex flex-wrap items-center justify-center gap-1.5 [@media(max-height:500px)]:justify-start [@media(max-height:500px)]:gap-1">
                          <GameRibbonTitle
                            color="black"
                            size="tag"
                            as="span"
                            className="min-h-6 text-[11px] [@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
                          >
                            {ITEM_TYPE_LABELS[selectedItem.type]}
                          </GameRibbonTitle>
                          {selectedItem.isEquipped && (
                            <GameRibbonTitle
                              color="yellow"
                              size="tag"
                              as="span"
                              className="min-h-6 text-[11px] [@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
                            >
                              Equipped
                            </GameRibbonTitle>
                          )}
                          {selectedItem.infusedPathway !== "NONE" && (
                            <GameRibbonTitle
                              color="purple"
                              size="tag"
                              as="span"
                              className="min-h-6 text-[11px] [@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
                            >
                              <SparklesIcon
                                aria-hidden="true"
                                className="mr-1 size-3"
                              />
                              <span>{selectedItem.infusedPathway}</span>
                            </GameRibbonTitle>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1 [@media(max-height:500px)]:space-y-0.5">
                      <p className="text-xs font-bold tracking-wide text-amber-200 uppercase [@media(max-height:500px)]:text-[10px]">
                        Lore
                      </p>
                      <p className="text-sm leading-relaxed break-words text-[#f6ecd7] [@media(max-height:500px)]:text-[11px] [@media(max-height:500px)]:leading-snug">
                        {selectedItem.lore}
                      </p>
                    </div>

                    <div className="min-w-0 space-y-2 [@media(max-height:500px)]:space-y-0.5">
                      <p className="text-xs font-bold tracking-wide text-amber-200 uppercase [@media(max-height:500px)]:text-[10px]">
                        Detailed Stats
                      </p>
                      <dl className="grid grid-cols-2 gap-2 text-xs [@media(max-height:500px)]:gap-1 [@media(max-height:500px)]:text-[10px]">
                        {formatDetailedStats(selectedItem).map((stat) => (
                          <div
                            key={stat.label}
                            className="min-w-0 rounded border border-amber-200/15 bg-black/30 px-2.5 py-2 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-0.5"
                          >
                            <dt className="text-[#d9ceb8]">{stat.label}</dt>
                            <dd className="truncate font-mono font-semibold text-amber-300">
                              {stat.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center [@media(max-height:500px)]:py-4">
                    <GameSlotFrame variant="wood-table" size="md">
                      <BackpackIcon
                        aria-hidden="true"
                        className="size-6 text-amber-200/60"
                      />
                    </GameSlotFrame>
                    <p className="max-w-56 text-sm text-[#d9ceb8] [@media(max-height:500px)]:text-xs">
                      Select an item from the bag grid to enlarge its sprite, view
                      Lore, and inspect stats.
                    </p>
                  </div>
                )}

                {selectedItem &&
                  (selectedItem.type === "WEAPON" ||
                    selectedItem.type === "ARMOR" ||
                    selectedItem.type === "POTION") && (
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-amber-200/15 pt-3 [@media(max-height:500px)]:mt-1.5 [@media(max-height:500px)]:pt-1.5">
                      {(selectedItem.type === "WEAPON" ||
                        selectedItem.type === "ARMOR") && (
                        <GameButton
                          type="button"
                          variant="blue"
                          size="big"
                          disabled={isMutating}
                          onClick={() => handleToggleEquip(selectedItem)}
                          className="min-h-10 text-xs [@media(max-height:500px)]:min-h-8 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:text-[11px]"
                        >
                          {selectedItem.isEquipped ? "Unequip" : "Equip"}
                        </GameButton>
                      )}

                      {selectedItem.type === "POTION" && (
                        <GameButton
                          type="button"
                          variant="blue"
                          size="big"
                          disabled={isMutating}
                          onClick={() => handleConsume(selectedItem)}
                          className="min-h-10 text-xs [@media(max-height:500px)]:min-h-8 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:text-[11px]"
                        >
                          Use
                        </GameButton>
                      )}
                    </div>
                  )}
              </GamePanel>
            </aside>
          </div>
        </div>
      </GamePanel>
    </DialogContent>
  );
}

/**
 * Minecraft-style equipment & bag grid in a Tiny Swords `WoodTable` + `WoodTable_Slots`
 * panel paired with an adjacent `SpecialPaper` inspector.
 */
export function InventoryPanel({
  open,
  saveSlotId,
  characterName,
  pathway,
  baseAtk,
  baseDef,
  maxHp,
  maxMana,
  items,
  onItemToggled,
  onItemConsumed,
  onClose,
}: InventoryPanelProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      {open && (
        <InventoryPanelBody
          key={saveSlotId}
          saveSlotId={saveSlotId}
          characterName={characterName}
          pathway={pathway}
          baseAtk={baseAtk}
          baseDef={baseDef}
          maxHp={maxHp}
          maxMana={maxMana}
          items={items}
          onItemToggled={onItemToggled}
          onItemConsumed={onItemConsumed}
        />
      )}
    </Dialog>
  );
}
