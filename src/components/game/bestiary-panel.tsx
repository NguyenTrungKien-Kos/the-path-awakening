"use client";

import * as React from "react";
import { BookOpenIcon, ExternalLinkIcon, SkullIcon } from "lucide-react";
import Link from "next/link";
import type { MonsterCategory } from "@/generated/prisma/enums";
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
import { cn } from "@/lib/utils";
import { formatMapDisplayName } from "@/lib/validations/save";

export interface BestiaryMonsterEntry {
  id: string;
  slug: string;
  name: string;
  category: MonsterCategory;
  lore: string;
  spriteKey: string;
  habitatMap: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  expReward: number;
  coinMin: number;
  coinMax: number;
  isBoss: boolean;
}

export interface BestiaryPanelProps {
  open: boolean;
  monsters: readonly BestiaryMonsterEntry[];
  onClose: () => void;
}

const CATEGORY_LABELS: Readonly<Record<MonsterCategory, string>> = {
  WILD_BEAST: "Thú hoang",
  SLIME: "Slime",
  GOBLIN: "Goblin",
  BOSS: "Boss",
};

function resolveMonsterSprite(spriteKey: string): SpriteKey {
  if (isValidSpriteKey(spriteKey)) {
    return spriteKey;
  }
  return "monster-shadow-wolf";
}

function BestiaryBody({
  monsters,
  onClose,
}: Omit<BestiaryPanelProps, "open">) {
  const [selectedSlug, setSelectedSlug] = React.useState<string | null>(
    monsters[0]?.slug ?? null,
  );

  const selectedMonster =
    monsters.find((m) => m.slug === selectedSlug) ?? monsters[0] ?? null;

  return (
    <DialogContent className="border-primary/30 bg-card/95 sm:max-w-4xl">
      <DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
          <DialogTitle className="flex items-center gap-2 text-lg text-foreground">
            <BookOpenIcon aria-hidden="true" className="size-5 text-primary" />
            <span>Sổ Tay Quái Vật (Bestiary)</span>
          </DialogTitle>
          <Badge variant="outline" className="font-mono text-xs">
            {monsters.length} loài đã ghi nhận
          </Badge>
        </div>
        <DialogDescription>
          Chọn từng loài thú hoang, quái vật hoặc Boss để xem Lore và thông số chiến
          đấu chi tiết.
        </DialogDescription>
      </DialogHeader>

      {monsters.length === 0 ? (
        <div className="rounded-xl border border-border bg-muted/30 p-8 text-center text-sm text-muted-foreground">
          Chưa có dữ liệu sinh vật trong Bestiary.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-[0.95fr_1.05fr]">
          {/* Left: Monster list */}
          <ul
            aria-label="Danh sách quái vật trong Bestiary"
            className="max-h-96 space-y-2 overflow-y-auto pr-1"
          >
            {monsters.map((monster) => {
              const isSelected = selectedMonster?.slug === monster.slug;
              return (
                <li key={monster.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedSlug(monster.slug)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      isSelected
                        ? "border-primary bg-primary/15"
                        : "border-border bg-muted/35 hover:border-primary/40 hover:bg-muted/60",
                    )}
                  >
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background/80 p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getSpriteSrc(resolveMonsterSprite(monster.spriteKey))}
                        alt={monster.name}
                        width={32}
                        height={32}
                        className="pixel-art size-8 object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-foreground">
                          {monster.name}
                        </span>
                        {monster.isBoss && (
                          <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                            BOSS
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {CATEGORY_LABELS[monster.category]} • Lv.{monster.level}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Right: Selected monster Lore & Stats */}
          {selectedMonster && (
            <aside
              aria-label="Chi tiết quái vật"
              aria-live="polite"
              className="flex flex-col justify-between rounded-xl border border-border bg-background/70 p-4"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-4 rounded-xl border border-border/80 bg-muted/40 p-3.5">
                  <div className="flex size-20 shrink-0 items-center justify-center rounded-xl border border-border bg-background/80 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getSpriteSrc(
                        resolveMonsterSprite(selectedMonster.spriteKey),
                      )}
                      alt={`Hình minh họa ${selectedMonster.name}`}
                      width={64}
                      height={64}
                      className="pixel-art size-16 object-contain"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-foreground">
                        {selectedMonster.name}
                      </h3>
                      {selectedMonster.isBoss && (
                        <Badge variant="destructive" className="gap-1 text-xs">
                          <SkullIcon aria-hidden="true" className="size-3" />
                          <span>Boss</span>
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Badge variant="secondary">
                        {CATEGORY_LABELS[selectedMonster.category]}
                      </Badge>
                      <Badge variant="outline" className="font-mono">
                        Lv.{selectedMonster.level}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Khu vực: {formatMapDisplayName(selectedMonster.habitatMap)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Lore
                  </p>
                  <p className="text-sm leading-relaxed text-foreground">
                    {selectedMonster.lore}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Chỉ số & Phần thưởng
                  </p>
                  <dl className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg border border-border/70 bg-muted/35 px-2.5 py-2">
                      <dt className="text-muted-foreground">HP tối đa</dt>
                      <dd className="font-mono font-semibold text-red-400">
                        {selectedMonster.maxHp}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-border/70 bg-muted/35 px-2.5 py-2">
                      <dt className="text-muted-foreground">ATK / DEF</dt>
                      <dd className="font-mono font-semibold text-foreground">
                        {selectedMonster.atk} / {selectedMonster.def}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-border/70 bg-muted/35 px-2.5 py-2">
                      <dt className="text-muted-foreground">EXP</dt>
                      <dd className="font-mono font-semibold text-sky-400">
                        +{selectedMonster.expReward}
                      </dd>
                    </div>
                    <div className="col-span-3 rounded-lg border border-border/70 bg-muted/35 px-2.5 py-2">
                      <dt className="text-muted-foreground">Coin rơi</dt>
                      <dd className="font-mono font-semibold text-primary">
                        {selectedMonster.coinMin === selectedMonster.coinMax
                          ? `${selectedMonster.coinMin} Coin`
                          : `${selectedMonster.coinMin} – ${selectedMonster.coinMax} Coin`}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <Button asChild variant="secondary" size="sm">
          <Link href="/codex?tab=monsters">
            <ExternalLinkIcon aria-hidden="true" className="size-4" />
            <span>Mở Bách Khoa (/codex)</span>
          </Link>
        </Button>

        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </DialogContent>
  );
}

/**
 * Bestiary modal listing wild beasts, monsters, and bosses with Lore, stats,
 * and a shortcut link to `/codex`.
 */
export function BestiaryPanel({ open, monsters, onClose }: BestiaryPanelProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      {open && <BestiaryBody monsters={monsters} onClose={onClose} />}
    </Dialog>
  );
}
