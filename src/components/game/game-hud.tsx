"use client";

import { useState } from "react";
import {
  BackpackIcon,
  BookOpenIcon,
  Gamepad2Icon,
  Loader2Icon,
  MapIcon,
  MapPinIcon,
  MinusIcon,
  PlusIcon,
  ScrollTextIcon,
  SlidersHorizontalIcon,
  Volume2Icon,
} from "lucide-react";
import Link from "next/link";
import { useIsShortLandscape } from "@/components/layout/use-landscape-enforcement";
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
  hasQuestNotification?: boolean;
  hasInventoryNotification?: boolean;
  hasMapNotification?: boolean;
  isMuted: boolean;
  bgmVolume?: number;
  onOpenQuest: () => void;
  onOpenInventory: () => void;
  onOpenMap: () => void;
  onOpenCodex: () => void;
  onToggleMute: () => void;
  onChangeBgmVolume?: (volume: number) => void;
  onBeforeExit?: () => void | Promise<void>;
  isExiting?: boolean;
  exitHref?: string;
  overlay?: boolean;
  showTouchControlsToggle?: boolean;
  touchControlsEnabled?: boolean;
  onToggleTouchControls?: () => void;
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
  hasQuestNotification = false,
  hasInventoryNotification = false,
  hasMapNotification = false,
  isMuted,
  bgmVolume = DEFAULT_BGM_VOLUME,
  onOpenQuest,
  onOpenInventory,
  onOpenMap,
  onOpenCodex,
  onToggleMute,
  onChangeBgmVolume,
  onBeforeExit,
  isExiting = false,
  exitHref = "/saves",
  overlay = false,
  showTouchControlsToggle = false,
  touchControlsEnabled = false,
  onToggleTouchControls,
}: GameHudProps) {
  const isShortLandscape = useIsShortLandscape();
  const [volumePopoverOpen, setVolumePopoverOpen] = useState(false);
  const showVolumeControls = !isShortLandscape || volumePopoverOpen;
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
          "ts-hud-compact w-72 shrink-0 drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)] sm:w-84 [@media(max-height:500px)]:w-52",
          overlay && "pointer-events-auto",
        )}
      >
        <div className="flex min-w-0 flex-col gap-2 [@media(max-height:500px)]:gap-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5 [@media(max-height:500px)]:gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 [@media(max-height:500px)]:gap-1">
              <span className="max-w-24 truncate font-semibold tracking-wide text-[#fff8ea] [@media(max-height:500px)]:max-w-16 [@media(max-height:500px)]:text-xs">
                {characterName}
              </span>
              <span className="rounded border border-amber-300/35 bg-black/45 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-100 [@media(max-height:500px)]:px-1 [@media(max-height:500px)]:py-0 [@media(max-height:500px)]:text-[10px]">
                Lv.{level}
              </span>
              <GameRibbonTitle
                color={pathwayConfig.ribbonColor}
                size="tag"
                as="span"
                className="min-h-6 text-[11px] [@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
              >
                {pathwayConfig.label}
              </GameRibbonTitle>
            </div>

            <span
              aria-label={`Coin balance: ${coin}`}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-400/45 bg-black/50 px-2 py-0.5 font-mono text-xs font-bold text-amber-300 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-0 [@media(max-height:500px)]:text-[11px]"
            >
              <SpriteIcon
                src={TINY_SWORDS_ICONS.coin}
                className="size-4 [@media(max-height:500px)]:size-3.5"
              />
              <span>{coin}</span>
            </span>
          </div>

          <div
            className="flex flex-col gap-1.5 [@media(max-height:500px)]:gap-1"
            data-testid="hud-stat-bars"
          >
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

      {/* Top-Right: Tiny Swords action buttons (Quest, Inventory, Map, Codex, Audio, Exit) */}
      <div
        data-testid="hud-top-right-controls"
        className={cn(
          "flex flex-col items-end gap-1.5 drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)]",
          overlay && "pointer-events-auto",
        )}
      >
        <div className="flex flex-wrap items-center justify-end gap-1.5 [@media(max-height:500px)]:gap-1">
            <GameRibbonTitle
              color="black"
              size="tag"
              as="span"
              className="mr-0.5 [@media(max-height:500px)]:text-[11px]"
            >
              <MapPinIcon aria-hidden="true" className="mr-1 size-3 shrink-0 text-amber-300" />
              <span className="[@media(max-height:500px)]:max-w-28 [@media(max-height:500px)]:truncate">
                {formatMapDisplayName(currentMapId)}
              </span>
            </GameRibbonTitle>

            <div className="relative inline-flex">
              <GameButton
                type="button"
                variant="blue"
                size="small"
                shape="square"
                onClick={onOpenQuest}
                aria-label="Open Quest Log"
                title="Quest Log"
                className="[@media(max-height:500px)]:size-9"
                icon={<ScrollTextIcon aria-hidden="true" className="size-4 text-[#fff8ea]" />}
              />
              {hasQuestNotification ? (
                <HudNotificationDot label="New quest notification" />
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
                className="[@media(max-height:500px)]:size-9"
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
                className="[@media(max-height:500px)]:size-9"
                icon={<MapIcon aria-hidden="true" className="size-4 text-[#fff8ea]" />}
              />
              {hasMapNotification ? (
                <HudNotificationDot label="New world map notification" />
              ) : null}
            </div>

            <GameButton
              type="button"
              variant="blue"
              size="small"
              shape="square"
              onClick={onOpenCodex}
              aria-label="Open World Codex"
              title="World Codex"
              className="[@media(max-height:500px)]:size-9"
              icon={<BookOpenIcon aria-hidden="true" className="size-4 text-[#fff8ea]" />}
            />

            <GameButton
              type="button"
              variant={isMuted ? "red" : "blue"}
              size="small"
              shape="square"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute game audio" : "Mute game audio"}
              title={isMuted ? "Unmute Audio" : "Mute Audio"}
              className="[@media(max-height:500px)]:size-9"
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
              className="[@media(max-height:500px)]:size-9"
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
          </div>

          {(isShortLandscape || (showTouchControlsToggle && onToggleTouchControls)) && (
            <div className="flex items-center justify-end gap-1.5">
              {showTouchControlsToggle && onToggleTouchControls ? (
                <GameButton
                  type="button"
                  variant={touchControlsEnabled ? "blue" : "red"}
                  size="tiny"
                  shape="square"
                  onClick={onToggleTouchControls}
                  aria-label={
                    touchControlsEnabled
                      ? "Hide touch controls"
                      : "Show touch controls"
                  }
                  aria-pressed={touchControlsEnabled}
                  title={
                    touchControlsEnabled
                      ? "Hide Touch Controls"
                      : "Show Touch Controls"
                  }
                  icon={
                    <Gamepad2Icon
                      aria-hidden="true"
                      className="size-3.5 text-[#fff8ea]"
                    />
                  }
                />
              ) : null}

              {isShortLandscape ? (
                <GameButton
                  type="button"
                  variant="blue"
                  size="tiny"
                  shape="square"
                  pressed={volumePopoverOpen}
                  onClick={() => setVolumePopoverOpen((prev) => !prev)}
                  aria-label="Toggle music volume controls"
                  aria-expanded={volumePopoverOpen}
                  title="Music Volume"
                  className={cn(
                    volumePopoverOpen && "ring-1 ring-amber-300/80",
                  )}
                  icon={
                    <SlidersHorizontalIcon
                      aria-hidden="true"
                      className="size-3.5 text-[#fff8ea]"
                    />
                  }
                />
              ) : null}
            </div>
          )}

          {showVolumeControls ? (
            <div
              role="group"
              aria-label="Music volume controls"
              className={cn(
                "flex items-center gap-1.5 rounded border border-[#5a3b22] bg-black/45 px-2 py-0.5",
                isShortLandscape &&
                  "border-amber-300/45 bg-[#120e0a]/95 px-2.5 py-1 shadow-2xl",
              )}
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
          ) : null}
      </div>
    </header>
  );
}
