"use client";

import * as React from "react";
import { CoinsIcon, MinusIcon, PlusIcon, ShoppingBagIcon } from "lucide-react";
import { buyNpcItemAction } from "@/app/actions/gameplay-actions";
import type { ItemType } from "@/generated/prisma/enums";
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

export interface ShopItemData {
  id: string;
  slug: string;
  name: string;
  type: ItemType;
  lore: string;
  iconKey: string;
  buyPrice: number;
  atkBonus: number;
  defBonus: number;
  hpRestore: number;
  manaRestore: number;
}

export interface NpcShopPurchaseSummary {
  saveInventoryId: string;
  itemSlug: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalCost: number;
  remainingCoin: number;
}

export interface NpcShopModalProps {
  open: boolean;
  saveSlotId: string;
  npcCode: "bloomer" | "orin";
  npcName: string;
  playerCoin: number;
  items: readonly ShopItemData[];
  ownedQuantities?: Readonly<Record<string, number>>;
  onPurchased: (summary: NpcShopPurchaseSummary) => void;
  onClose: () => void;
}

const ITEM_TYPE_LABELS: Readonly<Record<ItemType, string>> = {
  WEAPON: "Weapon",
  ARMOR: "Armor",
  POTION: "Potion",
  MATERIAL: "Material",
  QUEST_ITEM: "Quest Item",
  CRYSTAL: "Crystal",
};

function resolveItemSprite(iconKey: string): SpriteKey {
  if (isValidSpriteKey(iconKey)) {
    return iconKey;
  }
  return "item-hp-potion";
}

function formatItemStats(item: ShopItemData): string[] {
  const stats: string[] = [];
  if (item.atkBonus > 0) stats.push(`+${item.atkBonus} ATK`);
  if (item.defBonus > 0) stats.push(`+${item.defBonus} DEF`);
  if (item.hpRestore > 0) stats.push(`+${item.hpRestore} HP`);
  if (item.manaRestore > 0) stats.push(`+${item.manaRestore} MN`);
  return stats;
}

