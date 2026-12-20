"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LockIcon,
  PackageIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import {
  createGmItemAction,
  deleteGmItemAction,
  updateGmItemAction,
} from "@/app/actions/gm-item-actions";
import type { ItemType } from "@/generated/prisma/enums";
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_BANNER_MODAL_STYLE,
  GM_DIALOG_CONTENT_CLASS,
  GM_MODAL_ERROR_CLASS,
  GM_PARCHMENT_INPUT_CLASS,
  GM_PARCHMENT_INSET_CLASS,
  GM_PARCHMENT_LABEL_CLASS,
  GM_PARCHMENT_SELECT_CONTENT_CLASS,
  GM_PARCHMENT_SELECT_ITEM_CLASS,
  GM_PARCHMENT_SELECT_TRIGGER_CLASS,
  GM_PARCHMENT_TEXTAREA_CLASS,
  GM_RESPONSIVE_TABLE_ACTIONS_CELL_CLASS,
  GM_RESPONSIVE_TABLE_BODY_CLASS,
  GM_RESPONSIVE_TABLE_CELL_CLASS,
  GM_RESPONSIVE_TABLE_CLASS,
  GM_RESPONSIVE_TABLE_HEAD_CLASS,
  GM_RESPONSIVE_TABLE_HEADER_CELL_CLASS,
  GM_RESPONSIVE_TABLE_ROW_CLASS,
  GmActionButton,
  GmConfirmDialog,
  GmFeedbackBanner,
  GmModalHeader,
  GmPaginationBar,
  GmTag,
} from "@/components/gm/gm-ui";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { GamePanel, GameSlotFrame } from "@/components/ui/tiny-swords";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import { cn } from "@/lib/utils";
import {
  buildGmItemsHref,
  GM_ITEM_SPRITE_OPTIONS,
  GM_NPC_LABELS,
  type GmShopFilter,
} from "@/lib/validations/gm";
import {
  buildPaginationWindow,
  ITEM_TYPE_LABELS,
  ITEM_TYPES,
  MAX_SEARCH_QUERY_LENGTH,
} from "@/lib/validations/search-params";

export interface GmItemRow {
  id: string;
  slug: string;
  name: string;
  type: ItemType;
  lore: string;
  iconKey: string;
  buyPrice: number;
  sellPrice: number;
  atkBonus: number;
  defBonus: number;
  hpRestore: number;
  manaRestore: number;
  isShopAvailable: boolean;
  shopNpcCode: string | null;
  isStoryProtected: boolean;
}

export interface GmItemsManagerProps {
  items: readonly GmItemRow[];
  q: string;
  type: "ALL" | ItemType;
  shop: GmShopFilter;
  page: number;
  totalPages: number;
  totalCount: number;
}

interface ItemFormState {
  slug: string;
  name: string;
  type: ItemType;
  lore: string;
  iconKey: string;
  buyPrice: string;
  sellPrice: string;
  atkBonus: string;
  defBonus: string;
  hpRestore: string;
  manaRestore: string;
  isShopAvailable: boolean;
  shopNpcCode: "bloomer" | "orin";
}

function createInitialItemForm(editingItem: GmItemRow | null): ItemFormState {
  if (!editingItem) {
    return {
      slug: "",
      name: "",
      type: "POTION",
      lore: "",
      iconKey: "item-hp-potion",
      buyPrice: "25",
      sellPrice: "10",
      atkBonus: "0",
      defBonus: "0",
      hpRestore: "40",
      manaRestore: "0",
      isShopAvailable: true,
      shopNpcCode: "bloomer",
    };
  }

  return {
    slug: editingItem.slug,
    name: editingItem.name,
    type: editingItem.type,
    lore: editingItem.lore,
    iconKey: isValidSpriteKey(editingItem.iconKey)
      ? editingItem.iconKey
      : "item-rusty-sword",
    buyPrice: String(editingItem.buyPrice),
    sellPrice: String(editingItem.sellPrice),
    atkBonus: String(editingItem.atkBonus),
    defBonus: String(editingItem.defBonus),
    hpRestore: String(editingItem.hpRestore),
    manaRestore: String(editingItem.manaRestore),
    isShopAvailable: editingItem.isShopAvailable,
    shopNpcCode: editingItem.shopNpcCode === "orin" ? "orin" : "bloomer",
  };
}

