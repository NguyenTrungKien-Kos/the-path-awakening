"use client";

import {
  BackpackIcon,
  BookOpenIcon,
  CoinsIcon,
  CrownIcon,
  FlameIcon,
  LogOutIcon,
  MapIcon,
  MapPinIcon,
  ScrollTextIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import Link from "next/link";
import type { PathwayType } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatMapDisplayName } from "@/lib/validations/save";

export interface GameHudProps {
  characterName: string;
  title?: string | null;
  pathway: PathwayType;
  level: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  coin: number;
  currentMapId: string;
  activeQuestCount?: number;
  isMuted: boolean;
  onOpenQuest: () => void;
  onOpenInventory: () => void;
  onOpenMap: () => void;
  onOpenBestiary: () => void;
  onToggleMute: () => void;
  exitHref?: string;
  overlay?: boolean;
}

const PATHWAY_BADGE_STYLES: Readonly<
  Record<PathwayType, { label: string; className: string }>
> = {
  NONE: {
    label: "Chưa thức tỉnh",
    className: "border-destructive/50 bg-destructive/15 text-destructive",
  },
  FLAMUS: {
    label: "Flamus",
    className:
      "border-[var(--color-flamus)]/50 bg-[var(--color-flamus)]/15 text-[var(--color-flamus)]",
  },
  AQUAMUS: {
    label: "Aquamus",
    className:
      "border-[var(--color-aquamus)]/50 bg-[var(--color-aquamus)]/15 text-[var(--color-aquamus)]",
  },
  BLOOMUS: {
    label: "Bloomus",
    className:
      "border-[var(--color-bloomus)]/50 bg-[var(--color-bloomus)]/15 text-[var(--color-bloomus)]",
  },
};

function computePercent(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / max) * 100)));
}

/**
 * In-game HUD placing Quest/Inventory/Map/Bestiary/Audio/Exit controls on the left
 * and Character Name (+ Title), HP bar, Mana bar, and Coin count on the top-right.
 */
export function GameHud({
  characterName,
  title,
  pathway,
  level,
  hp,
  maxHp,
  mana,
  maxMana,
  coin,
  currentMapId,
  activeQuestCount = 0,
  isMuted,
  onOpenQuest,
  onOpenInventory,
  onOpenMap,
  onOpenBestiary,
  onToggleMute,
  exitHref = "/saves",
  overlay = false,
}: GameHudProps) {
  const hpPercent = computePercent(hp, maxHp);
  const manaPercent = computePercent(mana, maxMana);
  const pathwayStyle = PATHWAY_BADGE_STYLES[pathway];

  return (
    <header
      aria-label="Thanh trạng thái nhân vật và điều khiển HUD"
      className={cn(
        overlay
          ? "pointer-events-none flex items-start justify-between gap-2"
          : "flex flex-col justify-between gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-lg lg:flex-row lg:items-center",
      )}
    >
      {/* Left: Action icons (Quest, Trang bị, Map, Bestiary, Âm thanh, Thoát) */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-1.5",
          overlay &&
            "pointer-events-auto rounded-xl border border-border/80 bg-card/85 px-2.5 py-1.5 shadow-lg backdrop-blur-md",
        )}
      >
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onOpenQuest}
          aria-label="Mở bảng Nhiệm vụ (Quest)"
          className="relative"
        >
          <ScrollTextIcon aria-hidden="true" className="size-4 text-primary" />
          <span>Quest</span>
          {activeQuestCount > 0 && (
            <Badge
              variant="default"
              className="ml-0.5 h-4 min-w-4 px-1 font-mono text-[10px]"
            >
              {activeQuestCount}
            </Badge>
          )}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenInventory}
          aria-label="Mở bảng Trang bị và Túi đồ"
        >
          <BackpackIcon aria-hidden="true" className="size-4" />
          <span>Trang bị</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenMap}
          aria-label="Mở Bản đồ thế giới"
        >
          <MapIcon aria-hidden="true" className="size-4" />
          <span>Bản đồ</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenBestiary}
          aria-label="Mở sổ tay quái vật Bestiary"
        >
          <BookOpenIcon aria-hidden="true" className="size-4" />
          <span>Bestiary</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onToggleMute}
          aria-label={isMuted ? "Bật âm thanh game" : "Tắt âm thanh game"}
        >
          {isMuted ? (
            <VolumeXIcon aria-hidden="true" className="size-4" />
          ) : (
            <Volume2Icon aria-hidden="true" className="size-4" />
          )}
        </Button>

        <Button asChild variant="ghost" size="icon-sm">
          <Link href={exitHref} aria-label="Thoát về danh sách Save Slots">
            <LogOutIcon aria-hidden="true" className="size-4" />
          </Link>
        </Button>

        <Badge variant="outline" className="ml-1 font-mono text-xs text-primary">
          <MapPinIcon aria-hidden="true" className="size-3" />
          <span>{formatMapDisplayName(currentMapId)}</span>
        </Badge>
      </div>

      {/* Top-Right: Character Name (+ Title), HP bar, MN bar, Coin */}
      <div
        className={cn(
          "flex flex-col gap-1.5 rounded-xl border border-border/80 px-3 py-2",
          overlay
            ? "pointer-events-auto min-w-64 bg-card/85 shadow-lg backdrop-blur-md sm:min-w-72"
            : "bg-background/70 sm:min-w-80",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-foreground">
              {characterName}
            </span>
            <Badge variant="outline" className="font-mono text-[11px]">
              Lv.{level}
            </Badge>
            {title && (
              <Badge
                variant="outline"
                className="gap-1 border-primary/50 bg-primary/15 text-[11px] text-primary"
              >
                <CrownIcon aria-hidden="true" className="size-3" />
                <span>{title}</span>
              </Badge>
            )}
            <Badge variant="outline" className={cn("text-[11px]", pathwayStyle.className)}>
              <FlameIcon aria-hidden="true" className="size-3" />
              <span>{pathwayStyle.label}</span>
            </Badge>
          </div>

          <Badge
            variant="outline"
            aria-label={`Số Coin: ${coin}`}
            className="gap-1 border-primary/50 bg-primary/15 font-mono text-xs font-semibold text-primary"
          >
            <CoinsIcon aria-hidden="true" className="size-3.5" />
            <span>{coin}</span>
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {/* HP Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="font-semibold text-red-400">HP</span>
              <span className="text-foreground">
                {hp}/{maxHp}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Thanh máu HP"
              aria-valuenow={hp}
              aria-valuemin={0}
              aria-valuemax={maxHp}
              className="h-2 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-red-500 transition-all"
                style={{ width: `${hpPercent}%` }}
              />
            </div>
          </div>

          {/* Mana Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="font-semibold text-sky-400">MN</span>
              <span className="text-foreground">
                {mana}/{maxMana}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Thanh năng lượng Mana"
              aria-valuenow={mana}
              aria-valuemin={0}
              aria-valuemax={maxMana}
              className="h-2 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-sky-500 transition-all"
                style={{ width: `${manaPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
