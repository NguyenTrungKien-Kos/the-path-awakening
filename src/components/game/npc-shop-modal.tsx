"use client";

import * as React from "react";
import { MinusIcon, PlusIcon, ShoppingBagIcon, XIcon } from "lucide-react";
import { buyNpcItemAction } from "@/app/actions/gameplay-actions";
import type { ItemType } from "@/generated/prisma/enums";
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
  TINY_SWORDS_ICONS,
} from "@/components/ui/tiny-swords";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import type { UiSoundKey } from "@/lib/game/audio/sound-engine";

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
  onUiSound?: (key: UiSoundKey) => void;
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
  onUiSound,
}: Omit<NpcShopModalProps, "open" | "onClose">) {
  const [quantities, setQuantities] = React.useState<Record<string, number>>(
    {},
  );
  const [pendingSlug, setPendingSlug] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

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
    onUiSound?.("ui-interact");
    setQuantities((prev) => {
      const current = prev[slug] ?? 1;
      const next = Math.min(99, Math.max(1, current + delta));
      return { ...prev, [slug]: next };
    });
  }

  async function handleBuy(item: ShopItemData) {
    if (pendingSlug) return;
    onUiSound?.("ui-confirm");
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
    <DialogContent
      showCloseButton={false}
      className="border-0 bg-transparent p-0 shadow-none sm:max-w-2xl [@media(max-height:500px)]:w-[min(34rem,78vw)] [@media(max-height:500px)]:max-w-[78vw] [@media(max-height:500px)]:max-h-[78dvh]"
    >
      <GamePanel
        variant="wood-table"
        scale="md"
        className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
      >
        <div className="space-y-4 [@media(max-height:500px)]:space-y-1.5">
          <DialogHeader>
            <div className="flex flex-wrap items-start justify-between gap-3 [@media(max-height:500px)]:flex-nowrap [@media(max-height:500px)]:items-center [@media(max-height:500px)]:gap-2">
              <div className="space-y-1">
                <DialogTitle asChild>
                  <GameRibbonTitle
                    color="red"
                    size="small"
                    as="h2"
                    className="[@media(max-height:500px)]:min-h-6 [@media(max-height:500px)]:text-[11px]"
                  >
                    <ShoppingBagIcon aria-hidden="true" className="mr-1.5 size-4 [@media(max-height:500px)]:size-3.5" />
                    <span>{shopTitle}</span>
                  </GameRibbonTitle>
                </DialogTitle>
                <DialogDescription className="text-xs text-[#e5d5b5] sm:text-sm [@media(max-height:500px)]:hidden">
                  {shopSubtitle}
                </DialogDescription>
              </div>

              <div className="flex shrink-0 items-center gap-2 [@media(max-height:500px)]:gap-1">
                <span className="inline-flex items-center gap-1.5 rounded border border-amber-400/50 bg-black/50 px-2.5 py-1 font-mono text-sm font-bold text-amber-300 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-0.5 [@media(max-height:500px)]:text-[11px]">
                  <span
                    aria-hidden="true"
                    className="ts-pixelated inline-block size-4 bg-contain bg-center bg-no-repeat [@media(max-height:500px)]:size-3"
                    style={{ backgroundImage: `url(${TINY_SWORDS_ICONS.coin})` }}
                  />
                  <span>{playerCoin} Coin</span>
                </span>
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

          {items.length === 0 ? (
            <GamePanel variant="special-paper" scale="sm" className="w-full">
              <p className="py-4 text-center text-sm text-[#d9ceb8]">
                This shop has no items available for sale right now.
              </p>
            </GamePanel>
          ) : (
            <ul className="max-h-[48dvh] space-y-2.5 overflow-y-auto pr-1 [@media(max-height:500px)]:max-h-[46dvh] [@media(max-height:500px)]:space-y-1.5">
              {items.map((item) => {
                const quantity = getQuantity(item.slug);
                const totalCost = item.buyPrice * quantity;
                const canAfford = playerCoin >= totalCost;
                const ownedCount = ownedQuantities?.[item.slug] ?? 0;
                const stats = formatItemStats(item);
                const isBuying = pendingSlug === item.slug;

                return (
                  <li key={item.id}>
                    <GamePanel variant="special-paper" scale="sm" className="w-full">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-3">
                          <GameSlotFrame variant="wood-table" size="md">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getSpriteSrc(resolveItemSprite(item.iconKey))}
                              alt={item.name}
                              width={36}
                              height={36}
                              className="pixel-art size-9 object-contain"
                            />
                          </GameSlotFrame>

                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[#fff8ea]">
                                {item.name}
                              </span>
                              <GameRibbonTitle
                                color="black"
                                size="tag"
                                as="span"
                                className="min-h-6 text-[10px]"
                              >
                                {ITEM_TYPE_LABELS[item.type]}
                              </GameRibbonTitle>
                              {stats.map((stat) => (
                                <GameRibbonTitle
                                  key={stat}
                                  color="yellow"
                                  size="tag"
                                  as="span"
                                  className="min-h-6 text-[10px]"
                                >
                                  {stat}
                                </GameRibbonTitle>
                              ))}
                            </div>
                            <p className="text-xs leading-relaxed text-[#d9ceb8]">
                              {item.lore}
                            </p>
                            <p className="font-mono text-xs text-[#d9ceb8]">
                              Unit price:{" "}
                              <span className="font-semibold text-amber-300">
                                {item.buyPrice} Coin
                              </span>
                              {ownedCount > 0 && ` • Owned: ${ownedCount}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center justify-end gap-2">
                          <div className="flex items-center gap-1 rounded border border-amber-200/20 bg-black/35 px-1 py-1">
                            <GameButton
                              type="button"
                              variant="red"
                              size="tiny"
                              shape="square"
                              aria-label={`Decrease quantity for ${item.name}`}
                              disabled={quantity <= 1 || Boolean(pendingSlug)}
                              onClick={() => adjustQuantity(item.slug, -1)}
                              icon={<MinusIcon aria-hidden="true" className="size-3.5" />}
                              className="h-9 w-9 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10"
                            />
                            <span
                              aria-label={`Quantity for ${item.name}`}
                              className="min-w-7 text-center font-mono text-xs font-bold text-[#fff8ea]"
                            >
                              {quantity}
                            </span>
                            <GameButton
                              type="button"
                              variant="blue"
                              size="tiny"
                              shape="square"
                              aria-label={`Increase quantity for ${item.name}`}
                              disabled={quantity >= 99 || Boolean(pendingSlug)}
                              onClick={() => adjustQuantity(item.slug, 1)}
                              icon={<PlusIcon aria-hidden="true" className="size-3.5" />}
                              className="h-9 w-9 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10"
                            />
                          </div>

                          <GameButton
                            type="button"
                            variant={canAfford ? "blue" : "red"}
                            size="big"
                            disabled={!canAfford || Boolean(pendingSlug)}
                            onClick={() => handleBuy(item)}
                            className="min-h-10 text-xs"
                          >
                            {isBuying
                              ? "Buying..."
                              : canAfford
                                ? `Buy (${totalCost})`
                                : `Not Enough Coin (${totalCost})`}
                          </GameButton>
                        </div>
                      </div>
                    </GamePanel>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </GamePanel>
    </DialogContent>
  );
}

/**
 * NPC Shop modal for Bloomer (potions) and Orin (weapons/armor), styled with
 * Tiny Swords `WoodTable` + `WoodTable_Slots`.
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
  onUiSound,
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
          onUiSound={onUiSound}
        />
      )}
    </Dialog>
  );
}