function ItemEditorDialog({
  open,
  editingItem,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  editingItem: GmItemRow | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = React.useState<ItemFormState>(() =>
    createInitialItemForm(editingItem),
  );
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const payload = {
        name: form.name,
        type: form.type,
        lore: form.lore,
        iconKey: form.iconKey,
        buyPrice: Number(form.buyPrice),
        sellPrice: Number(form.sellPrice),
        atkBonus: Number(form.atkBonus),
        defBonus: Number(form.defBonus),
        hpRestore: Number(form.hpRestore),
        manaRestore: Number(form.manaRestore),
        isShopAvailable: form.isShopAvailable,
        shopNpcCode: form.isShopAvailable ? form.shopNpcCode : null,
      };

      const res = editingItem
        ? await updateGmItemAction({ id: editingItem.id, ...payload })
        : await createGmItemAction({ slug: form.slug, ...payload });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onSaved(res.message);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-2xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor="yellow"
              icon={<PackageIcon className="size-4" />}
              title={
                editingItem
                  ? `Edit Item: ${editingItem.name}`
                  : "Create New Item"
              }
              description="Update buy/sell prices, combat stats, Lore, and shop availability for Bloomer / Orin."
            />

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className={GM_MODAL_ERROR_CLASS}>
                  {error}
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-slug"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Item Slug
                  </Label>
                  <Input
                    id="gm-item-slug"
                    value={form.slug}
                    disabled={Boolean(editingItem)}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, slug: e.target.value }))
                    }
                    placeholder="sunfire-elixir"
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-name"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Item Name
                  </Label>
                  <Input
                    id="gm-item-name"
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Moonlight Elixir"
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-type"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Type
                  </Label>
                  <Select
                    value={form.type}
                    onValueChange={(value) =>
                      setForm((prev) => ({ ...prev, type: value as ItemType }))
                    }
                  >
                    <SelectTrigger
                      id="gm-item-type"
                      className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={GM_PARCHMENT_SELECT_CONTENT_CLASS}>
                      {ITEM_TYPES.map((itemType) => (
                        <SelectItem
                          key={itemType}
                          value={itemType}
                          className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                        >
                          {ITEM_TYPE_LABELS[itemType]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-icon"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Sprite Icon
                  </Label>
                  <Select
                    value={form.iconKey}
                    onValueChange={(value) =>
                      setForm((prev) => ({ ...prev, iconKey: value }))
                    }
                  >
                    <SelectTrigger
                      id="gm-item-icon"
                      className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={GM_PARCHMENT_SELECT_CONTENT_CLASS}>
                      {GM_ITEM_SPRITE_OPTIONS.map((option) => (
                        <SelectItem
                          key={option.key}
                          value={option.key}
                          className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                        >
                          {option.label} ({option.key})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="gm-item-lore"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Lore Description
                </Label>
                <Textarea
                  id="gm-item-lore"
                  rows={3}
                  value={form.lore}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, lore: e.target.value }))
                  }
                  required
                  className={GM_PARCHMENT_TEXTAREA_CLASS}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-buy"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Buy Price (Coin)
                  </Label>
                  <Input
                    id="gm-item-buy"
                    type="number"
                    min={0}
                    value={form.buyPrice}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, buyPrice: e.target.value }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-sell"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Sell Price (Coin)
                  </Label>
                  <Input
                    id="gm-item-sell"
                    type="number"
                    min={0}
                    value={form.sellPrice}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sellPrice: e.target.value,
                      }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-atk"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    ATK Bonus
                  </Label>
                  <Input
                    id="gm-item-atk"
                    type="number"
                    min={0}
                    value={form.atkBonus}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, atkBonus: e.target.value }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-def"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    DEF Bonus
                  </Label>
                  <Input
                    id="gm-item-def"
                    type="number"
                    min={0}
                    value={form.defBonus}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, defBonus: e.target.value }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-hp"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    HP Restore
                  </Label>
                  <Input
                    id="gm-item-hp"
                    type="number"
                    min={0}
                    value={form.hpRestore}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        hpRestore: e.target.value,
                      }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-mana"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Mana Restore
                  </Label>
                  <Input
                    id="gm-item-mana"
                    type="number"
                    min={0}
                    value={form.manaRestore}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        manaRestore: e.target.value,
                      }))
                    }
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
              </div>

              <div
                className={cn(
                  GM_PARCHMENT_INSET_CLASS,
                  "grid gap-4 p-3 sm:grid-cols-2 sm:items-center",
                )}
              >
                <label
                  htmlFor="gm-item-shop-toggle"
                  className="ts-cursor-pointer flex items-center gap-2.5 text-sm font-semibold text-[#2d1b0e]"
                >
                  <input
                    id="gm-item-shop-toggle"
                    type="checkbox"
                    checked={form.isShopAvailable}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isShopAvailable: e.target.checked,
                      }))
                    }
                    className="size-4 accent-[#1f568d]"
                  />
                  <span>Available in NPC Shop</span>
                </label>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="gm-item-shop-npc"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Shop Merchant NPC
                  </Label>
                  <Select
                    value={form.shopNpcCode}
                    disabled={!form.isShopAvailable}
                    onValueChange={(value) =>
                      setForm((prev) => ({
                        ...prev,
                        shopNpcCode: value as "bloomer" | "orin",
                      }))
                    }
                  >
                    <SelectTrigger
                      id="gm-item-shop-npc"
                      className={GM_PARCHMENT_SELECT_TRIGGER_CLASS}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={GM_PARCHMENT_SELECT_CONTENT_CLASS}>
                      <SelectItem
                        value="bloomer"
                        className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                      >
                        Healer Bloomer
                      </SelectItem>
                      <SelectItem
                        value="orin"
                        className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                      >
                        Blacksmith Orin
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t-2 border-[#8a6030]/35 pt-3">
                <GmActionButton
                  type="button"
                  variant="red"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </GmActionButton>
                <GmActionButton
                  type="submit"
                  variant="blue"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingItem
                      ? "Save Changes"
                      : "Create Item"}
                </GmActionButton>
              </div>
            </form>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}

