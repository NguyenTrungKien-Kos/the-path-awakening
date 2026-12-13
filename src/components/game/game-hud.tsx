"use client";

import {
  BackpackIcon,
  Loader2Icon,
  MapIcon,
  MapPinIcon,
  MinusIcon,
  PlusIcon,
  ScrollTextIcon,
  Volume2Icon,
} from "lucide-react";
import Link from "next/link";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
  GameStatBar,
  TINY_SWORDS_ICONS,
  type GameRibbonColor,
} from "@/components/ui/tiny-swords";
import { DEFAULT_BGM_VOLUME } from "@/lib/game/audio/sound-engine";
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
  hasQuestNotification?: boolean;
  hasInventoryNotification?: boolean;
  hasMapNotification?: boolean;
  hasBestiaryNotification?: boolean;
  isMuted: boolean;
  bgmVolume?: number;
  onOpenQuest: () => void;
  onOpenInventory: () => void;
  onOpenMap: () => void;
  onOpenBestiary: () => void;
  onToggleMute: () => void;
  onChangeBgmVolume?: (volume: number) => void;
  onBeforeExit?: () => void | Promise<void>;
  isExiting?: boolean;
  exitHref?: string;
  overlay?: boolean;
}

const PATHWAY_RIBBON_CONFIG: Readonly<
  Record<PathwayType, { label: string; ribbonColor: GameRibbonColor }>
> = {
  NONE: { label: "Unawakened", ribbonColor: "black" },
  FLAMUS: { label: "Flamus", ribbonColor: "red" },
  AQUAMUS: { label: "Aquamus", ribbonColor: "blue" },
  BLOOMUS: { label: "Bloomus", ribbonColor: "yellow" },
};

function SpriteIcon({ src, className }: { src: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "ts-pixelated inline-block size-5 shrink-0 bg-contain bg-center bg-no-repeat",
        className,
      )}
      style={{ backgroundImage: `url(${src})` }}
    />
  );
}

function HudNotificationDot({ label }: { label: string }) {
  return (
    <span
      role="status"
      aria-label={label}
      className="pointer-events-none absolute -top-0.5 -right-0.5 z-10 size-2.5 rounded-full border border-[#1b1109] bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.9)]"
    />
  );
}

/**
 * In-game HUD placing a fixed-width SpecialPaper status frame (Character,
 * Pathway SmallRibbon, Coin Icon_03, HP & Mana GameStatBars) on the top-left
 * and SmallBlue/SmallRedSquareButton controls on the right.
 */
