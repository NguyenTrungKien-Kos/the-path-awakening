"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  LockIcon,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingItem
              ? `Chỉnh sửa vật phẩm: ${editingItem.name}`
              : "Tạo vật phẩm mới"}
          </DialogTitle>
          <DialogDescription>
            Thay đổi giá mua/bán, chỉ số chiến đấu, Lore và trạng thái mở bán tại
            Shop Bloomer / Orin.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/15 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gm-item-slug">Slug định danh</Label>
              <Input
                id="gm-item-slug"
                value={form.slug}
                disabled={Boolean(editingItem)}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, slug: e.target.value }))
                }
                placeholder="sunfire-elixir"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-name">Tên vật phẩm</Label>
              <Input
                id="gm-item-name"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Dược Thủy Ánh Trăng"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-type">Phân loại</Label>
              <Select
                value={form.type}
                onValueChange={(value) =>
                  setForm((prev) => ({ ...prev, type: value as ItemType }))
                }
              >
                <SelectTrigger id="gm-item-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ITEM_TYPES.map((itemType) => (
                    <SelectItem key={itemType} value={itemType}>
                      {ITEM_TYPE_LABELS[itemType]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-icon">Biểu tượng Sprite</Label>
              <Select
                value={form.iconKey}
                onValueChange={(value) =>
                  setForm((prev) => ({ ...prev, iconKey: value }))
                }
              >
                <SelectTrigger id="gm-item-icon" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GM_ITEM_SPRITE_OPTIONS.map((option) => (
                    <SelectItem key={option.key} value={option.key}>
                      {option.label} ({option.key})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gm-item-lore">Mô tả Lore</Label>
            <Textarea
              id="gm-item-lore"
              rows={3}
              value={form.lore}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, lore: e.target.value }))
              }
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="gm-item-buy">Giá mua (Coin)</Label>
              <Input
                id="gm-item-buy"
                type="number"
                min={0}
                value={form.buyPrice}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, buyPrice: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-sell">Giá bán (Coin)</Label>
              <Input
                id="gm-item-sell"
                type="number"
                min={0}
                value={form.sellPrice}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, sellPrice: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-atk">ATK Bonus</Label>
              <Input
                id="gm-item-atk"
                type="number"
                min={0}
                value={form.atkBonus}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, atkBonus: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-def">DEF Bonus</Label>
              <Input
                id="gm-item-def"
                type="number"
                min={0}
                value={form.defBonus}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, defBonus: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-hp">Hồi HP</Label>
              <Input
                id="gm-item-hp"
                type="number"
                min={0}
                value={form.hpRestore}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, hpRestore: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-mana">Hồi Mana</Label>
              <Input
                id="gm-item-mana"
                type="number"
                min={0}
                value={form.manaRestore}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, manaRestore: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid gap-4 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-2 sm:items-center">
            <label
              htmlFor="gm-item-shop-toggle"
              className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground"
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
                className="size-4 accent-primary"
              />
              <span>Mở bán trong Shop NPC</span>
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="gm-item-shop-npc">NPC phụ trách bán</Label>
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
                <SelectTrigger id="gm-item-shop-npc" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bloomer">Thầy thuốc Bloomer</SelectItem>
                  <SelectItem value="orin">Thợ rèn Orin</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Đang lưu..."
                : editingItem
                  ? "Lưu thay đổi"
                  : "Tạo vật phẩm"}
            </Button>
          </DialogFooter>
        </form>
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

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(buildGmItemsHref({ q: searchInput, type, shop, page: 1 }));
  };

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const handleDelete = async (item: GmItemRow) => {
    if (item.isStoryProtected) {
      setFeedback({
        kind: "error",
        text: `Không thể xóa "${item.name}" vì đây là vật phẩm cốt truyện được bảo vệ.`,
      });
      return;
    }

    if (
      typeof window !== "undefined" &&
      !window.confirm(`Xác nhận xóa vật phẩm "${item.name}" (${item.slug})?`)
    ) {
      return;
    }

    setDeletingId(item.id);
    setFeedback(null);
    try {
      const res = await deleteGmItemAction({ id: item.id });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "success", text: res.message });
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  };

  const hasFilters = q.trim().length > 0 || type !== "ALL" || shop !== "ALL";
  const pageNumbers = buildPaginationWindow(page, totalPages);

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={
            feedback.kind === "error"
              ? "rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm text-destructive"
              : "rounded-xl border border-bloomus/40 bg-bloomus/15 px-4 py-3 text-sm text-bloomus"
          }
        >
          {feedback.text}
        </div>
      )}

      {/* Filter & Create bar */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-xs text-muted-foreground">
              Tổng cộng {totalCount} vật phẩm phù hợp (Trang {page} /{" "}
              {totalPages})
            </p>

            <Button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setDialogOpen(true);
              }}
            >
              <PlusIcon aria-hidden="true" />
              <span>Thêm vật phẩm mới</span>
            </Button>
          </div>

          <form
            action="/gm/items"
            method="get"
            onSubmit={handleFilterSubmit}
            className="grid gap-3 md:grid-cols-[1fr_180px_180px_auto] md:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="gm-items-search">Tìm kiếm vật phẩm</Label>
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="gm-items-search"
                  name="q"
                  type="search"
                  maxLength={MAX_SEARCH_QUERY_LENGTH}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tên, slug hoặc Lore..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-items-type">Loại vật phẩm</Label>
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
                <SelectTrigger id="gm-items-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả loại</SelectItem>
                  {ITEM_TYPES.map((itemType) => (
                    <SelectItem key={itemType} value={itemType}>
                      {ITEM_TYPE_LABELS[itemType]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gm-items-shop">Cửa hàng</Label>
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
                <SelectTrigger id="gm-items-shop" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả</SelectItem>
                  <SelectItem value="SHOP">Đang bán ở Shop</SelectItem>
                  <SelectItem value="NON_SHOP">Không bán ở Shop</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit">Lọc</Button>
              {hasFilters && (
                <Button asChild variant="outline">
                  <Link href="/gm/items">
                    <RotateCcwIcon aria-hidden="true" />
                    <span>Đặt lại</span>
                  </Link>
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Items Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vật phẩm</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead>Giá (Mua / Bán)</TableHead>
                <TableHead>Chỉ số</TableHead>
                <TableHead>Shop NPC</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Không tìm thấy vật phẩm nào khớp bộ lọc.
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
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background/80 p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getSpriteSrc(spriteKey)}
                              alt={item.name}
                              width={28}
                              height={28}
                              className="pixel-art size-7 object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-foreground">
                                {item.name}
                              </span>
                              {item.isStoryProtected && (
                                <Badge
                                  variant="phantomite"
                                  className="gap-1 px-1.5 py-0 text-[10px]"
                                >
                                  <LockIcon
                                    aria-hidden="true"
                                    className="size-2.5"
                                  />
                                  Cốt truyện
                                </Badge>
                              )}
                            </div>
                            <p className="font-mono text-xs text-muted-foreground">
                              {item.slug}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge variant="outline">
                          {ITEM_TYPE_LABELS[item.type]}
                        </Badge>
                      </TableCell>

                      <TableCell className="font-mono text-xs">
                        <span className="text-primary">{item.buyPrice}</span> /{" "}
                        <span className="text-muted-foreground">
                          {item.sellPrice} Coin
                        </span>
                      </TableCell>

                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {statParts.length > 0 ? statParts.join(" · ") : "—"}
                      </TableCell>

                      <TableCell className="text-xs">
                        {item.isShopAvailable && item.shopNpcCode ? (
                          <Badge variant="bloomus">
                            {GM_NPC_LABELS[
                              item.shopNpcCode as keyof typeof GM_NPC_LABELS
                            ] ?? item.shopNpcCode}
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Ẩn khỏi Shop</Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingItem(item);
                              setDialogOpen(true);
                            }}
                          >
                            <PencilIcon aria-hidden="true" />
                            <span>Sửa</span>
                          </Button>

                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={
                              item.isStoryProtected || deletingId === item.id
                            }
                            title={
                              item.isStoryProtected
                                ? "Vật phẩm cốt truyện không thể xóa"
                                : "Xóa vật phẩm"
                            }
                            onClick={() => handleDelete(item)}
                          >
                            <Trash2Icon aria-hidden="true" />
                            <span>Xóa</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <nav
          aria-label="Phân trang vật phẩm GM"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/70 px-4 py-3"
        >
          <p className="font-mono text-xs text-muted-foreground">
            Trang {page} / {totalPages}
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            {page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link
                  href={buildGmItemsHref({ q, type, shop, page: page - 1 })}
                >
                  <ChevronLeftIcon aria-hidden="true" />
                  <span>Trước</span>
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <ChevronLeftIcon aria-hidden="true" />
                <span>Trước</span>
              </Button>
            )}

            {pageNumbers.map((pageNumber) => (
              <Button
                key={pageNumber}
                asChild
                variant={pageNumber === page ? "default" : "ghost"}
                size="sm"
                className="min-w-9 font-mono"
              >
                <Link
                  href={buildGmItemsHref({ q, type, shop, page: pageNumber })}
                  aria-current={pageNumber === page ? "page" : undefined}
                >
                  {pageNumber}
                </Link>
              </Button>
            ))}

            {page < totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link
                  href={buildGmItemsHref({ q, type, shop, page: page + 1 })}
                >
                  <span>Sau</span>
                  <ChevronRightIcon aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <span>Sau</span>
                <ChevronRightIcon aria-hidden="true" />
              </Button>
            )}
          </div>
        </nav>
      )}

      <ItemEditorDialog
        key={`${editingItem?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        editingItem={editingItem}
        onOpenChange={setDialogOpen}
        onSaved={handleSaved}
      />
    </div>
  );
}