function NpcShopBody({
  saveSlotId,
  npcCode,
  npcName,
  playerCoin,
  items,
  ownedQuantities,
  onPurchased,
  onClose,
}: Omit<NpcShopModalProps, "open">) {
  const [quantities, setQuantities] = React.useState<Record<string, number>>(
    {},
  );
  const [pendingSlug, setPendingSlug] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const npcSpriteKey: SpriteKey =
    npcCode === "orin" ? "npc-orin" : "npc-bloomer";
  const npcPortraitSrc = React.useMemo(
    () => getSpriteSrc(npcSpriteKey),
    [npcSpriteKey],
  );
  const shopTitle =
    npcCode === "orin" ? `${npcName}'s Smithy` : `${npcName}'s Apothecary`;
  const shopSubtitle =
    npcCode === "orin"
      ? "Hand-forged blades and armor built to endure the Late-Night Woods."
      : "Freshly brewed HP potions, Mana elixirs, and plague antidotes.";

  function getQuantity(slug: string): number {
    return quantities[slug] ?? 1;
  }

  function adjustQuantity(slug: string, delta: number) {
    setQuantities((prev) => {
      const current = prev[slug] ?? 1;
      const next = Math.min(99, Math.max(1, current + delta));
      return { ...prev, [slug]: next };
    });
  }

  async function handleBuy(item: ShopItemData) {
    if (pendingSlug) return;
    const quantity = getQuantity(item.slug);
    setStatusMessage(null);
    setPendingSlug(item.slug);

    try {
      const result = await buyNpcItemAction({
        saveSlotId,
        npcCode,
        itemSlug: item.slug,
        quantity,
      });

      if (!result.ok) {
        setStatusMessage({ kind: "error", text: result.error });
        return;
      }

      setStatusMessage({
        kind: "success",
        text: `Purchased ${result.quantity}× ${result.itemName} (-${result.totalCost} Coin).`,
      });
      setQuantities((prev) => ({ ...prev, [item.slug]: 1 }));
      onPurchased({
        saveInventoryId: result.saveInventoryId,
        itemSlug: result.itemSlug,
        itemName: result.itemName,
        quantity: result.quantity,
        unitPrice: result.unitPrice,
        totalCost: result.totalCost,
        remainingCoin: result.remainingCoin,
      });
    } catch {
      setStatusMessage({
        kind: "error",
        text: "Unable to complete transaction right now. Please try again.",
      });
    } finally {
      setPendingSlug(null);
    }
  }

  return (
    <DialogContent className="border-primary/30 bg-card/95 sm:max-w-2xl">
      <DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
          <div className="flex items-center gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={npcPortraitSrc}
                alt={npcName}
                width={36}
                height={36}
                className="pixel-art size-9 object-contain"
              />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-2 text-lg text-foreground">
                <ShoppingBagIcon
                  aria-hidden="true"
                  className="size-4 text-primary"
                />
                <span>{shopTitle}</span>
              </DialogTitle>
              <DialogDescription>{shopSubtitle}</DialogDescription>
            </div>
          </div>

          <Badge
            variant="outline"
            className="gap-1.5 border-primary/50 bg-primary/15 px-3 py-1 font-mono text-sm text-primary"
          >
            <CoinsIcon aria-hidden="true" className="size-4" />
            <span>{playerCoin} Coin</span>
          </Badge>
        </div>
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

      {items.length === 0 ? (
        <div className="rounded-xl border border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
          This shop has no items available for sale right now.
        </div>
      ) : (
        <ul className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
          {items.map((item) => {
            const quantity = getQuantity(item.slug);
            const totalCost = item.buyPrice * quantity;
            const canAfford = playerCoin >= totalCost;
            const ownedCount = ownedQuantities?.[item.slug] ?? 0;
            const stats = formatItemStats(item);
            const isBuying = pendingSlug === item.slug;

            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-muted/35 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-border bg-background/80 p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getSpriteSrc(resolveItemSprite(item.iconKey))}
                      alt={item.name}
                      width={32}
                      height={32}
                      className="pixel-art size-8 object-contain"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {item.name}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {ITEM_TYPE_LABELS[item.type]}
                      </Badge>
                      {stats.map((stat) => (
                        <Badge
                          key={stat}
                          variant="outline"
                          className="font-mono text-xs text-primary"
                        >
                          {stat}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.lore}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      Unit price: <span className="text-primary">{item.buyPrice} Coin</span>
                      {ownedCount > 0 && ` • Owned: ${ownedCount}`}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2">
                  <div className="flex items-center rounded-lg border border-border bg-background/70">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Decrease quantity for ${item.name}`}
                      disabled={quantity <= 1 || Boolean(pendingSlug)}
                      onClick={() => adjustQuantity(item.slug, -1)}
                    >
                      <MinusIcon aria-hidden="true" className="size-3" />
                    </Button>
                    <span
                      aria-label={`Quantity for ${item.name}`}
                      className="min-w-7 text-center font-mono text-xs text-foreground"
                    >
                      {quantity}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Increase quantity for ${item.name}`}
                      disabled={quantity >= 99 || Boolean(pendingSlug)}
                      onClick={() => adjustQuantity(item.slug, 1)}
                    >
                      <PlusIcon aria-hidden="true" className="size-3" />
                    </Button>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={!canAfford || Boolean(pendingSlug)}
                    onClick={() => handleBuy(item)}
                  >
                    {isBuying
                      ? "Buying..."
                      : canAfford
                        ? `Buy (${totalCost})`
                        : `Not Enough Coin (${totalCost})`}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex justify-end border-t border-border pt-3">
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Leave Shop
        </Button>
      </div>
    </DialogContent>
  );
}

/**
 * NPC Shop modal for Bloomer (potions) and Orin (weapons/armor), reading live DB
 * prices and executing purchases via `buyNpcItemAction`.
 */
export function NpcShopModal({
  open,
  saveSlotId,
  npcCode,
  npcName,
  playerCoin,
  items,
  ownedQuantities,
  onPurchased,
  onClose,
}: NpcShopModalProps) {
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
        <NpcShopBody
          key={`${saveSlotId}:${npcCode}`}
          saveSlotId={saveSlotId}
          npcCode={npcCode}
          npcName={npcName}
          playerCoin={playerCoin}
          items={items}
          ownedQuantities={ownedQuantities}
          onPurchased={onPurchased}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