export function GameHud({
  characterName,
  pathway,
  level,
  hp,
  maxHp,
  mana,
  maxMana,
  coin,
  currentMapId,
  activeQuestCount = 0,
  hasQuestNotification = false,
  hasInventoryNotification = false,
  hasMapNotification = false,
  hasBestiaryNotification = false,
  isMuted,
  bgmVolume = DEFAULT_BGM_VOLUME,
  onOpenQuest,
  onOpenInventory,
  onOpenMap,
  onOpenBestiary,
  onToggleMute,
  onChangeBgmVolume,
  onBeforeExit,
  isExiting = false,
  exitHref = "/saves",
  overlay = false,
}: GameHudProps) {
  const pathwayConfig = PATHWAY_RIBBON_CONFIG[pathway];
  const volumePercent = Math.round(Math.min(1, Math.max(0, bgmVolume)) * 100);

  function adjustVolumeBy(deltaPercent: number) {
    const nextPercent = Math.min(100, Math.max(0, volumePercent + deltaPercent));
    onChangeBgmVolume?.(nextPercent / 100);
  }

  return (
    <header
      aria-label="Character status and HUD controls"
      className={cn(
        overlay
          ? "pointer-events-none flex items-start justify-between gap-2"
          : "flex flex-col justify-between gap-3 lg:flex-row lg:items-start",
      )}
    >
      {/* Top-Left: Fixed-width SpecialPaper frame with Character Name, Level, Pathway Ribbon, Coin, HP & Mana */}
      <GamePanel
        variant="special-paper"
        scale="sm"
        className={cn(
          "w-72 shrink-0 drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)] sm:w-84",
          overlay && "pointer-events-auto",
        )}
      >
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="max-w-24 truncate font-semibold tracking-wide text-[#fff8ea]">
                {characterName}
              </span>
              <span className="rounded border border-amber-300/35 bg-black/45 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-100">
                Lv.{level}
              </span>
              <GameRibbonTitle
                color={pathwayConfig.ribbonColor}
                size="tag"
                as="span"
                className="min-h-6 text-[11px]"
              >
                {pathwayConfig.label}
              </GameRibbonTitle>
            </div>

            <span
              aria-label={`Coin balance: ${coin}`}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-400/45 bg-black/50 px-2 py-0.5 font-mono text-xs font-bold text-amber-300"
            >
              <SpriteIcon src={TINY_SWORDS_ICONS.coin} className="size-4" />
              <span>{coin}</span>
            </span>
          </div>

          <div className="flex flex-col gap-1.5" data-testid="hud-stat-bars">
            <GameStatBar
              value={hp}
              max={maxHp}
              tone="hp"
              size="small"
              label="HP"
              ariaLabel="HP Bar"
              showValue
            />
            <GameStatBar
              value={mana}
              max={maxMana}
              tone="mana"
              size="small"
              label="MN"
              ariaLabel="Mana Bar"
              showValue
            />
          </div>
        </div>
      </GamePanel>

      {/* Top-Right: Tiny Swords action buttons (Quest, Inventory, Map, Bestiary, Audio, Exit) */}
      <GamePanel
        variant="wood-table"
        scale="sm"
        className={cn(
          "drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)]",
          overlay && "pointer-events-auto",
        )}
      >
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative inline-flex">
              <GameButton
                type="button"
                variant="blue"
                size="small"
                shape="square"
                onClick={onOpenQuest}
                aria-label="Open Quest Log"
                title="Quest Log"
                icon={<ScrollTextIcon aria-hidden="true" className="size-4 text-[#fff8ea]" />}
              />
              {hasQuestNotification ? (
                <HudNotificationDot label="New quest notification" />
              ) : null}
              {activeQuestCount > 0 ? (
                <span className="ts-text-shadow pointer-events-none absolute -right-0.5 -bottom-0.5 z-10 rounded-full border border-[#1b1109] bg-amber-400 px-1 font-mono text-[10px] leading-tight font-bold text-[#1b1109]">
                  {activeQuestCount}
                </span>
              ) : null}
            </div>

            <div className="relative inline-flex">
              <GameButton
                type="button"
                variant="blue"
                size="small"
                shape="square"
                onClick={onOpenInventory}
                aria-label="Open Equipment and Inventory"
                title="Equipment & Inventory"
                icon={<BackpackIcon aria-hidden="true" className="size-4 text-[#fff8ea]" />}
              />
              {hasInventoryNotification ? (
                <HudNotificationDot label="New inventory notification" />
              ) : null}
            </div>

            <div className="relative inline-flex">
              <GameButton
                type="button"
                variant="blue"
                size="small"
                shape="square"
                onClick={onOpenMap}
                aria-label="Open World Map"
                title="World Map"
                icon={<MapIcon aria-hidden="true" className="size-4 text-[#fff8ea]" />}
              />
              {hasMapNotification ? (
                <HudNotificationDot label="New world map notification" />
              ) : null}
            </div>

            <div className="relative inline-flex">
              <GameButton
                type="button"
                variant="blue"
                size="small"
                shape="square"
                onClick={onOpenBestiary}
                aria-label="Open Monster Bestiary"
                title="Monster Bestiary"
                icon={<SpriteIcon src={TINY_SWORDS_ICONS.sword} />}
              />
              {hasBestiaryNotification ? (
                <HudNotificationDot label="New bestiary notification" />
              ) : null}
            </div>

            <GameButton
              type="button"
              variant={isMuted ? "red" : "blue"}
              size="small"
              shape="square"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute game audio" : "Mute game audio"}
              title={isMuted ? "Unmute Audio" : "Mute Audio"}
              icon={
                <span className="relative inline-flex items-center justify-center">
                  <SpriteIcon src={TINY_SWORDS_ICONS.audio} />
                  {isMuted ? (
                    <span
                      aria-hidden="true"
                      className="absolute h-0.5 w-6 rotate-45 rounded bg-[#fff8ea] shadow-[0_1px_0_#1b1109]"
                    />
                  ) : null}
                </span>
              }
            />

            <GameButton
              asChild
              variant="red"
              size="small"
              shape="square"
              disabled={isExiting}
            >
              <Link
                href={exitHref}
                prefetch={false}
                aria-label={
                  isExiting
                    ? "Saving progress and exiting to Save Slots"
                    : "Exit to Save Slots"
                }
                title={isExiting ? "Saving & Exiting..." : "Exit to Save Slots"}
                aria-disabled={isExiting || undefined}
                aria-busy={isExiting || undefined}
                className={isExiting ? "pointer-events-none opacity-75" : undefined}
                onClick={(event) => {
                  if (isExiting) {
                    event.preventDefault();
                    return;
                  }
                  if (
                    !onBeforeExit ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey ||
                    event.button !== 0
                  ) {
                    return;
                  }
                  event.preventDefault();
                  void onBeforeExit();
                }}
              >
                {isExiting ? (
                  <Loader2Icon
                    aria-hidden="true"
                    className="size-4 animate-spin text-[#fff8ea]"
                  />
                ) : (
                  <SpriteIcon src={TINY_SWORDS_ICONS.exit} />
                )}
              </Link>
            </GameButton>

            <GameRibbonTitle color="black" size="tag" as="span" className="ml-0.5">
              <MapPinIcon aria-hidden="true" className="mr-1 size-3 text-amber-300" />
              <span>{formatMapDisplayName(currentMapId)}</span>
            </GameRibbonTitle>
          </div>

          <div
            role="group"
            aria-label="Music volume controls"
            className="flex items-center gap-1.5 rounded border border-[#5a3b22] bg-black/45 px-2 py-0.5"
          >
            <Volume2Icon aria-hidden="true" className="size-3.5 shrink-0 text-amber-200" />
            <GameButton
              type="button"
              variant="blue"
              size="tiny"
              shape="square"
              disabled={!isMuted && volumePercent <= 0}
              onClick={() => adjustVolumeBy(-10)}
              aria-label="Decrease music volume"
              title="Decrease Music Volume"
              icon={<MinusIcon aria-hidden="true" className="size-3 text-[#fff8ea]" />}
            />
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={volumePercent}
              onChange={(event) => onChangeBgmVolume?.(Number(event.target.value) / 100)}
              aria-label="Music volume"
              className={cn(
                "h-1.5 w-20 cursor-pointer accent-amber-400 sm:w-24",
                isMuted && "opacity-60",
              )}
            />
            <GameButton
              type="button"
              variant="blue"
              size="tiny"
              shape="square"
              disabled={!isMuted && volumePercent >= 100}
              onClick={() => adjustVolumeBy(10)}
              aria-label="Increase music volume"
              title="Increase Music Volume"
              icon={<PlusIcon aria-hidden="true" className="size-3 text-[#fff8ea]" />}
            />
            <span
              data-testid="music-volume-value"
              className="w-9 text-right font-mono text-[11px] font-semibold text-amber-100"
            >
              {isMuted ? "Mute" : `${volumePercent}%`}
            </span>
          </div>
        </div>
      </GamePanel>
    </header>
  );
}
