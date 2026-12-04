"use client";

import * as React from "react";
import {
  BackpackIcon,
  ShieldIcon,
  SparklesIcon,
  SwordIcon,
} from "lucide-react";
import {
  consumeItemAction,
  toggleEquipItemAction,
} from "@/app/actions/gameplay-actions";
import type { ItemType, PathwayType } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  level: number;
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
  WEAPON: "Vũ khí",
  ARMOR: "Áo giáp",
  POTION: "Thuốc",
  MATERIAL: "Nguyên liệu",
  QUEST_ITEM: "Vật phẩm nhiệm vụ",
  CRYSTAL: "Tinh thể",
};

const INFUSION_LABELS: Readonly<Record<PathwayType, string>> = {
  NONE: "",
  FLAMUS: "Hàn Flamus (+Lửa)",
  AQUAMUS: "Hàn Aquamus (+Nước)",
  BLOOMUS: "Hàn Bloomus (+Mộc)",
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
  if (item.atkBonus > 0) rows.push({ label: "Tấn công", value: `+${item.atkBonus} ATK` });
  if (item.defBonus > 0) rows.push({ label: "Phòng thủ", value: `+${item.defBonus} DEF` });
  if (item.hpRestore > 0) rows.push({ label: "Hồi máu", value: `+${item.hpRestore} HP` });
  if (item.manaRestore > 0) rows.push({ label: "Hồi Mana", value: `+${item.manaRestore} MN` });
  if (item.infusedPathway !== "NONE") {
    rows.push({
      label: "Nguyên tố",
      value: INFUSION_LABELS[item.infusedPathway],
    });
  }
  rows.push({ label: "Số lượng", value: `${item.quantity}` });
  return rows;
}