export function GmItemsManager({
  items,
  q,
  type,
  shop,
  page,
  totalPages,
  totalCount,
}: GmItemsManagerProps) {
  const router = useRouter();
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);
  const [searchInput, setSearchInput] = React.useState(q);
  const [prevQ, setPrevQ] = React.useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    setSearchInput(q);
  }

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<GmItemRow | null>(null);
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] =
    React.useState<GmItemRow | null>(null);

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(buildGmItemsHref({ q: searchInput, type, shop, page: 1 }));
  };

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const handleRequestDelete = (item: GmItemRow) => {
    if (item.isStoryProtected) {
      setFeedback({
        kind: "error",
        text: `Cannot delete "${item.name}" because it is a story-protected item.`,
      });
      return;
    }
    setConfirmDeleteItem(item);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) {
      return;
    }
    const targetItem = confirmDeleteItem;
    setDeletingId(targetItem.id);
    setFeedback(null);
    try {
      const res = await deleteGmItemAction({ id: targetItem.id });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "success", text: res.message });
      router.refresh();
    } finally {
      setDeletingId(null);
      setConfirmDeleteItem(null);
    }
  };

  const confirmDeleteSpriteKey: SpriteKey =
    confirmDeleteItem && isValidSpriteKey(confirmDeleteItem.iconKey)
      ? confirmDeleteItem.iconKey
      : "item-rusty-sword";

  const hasFilters = q.trim().length > 0 || type !== "ALL" || shop !== "ALL";
  const pageNumbers = buildPaginationWindow(page, totalPages);

  return (
    <div className="space-y-4">
      {feedback && (
        <GmFeedbackBanner kind={feedback.kind} text={feedback.text} />
      )}

      {/* Filter & Create bar */}
      <GamePanel
        variant={t.toolbarVariant}
        scale="sm"
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.toolbarStyle}
      >
        <div className="flex flex-col gap-2 px-1 md:gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={t.toolbarMetaMonoClass}>
              Total {totalCount} matching items (Page {page} / {totalPages})
            </p>
          </div>

          <form
            action="/gm/items"
            method="get"
            onSubmit={handleFilterSubmit}
            className="no-scrollbar flex flex-nowrap items-end gap-2 overflow-x-auto pb-0.5 md:grid md:grid-cols-[1fr_170px_155px_auto] md:items-end md:gap-3 md:overflow-visible md:pb-0"
          >
            <div className="flex min-w-44 shrink-0 flex-1 flex-col gap-1.5 md:min-w-0 md:flex-none">
              <Label
                htmlFor="gm-items-search"
                className={cn(t.labelClass, "whitespace-nowrap")}
              >
                Search items
              </Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2",
                    t.searchIconClass,
                  )}
                />
                <Input
                  id="gm-items-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Name, slug, or Lore..."
                  className={cn(t.inputClass, "h-9 pl-9")}
                />
              </div>
            </div>

            <div className="flex w-36 shrink-0 flex-col gap-1.5 md:w-auto md:min-w-0">
              <Label
                htmlFor="gm-items-type"
                className={cn(t.labelClass, "whitespace-nowrap")}
              >
                Item Type
              </Label>
              <div>
                <Select
                  value={type}
                  onValueChange={(nextType) =>
                    router.push(
                      buildGmItemsHref({
                        q: searchInput,
                        type: nextType,
                        shop,
                        page: 1,
                      }),
                    )
                  }
                >
                  <SelectTrigger
                    id="gm-items-type"
                    className={cn(
                      t.selectTriggerClass,
                      "data-[size=default]:h-9",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={t.selectContentClass}>
                    <SelectItem value="ALL" className={t.selectItemClass}>
                      All Types
                    </SelectItem>
                    {ITEM_TYPES.map((itemType) => (
                      <SelectItem
                        key={itemType}
                        value={itemType}
                        className={t.selectItemClass}
                      >
                        {ITEM_TYPE_LABELS[itemType]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex w-32 shrink-0 flex-col gap-1.5 md:w-auto md:min-w-0">
              <Label
                htmlFor="gm-items-shop"
                className={cn(t.labelClass, "whitespace-nowrap")}
              >
                Shop
              </Label>
              <div>
                <Select
                  value={shop}
                  onValueChange={(nextShop) =>
                    router.push(
                      buildGmItemsHref({
                        q: searchInput,
                        type,
                        shop: nextShop as GmShopFilter,
                        page: 1,
                      }),
                    )
                  }
                >
                  <SelectTrigger
                    id="gm-items-shop"
                    className={cn(
                      t.selectTriggerClass,
                      "data-[size=default]:h-9",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={t.selectContentClass}>
                    <SelectItem value="ALL" className={t.selectItemClass}>
                      All
                    </SelectItem>
                    <SelectItem value="SHOP" className={t.selectItemClass}>
                      In Shop
                    </SelectItem>
                    <SelectItem value="NON_SHOP" className={t.selectItemClass}>
                      Not in Shop
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex shrink-0 flex-nowrap items-center gap-2">
              <GmActionButton
                type="submit"
                variant="blue"
                size="sm"
                className="h-9 shrink-0 whitespace-nowrap"
              >
                Filter
              </GmActionButton>
              {hasFilters && (
                <GmActionButton
                  asChild
                  variant="red"
                  size="sm"
                  className="h-9 shrink-0 whitespace-nowrap"
                >
                  <Link href="/gm/items">
                    <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                    <span>Reset</span>
                  </Link>
                </GmActionButton>
              )}
              <GmActionButton
                type="button"
                variant="blue"
                size="sm"
                className="h-9 shrink-0 whitespace-nowrap"
                icon={<PlusIcon aria-hidden="true" className="size-3.5" />}
                onClick={() => {
                  setEditingItem(null);
                  setDialogOpen(true);
                }}
              >
                Add New Item
              </GmActionButton>
            </div>
          </form>
        </div>
      </GamePanel>

      {/* Items Table */}
      <GamePanel
        variant={t.surfaceVariant}
        scale="sm"
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.surfaceStyle}
      >
        <div className={t.tableWrapperClass}>
          <Table className={GM_RESPONSIVE_TABLE_CLASS}>
            <TableHeader className={GM_RESPONSIVE_TABLE_HEAD_CLASS}>
              <TableRow className={t.tableHeadRowClass}>
                <TableHead className={t.tableHeadCellClass}>Item</TableHead>
                <TableHead className={t.tableHeadCellClass}>Type</TableHead>
                <TableHead className={t.tableHeadCellClass}>
                  Price (Buy / Sell)
                </TableHead>
                <TableHead className={t.tableHeadCellClass}>Stats</TableHead>
                <TableHead className={t.tableHeadCellClass}>Shop NPC</TableHead>
                <TableHead className={cn("text-right", t.tableHeadCellClass)}>
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody className={GM_RESPONSIVE_TABLE_BODY_CLASS}>
              {items.length === 0 ? (
                <TableRow className="block border-b-0 hover:bg-transparent md:table-row">
                  <TableCell
                    colSpan={6}
                    className={cn("block w-full md:table-cell", t.emptyCellClass)}
                  >
                    No items match the current filter.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => {
                  const spriteKey: SpriteKey = isValidSpriteKey(item.iconKey)
                    ? item.iconKey
                    : "item-rusty-sword";

                  const statParts: string[] = [];
                  if (item.atkBonus > 0) statParts.push(`ATK +${item.atkBonus}`);
                  if (item.defBonus > 0) statParts.push(`DEF +${item.defBonus}`);
                  if (item.hpRestore > 0) statParts.push(`HP +${item.hpRestore}`);
                  if (item.manaRestore > 0) {
                    statParts.push(`MN +${item.manaRestore}`);
                  }

                  return (
                    <TableRow
                      key={item.id}
                      className={cn(t.tableRowClass, GM_RESPONSIVE_TABLE_ROW_CLASS)}
                    >
                      <TableCell
                        className={cn(
                          GM_RESPONSIVE_TABLE_HEADER_CELL_CLASS,
                          t.dividerClass,
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <GameSlotFrame
                            variant={t.slotVariant}
                            size="sm"
                            className="size-11"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getSpriteSrc(spriteKey)}
                              alt={item.name}
                              width={28}
                              height={28}
                              className="pixel-art size-7 object-contain"
                            />
                          </GameSlotFrame>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={cn(
                                  "font-semibold",
                                  isLight ? "text-[#241409]" : "text-[#fff8ea]",
                                )}
                              >
                                {item.name}
                              </span>
                              {item.isStoryProtected && (
                                <GmTag
                                  tone="purple"
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  <LockIcon
                                    aria-hidden="true"
                                    className="size-2.5"
                                  />
                                  Story
                                </GmTag>
                              )}
                            </div>
                            <p className={cn("font-mono text-xs", t.mutedTextClass)}>
                              {item.slug}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell
                        data-label="Type"
                        className={GM_RESPONSIVE_TABLE_CELL_CLASS}
                      >
                        <GmTag tone="neutral">
                          {ITEM_TYPE_LABELS[item.type]}
                        </GmTag>
                      </TableCell>

                      <TableCell
                        data-label="Price"
                        className={cn(
                          GM_RESPONSIVE_TABLE_CELL_CLASS,
                          "font-mono text-xs",
                        )}
                      >
                        <span>
                          <span className={t.accentTextClass}>
                            {item.buyPrice}
                          </span>{" "}
                          /{" "}
                          <span className={t.mutedTextClass}>
                            {item.sellPrice} Coin
                          </span>
                        </span>
                      </TableCell>

                      <TableCell
                        data-label="Stats"
                        className={cn(
                          GM_RESPONSIVE_TABLE_CELL_CLASS,
                          "font-mono text-xs",
                          t.mutedTextClass,
                        )}
                      >
                        {statParts.length > 0 ? statParts.join(" · ") : "—"}
                      </TableCell>

                      <TableCell
                        data-label="Shop NPC"
                        className={cn(GM_RESPONSIVE_TABLE_CELL_CLASS, "text-xs")}
                      >
                        {item.isShopAvailable && item.shopNpcCode ? (
                          <GmTag tone="green">
                            {GM_NPC_LABELS[
                              item.shopNpcCode as keyof typeof GM_NPC_LABELS
                            ] ?? item.shopNpcCode}
                          </GmTag>
                        ) : (
                          <GmTag tone="neutral">Hidden from Shop</GmTag>
                        )}
                      </TableCell>

                      <TableCell
                        className={cn(
                          GM_RESPONSIVE_TABLE_ACTIONS_CELL_CLASS,
                          t.dividerClass,
                        )}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <GmActionButton
                            type="button"
                            variant="blue"
                            size="xs"
                            icon={
                              <PencilIcon aria-hidden="true" className="size-3" />
                            }
                            onClick={() => {
                              setEditingItem(item);
                              setDialogOpen(true);
                            }}
                          >
                            Edit
                          </GmActionButton>

                          <GmActionButton
                            type="button"
                            variant="red"
                            size="xs"
                            disabled={
                              item.isStoryProtected || deletingId === item.id
                            }
                            title={
                              item.isStoryProtected
                                ? "Story-protected items cannot be deleted"
                                : "Delete item"
                            }
                            icon={
                              <Trash2Icon aria-hidden="true" className="size-3" />
                            }
                            onClick={() => handleRequestDelete(item)}
                          >
                            Delete
                          </GmActionButton>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </GamePanel>

      {/* Pagination */}
      <GmPaginationBar
        ariaLabel="GM items pagination"
        page={page}
        totalPages={totalPages}
        pageNumbers={pageNumbers}
        hrefForPage={(pageNumber) =>
          buildGmItemsHref({ q, type, shop, page: pageNumber })
        }
      />

      <ItemEditorDialog
        key={`${editingItem?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        editingItem={editingItem}
        onOpenChange={setDialogOpen}
        onSaved={handleSaved}
      />

      <GmConfirmDialog
        open={Boolean(confirmDeleteItem)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && deletingId === null) {
            setConfirmDeleteItem(null);
          }
        }}
        title="Delete Item"
        ribbonColor="red"
        icon={<Trash2Icon aria-hidden="true" className="size-4" />}
        description={
          confirmDeleteItem ? (
            <>
              Confirm deleting item{" "}
              <strong className="text-[#2d1b0e]">
                &ldquo;{confirmDeleteItem.name}&rdquo;
              </strong>{" "}
              (<span className="font-mono">{confirmDeleteItem.slug}</span>)?
            </>
          ) : null
        }
        details={
          confirmDeleteItem ? (
            <div className="flex items-center gap-3">
              <GameSlotFrame
                variant="banner"
                size="sm"
                className="size-11 shrink-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getSpriteSrc(confirmDeleteSpriteKey)}
                  alt={confirmDeleteItem.name}
                  width={28}
                  height={28}
                  className="pixel-art size-7 object-contain"
                />
              </GameSlotFrame>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-[#241409]">
                    {confirmDeleteItem.name}
                  </span>
                  <GmTag surface="light" tone="neutral">
                    {ITEM_TYPE_LABELS[confirmDeleteItem.type]}
                  </GmTag>
                </div>
                <p className="font-medium text-[#691616]">
                  This item will be permanently removed. This action cannot be
                  undone.
                </p>
              </div>
            </div>
          ) : null
        }
        confirmLabel="Delete Item"
        pendingLabel="Deleting..."
        isPending={deletingId !== null}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
