"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ImageIcon,
  LockIcon,
  PackageIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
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
import { useIsTouchDevice } from "@/components/layout/use-landscape-enforcement";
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
import { isValidSpriteKey } from "@/lib/game/assets/manifest";
import { resolveItemSpriteSrc } from "@/lib/game/assets/sprite-loader";
import { cn } from "@/lib/utils";
import {
  buildGmItemsHref,
  GM_NPC_LABELS,
  type GmShopFilter,
} from "@/lib/validations/gm";
import {
  isAcceptedItemSpriteFile,
  isValidItemIconValue,
  isValidItemSpriteImageSource,
  MAX_ITEM_SPRITE_DATA_URL_LENGTH,
  MAX_ITEM_SPRITE_RAW_FILE_BYTES,
  validateItemSpriteImagePixels,
} from "@/lib/validations/item-sprite";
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
  uploadedFileName: string | null;
  spriteDimensions: { width: number; height: number } | null;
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
      iconKey: "",
      uploadedFileName: null,
      spriteDimensions: null,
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

  const safeIconKey = isValidItemIconValue(editingItem.iconKey)
    ? editingItem.iconKey
    : "item-rusty-sword";

  return {
    slug: editingItem.slug,
    name: editingItem.name,
    type: editingItem.type,
    lore: editingItem.lore,
    iconKey: safeIconKey,
    uploadedFileName: isValidItemSpriteImageSource(safeIconKey)
      ? "Current uploaded sprite"
      : null,
    spriteDimensions: null,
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

const TRANSPARENCY_CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(45deg, rgba(138, 96, 48, 0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(138, 96, 48, 0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(138, 96, 48, 0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(138, 96, 48, 0.16) 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
};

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
  const [isValidatingSprite, setIsValidatingSprite] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const validationRequestIdRef = React.useRef(0);
  const isTouchDevice = useIsTouchDevice();

  const processSpriteFile = (file: File) => {
    setError(null);

    if (!isAcceptedItemSpriteFile(file)) {
      setError("Please select a PNG or WebP image with a transparent background.");
      return;
    }

    if (file.size > MAX_ITEM_SPRITE_RAW_FILE_BYTES) {
      setError("Sprite file is too large. Please choose an image under 2 MB.");
      return;
    }

    const requestId = ++validationRequestIdRef.current;
    setIsValidatingSprite(true);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result || result.length > MAX_ITEM_SPRITE_DATA_URL_LENGTH) {
        if (validationRequestIdRef.current === requestId) {
          setIsValidatingSprite(false);
          setError("Encoded sprite image exceeds the 2 MB storage limit.");
        }
        return;
      }

      void validateItemSpriteImagePixels(result).then((validation) => {
        if (validationRequestIdRef.current !== requestId) {
          return;
        }
        setIsValidatingSprite(false);
        if (!validation.ok) {
          setError(validation.error);
          return;
        }

        setForm((prev) => ({
          ...prev,
          iconKey: result,
          uploadedFileName: file.name,
          spriteDimensions: {
            width: validation.width,
            height: validation.height,
          },
        }));
      });
    };
    reader.onerror = () => {
      if (validationRequestIdRef.current === requestId) {
        setIsValidatingSprite(false);
        setError("Could not read the selected sprite image file.");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset value so picking the same edited file again still triggers onChange.
    event.target.value = "";
    if (!file) {
      return;
    }
    processSpriteFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) {
      return;
    }
    processSpriteFile(file);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!isValidItemIconValue(form.iconKey)) {
      setError(
        "Please upload a square, transparent-background PNG or WebP sprite image.",
      );
      return;
    }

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

  const hasSpritePreview = isValidItemIconValue(form.iconKey);
  const isBuiltInSprite = hasSpritePreview && isValidSpriteKey(form.iconKey);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-2xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className="ts-mobile-frame w-full min-w-0 drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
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
              description="Update buy/sell prices, combat stats, Lore, sprite image, and shop availability for Bloomer / Orin."
            />

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className={GM_MODAL_ERROR_CLASS}>
                  {error}
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-3">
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
              </div>

              {/* Square & Transparent Item Sprite Input */}
              <div className={cn(GM_PARCHMENT_INSET_CLASS, "space-y-3 p-3.5")}>
                <input
                  ref={fileInputRef}
                  id="gm-item-sprite-file"
                  type="file"
                  accept="image/png,image/webp"
                  onChange={handleFileChange}
                  tabIndex={-1}
                  className="sr-only"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label
                    htmlFor="gm-item-sprite-file"
                    className="text-sm font-bold text-[#2d1b0e]"
                  >
                    Item Sprite
                  </Label>
                  <GmActionButton
                    type="button"
                    size="xs"
                    variant="blue"
                    className="max-md:min-h-9 max-md:px-2.5"
                    disabled={isValidatingSprite}
                    icon={
                      <UploadIcon aria-hidden="true" className="size-3.5" />
                    }
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {isValidatingSprite
                      ? "Checking..."
                      : hasSpritePreview
                        ? "Change Sprite"
                        : "Upload Sprite"}
                  </GmActionButton>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <GameSlotFrame
                    variant="banner"
                    size="lg"
                    style={TRANSPARENCY_CHECKERBOARD_STYLE}
                    className="size-20 shrink-0 self-start rounded-lg border-2 border-[#6e4a22] p-1.5 shadow-inner sm:self-center"
                  >
                    {hasSpritePreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveItemSpriteSrc(form.iconKey)}
                        alt={form.name ? `${form.name} sprite preview` : "Item sprite preview"}
                        width={56}
                        height={56}
                        className="pixel-art size-14 object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1 text-center text-[10px] font-medium text-[#6a4c28]">
                        <ImageIcon aria-hidden="true" className="size-5 opacity-70" />
                        <span>Empty</span>
                      </div>
                    )}
                  </GameSlotFrame>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-xs font-medium text-[#4f3416]">
                      Square (1:1) PNG or WebP with transparent background · max
                      2 MB
                    </p>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={cn(
                        "ts-cursor-pointer flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-dashed px-3 py-2.5 transition-colors",
                        isDragging
                          ? "border-[#1f568d] bg-[#d5e8f8]/70"
                          : "border-[#8a6030]/65 bg-[#fff8e6]/80 hover:border-[#1f568d]/75",
                      )}
                    >
                      <span className="min-w-0 flex-1 text-xs text-[#4f3416] sm:truncate">
                        {hasSpritePreview
                          ? isTouchDevice
                            ? "Tap to replace sprite, or tap Choose Image"
                            : "Drop a new square PNG/WebP to replace, or click Choose Image"
                          : isTouchDevice
                            ? "Tap to browse or upload a square transparent sprite"
                            : "Drag & drop a square transparent sprite here, or click to browse..."}
                      </span>
                      <GmActionButton
                        type="button"
                        variant="blue"
                        size="xs"
                        className="max-md:min-h-9 max-md:px-2.5"
                        disabled={isValidatingSprite}
                        icon={
                          <UploadIcon aria-hidden="true" className="size-3" />
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                      >
                        {hasSpritePreview ? "Replace" : "Choose Image"}
                      </GmActionButton>
                    </div>

                    {form.uploadedFileName && (
                      <p className="truncate text-xs font-medium text-[#1b5a2e]">
                        Selected: <strong>{form.uploadedFileName}</strong>
                        {form.spriteDimensions
                          ? ` (${form.spriteDimensions.width}×${form.spriteDimensions.height}px)`
                          : ""}
                      </p>
                    )}
                    {!form.uploadedFileName && isBuiltInSprite && (
                      <p className="text-xs text-[#5c3d1c]">
                        Using built-in sprite ({form.iconKey}). Upload a square
                        transparent PNG or WebP to replace it.
                      </p>
                    )}
                  </div>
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
                  disabled={isSubmitting || isValidatingSprite}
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
  const searchDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  if (q !== prevQ) {
    setPrevQ(q);
    setSearchInput(q);
  }

  React.useEffect(
    () => () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    },
    [],
  );

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<GmItemRow | null>(null);
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] =
    React.useState<GmItemRow | null>(null);

  const clearSearchTimer = () => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
  };

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setSearchInput(nextValue);
    clearSearchTimer();
    searchDebounceRef.current = setTimeout(() => {
      router.push(buildGmItemsHref({ q: nextValue, type, shop, page: 1 }));
    }, 320);
  };

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearSearchTimer();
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

  const confirmDeleteSpriteSrc = confirmDeleteItem
    ? resolveItemSpriteSrc(confirmDeleteItem.iconKey)
    : resolveItemSpriteSrc("item-rusty-sword");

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
        <div className="flex flex-col gap-2 px-1 md:gap-3">
          <div className="flex items-center justify-between gap-2">
            <p className={cn(t.toolbarMetaMonoClass, "min-w-0 truncate")}>
              Total {totalCount} matching items (Page {page} / {totalPages})
            </p>
            <GmActionButton
              type="button"
              variant="blue"
              size="sm"
              className="h-8 shrink-0 whitespace-nowrap md:h-9"
              icon={<PlusIcon aria-hidden="true" className="size-3.5" />}
              onClick={() => {
                setEditingItem(null);
                setDialogOpen(true);
              }}
            >
              Add New Item
            </GmActionButton>
          </div>

          <form
            action="/gm/items"
            method="get"
            onSubmit={handleFilterSubmit}
            className="grid grid-cols-[minmax(0,1fr)_96px_78px] items-end gap-1.5 md:grid-cols-[1fr_170px_155px] md:gap-3"
          >
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label
                htmlFor="gm-items-search"
                className={cn(t.labelClass, "truncate")}
              >
                Search items
              </Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 md:left-3",
                    t.searchIconClass,
                  )}
                />
                <Input
                  id="gm-items-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={handleSearchChange}
                  placeholder="Name, slug, or Lore..."
                  className={cn(t.inputClass, "h-9 pl-8 md:pl-9")}
                />
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-1.5">
              <Label
                htmlFor="gm-items-type"
                className={cn(t.labelClass, "truncate")}
              >
                Item Type
              </Label>
              <div>
                <Select
                  value={type}
                  onValueChange={(nextType) => {
                    clearSearchTimer();
                    router.push(
                      buildGmItemsHref({
                        q: searchInput,
                        type: nextType,
                        shop,
                        page: 1,
                      }),
                    );
                  }}
                >
                  <SelectTrigger
                    id="gm-items-type"
                    className={cn(
                      t.selectTriggerClass,
                      "data-[size=default]:h-9 px-2 md:px-3",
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

            <div className="flex min-w-0 flex-col gap-1.5">
              <Label
                htmlFor="gm-items-shop"
                className={cn(t.labelClass, "truncate")}
              >
                Shop
              </Label>
              <div>
                <Select
                  value={shop}
                  onValueChange={(nextShop) => {
                    clearSearchTimer();
                    router.push(
                      buildGmItemsHref({
                        q: searchInput,
                        type,
                        shop: nextShop as GmShopFilter,
                        page: 1,
                      }),
                    );
                  }}
                >
                  <SelectTrigger
                    id="gm-items-shop"
                    className={cn(
                      t.selectTriggerClass,
                      "data-[size=default]:h-9 px-2 md:px-3",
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
                              src={resolveItemSpriteSrc(item.iconKey)}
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
                  src={confirmDeleteSpriteSrc}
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