function InventoryPanelBody({
  saveSlotId,
  characterName,
  pathway,
  level,
  baseAtk,
  baseDef,
  maxHp,
  maxMana,
  items,
  onItemToggled,
  onItemConsumed,
  onClose,
}: Omit<InventoryPanelProps, "open">) {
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
          ? `Đã trang bị ${item.name}.`
          : `Đã gỡ ${item.name}.`,
      });
      onItemToggled?.({
        saveInventoryId: result.saveInventoryId,
        itemType: result.itemType,
        isEquipped: result.isEquipped,
      });
    } catch {
      setStatusMessage({
        kind: "error",
        text: "Không thể cập nhật trang bị lúc này.",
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
        text: `Đã dùng ${item.name} (+${result.hpRestored} HP, +${result.manaRestored} MN).`,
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
        text: "Không thể sử dụng vật phẩm lúc này.",
      });
    } finally {
      setIsMutating(false);
    }
  }

  return (
    <DialogContent className="border-primary/30 bg-card/95 sm:max-w-4xl">
      <DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
          <DialogTitle className="flex items-center gap-2 text-lg text-foreground">
            <BackpackIcon aria-hidden="true" className="size-5 text-primary" />
            <span>Trang Bị & Túi Đồ — {characterName}</span>
          </DialogTitle>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <Badge variant="outline">Lv.{level}</Badge>
            <Badge variant="outline" className="text-amber-300">
              ATK {effectiveStats.totalAtk}
            </Badge>
            <Badge variant="outline" className="text-sky-300">
              DEF {effectiveStats.totalDef}
            </Badge>
          </div>
        </div>
        <DialogDescription>
          Bấm vào một ô vật phẩm trong lưới túi đồ để phóng lớn hình ảnh, xem Lore và
          trang bị hoặc sử dụng.
        </DialogDescription>
      </DialogHeader>

      {statusMessage && (
        <p
          role={statusMessage.kind === "error" ? "alert" : "status"}
          className={
            statusMessage.kind === "error"
              ? "rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              : "rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300"
          }
        >
          {statusMessage.text}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
        {/* Left: Minecraft-style Equipment Slots + Bag Grid */}
        <div className="space-y-4 rounded-xl border border-border bg-muted/35 p-3.5">
          {/* Equipped Gear Slots */}
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Ô Trang Bị Đang Mặc
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!equippedWeapon}
                onClick={() =>
                  equippedWeapon && setSelectedId(equippedWeapon.saveInventoryId)
                }
                aria-label={
                  equippedWeapon
                    ? `Ô Vũ khí đang mặc: ${equippedWeapon.name}`
                    : "Ô Vũ khí trống"
                }
                className={cn(
                  "flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors",
                  equippedWeapon
                    ? "border-primary/40 bg-background/80 hover:border-primary"
                    : "border-dashed border-border bg-background/40 text-muted-foreground",
                )}
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded border border-border bg-muted/60">
                  {equippedWeapon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getSpriteSrc(resolveItemSprite(equippedWeapon.iconKey))}
                      alt={equippedWeapon.name}
                      width={28}
                      height={28}
                      className="pixel-art size-7 object-contain"
                    />
                  ) : (
                    <SwordIcon aria-hidden="true" className="size-4 opacity-50" />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="block text-[11px] text-muted-foreground">
                    Vũ khí
                  </span>
                  <span className="block truncate text-xs font-medium text-foreground">
                    {equippedWeapon ? equippedWeapon.name : "Chưa trang bị"}
                  </span>
                </div>
              </button>

              <button
                type="button"
                disabled={!equippedArmor}
                onClick={() =>
                  equippedArmor && setSelectedId(equippedArmor.saveInventoryId)
                }
                aria-label={
                  equippedArmor
                    ? `Ô Áo giáp đang mặc: ${equippedArmor.name}`
                    : "Ô Áo giáp trống"
                }
                className={cn(
                  "flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors",
                  equippedArmor
                    ? "border-primary/40 bg-background/80 hover:border-primary"
                    : "border-dashed border-border bg-background/40 text-muted-foreground",
                )}
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded border border-border bg-muted/60">
                  {equippedArmor ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getSpriteSrc(resolveItemSprite(equippedArmor.iconKey))}
                      alt={equippedArmor.name}
                      width={28}
                      height={28}
                      className="pixel-art size-7 object-contain"
                    />
                  ) : (
                    <ShieldIcon aria-hidden="true" className="size-4 opacity-50" />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="block text-[11px] text-muted-foreground">
                    Áo giáp
                  </span>
                  <span className="block truncate text-xs font-medium text-foreground">
                    {equippedArmor ? equippedArmor.name : "Chưa trang bị"}
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Minecraft-style Grid */}
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Lưới Túi Đồ ({items.length}/{BAG_GRID_SLOTS})
            </p>
            <div
              role="grid"
              aria-label="Lưới ô túi đồ"
              className="grid grid-cols-4 gap-2 sm:grid-cols-5"
            >
              {bagSlots.map((slotItem, index) => {
                if (!slotItem) {
                  return (
                    <div
                      key={`empty-slot-${index}`}
                      aria-hidden="true"
                      className="aspect-square rounded-lg border border-border/60 bg-[#0b0d16] shadow-inner"
                    />
                  );
                }

                const isSelected =
                  selectedItem?.saveInventoryId === slotItem.saveInventoryId;

                return (
                  <button
                    key={slotItem.saveInventoryId}
                    type="button"
                    aria-label={`Chọn ${slotItem.name}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedId(slotItem.saveInventoryId);
                      setStatusMessage(null);
                    }}
                    className={cn(
                      "relative flex aspect-square items-center justify-center rounded-lg border p-2 transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      isSelected
                        ? "border-primary bg-primary/20 shadow-md"
                        : "border-border bg-[#121626] hover:border-primary/50 hover:bg-[#191f34]",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getSpriteSrc(resolveItemSprite(slotItem.iconKey))}
                      alt={slotItem.name}
                      width={36}
                      height={36}
                      className="pixel-art size-9 object-contain"
                    />
                    {slotItem.isEquipped && (
                      <span
                        title="Đang trang bị"
                        className="absolute top-1 left-1 rounded bg-primary px-1 font-mono text-[10px] font-bold text-primary-foreground"
                      >
                        E
                      </span>
                    )}
                    {slotItem.quantity > 1 && (
                      <span className="absolute right-1 bottom-0.5 font-mono text-[11px] font-bold text-foreground drop-shadow">
                        ×{slotItem.quantity}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Empty Inspector Panel until an item is clicked */}
        <aside
          aria-label="Chi tiết vật phẩm đã chọn"
          aria-live="polite"
          className="flex flex-col justify-between rounded-xl border border-border bg-background/70 p-4"
        >
          {selectedItem ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-xl border border-border/80 bg-muted/40 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getSpriteSrc(resolveItemSprite(selectedItem.iconKey))}
                  alt={`Phóng lớn ${selectedItem.name}`}
                  width={96}
                  height={96}
                  className="pixel-art size-24 object-contain"
                />
                <div className="space-y-1 text-center">
                  <h3 className="text-base font-bold text-foreground">
                    {selectedItem.name}
                  </h3>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <Badge variant="secondary" className="text-xs">
                      {ITEM_TYPE_LABELS[selectedItem.type]}
                    </Badge>
                    {selectedItem.isEquipped && (
                      <Badge variant="default" className="text-xs">
                        Đang trang bị
                      </Badge>
                    )}
                    {selectedItem.infusedPathway !== "NONE" && (
                      <Badge variant="outline" className="gap-1 text-xs text-primary">
                        <SparklesIcon aria-hidden="true" className="size-3" />
                        <span>{selectedItem.infusedPathway}</span>
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Lore
                </p>
                <p className="text-sm leading-relaxed text-foreground">
                  {selectedItem.lore}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Chỉ số chi tiết
                </p>
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  {formatDetailedStats(selectedItem).map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-lg border border-border/70 bg-muted/35 px-2.5 py-2"
                    >
                      <dt className="text-muted-foreground">{stat.label}</dt>
                      <dd className="font-mono font-semibold text-primary">
                        {stat.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center">
              <div className="flex size-16 items-center justify-center rounded-xl border border-dashed border-border bg-muted/20">
                <BackpackIcon
                  aria-hidden="true"
                  className="size-7 text-muted-foreground/60"
                />
              </div>
              <p className="max-w-56 text-sm text-muted-foreground">
                Chọn một vật phẩm trong lưới túi đồ để phóng lớn hình ảnh, xem Lore
                và chỉ số chi tiết.
              </p>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
            {selectedItem &&
              (selectedItem.type === "WEAPON" ||
                selectedItem.type === "ARMOR") && (
                <Button
                  type="button"
                  size="sm"
                  disabled={isMutating}
                  onClick={() => handleToggleEquip(selectedItem)}
                >
                  {selectedItem.isEquipped ? "Gỡ trang bị" : "Trang bị"}
                </Button>
              )}

            {selectedItem && selectedItem.type === "POTION" && (
              <Button
                type="button"
                size="sm"
                disabled={isMutating}
                onClick={() => handleConsume(selectedItem)}
              >
                Sử dụng
              </Button>
            )}

            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </aside>
      </div>
    </DialogContent>
  );
}

/**
 * Minecraft-style equipment & bag grid paired with an adjacent inspector panel
 * showing enlarged pixel sprite, Lore, detailed stats, and Equip/Consume actions.
 */
export function InventoryPanel({
  open,
  saveSlotId,
  characterName,
  pathway,
  level,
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
          level={level}
          baseAtk={baseAtk}
          baseDef={baseDef}
          maxHp={maxHp}
          maxMana={maxMana}
          items={items}
          onItemToggled={onItemToggled}
          onItemConsumed={onItemConsumed}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
