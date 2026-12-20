"use client";

import * as React from "react";
import { CompassIcon, FlameIcon, LockIcon, MapPinIcon, XIcon } from "lucide-react";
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
} from "@/components/ui/tiny-swords";
import { MAP_IDS } from "@/lib/game/seed-catalog";
import type { UiSoundKey } from "@/lib/game/audio/sound-engine";
import { cn } from "@/lib/utils";

export interface WorldMapPanelProps {
  open: boolean;
  currentMapId: string;
  isWorldPurified?: boolean;
  playerLevel?: number;
  onClose: () => void;
  onUiSound?: (key: UiSoundKey) => void;
}

interface ExploredRegionMeta {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  dangerLevel: string;
  accentClass: string;
}

const EXPLORED_REGIONS: Readonly<Record<string, ExploredRegionMeta>> = {
  [MAP_IDS.SHIVERING_CANDLE]: {
    id: MAP_IDS.SHIVERING_CANDLE,
    name: "Shivering Candle",
    subtitle: "Center • Safe Village",
    description:
      "The last flickering candle amid the night woods. Home to the Village Elder, Luna, Healer Bloomer, Guard Gareth, and Blacksmith Orin.",
    dangerLevel: "Safe",
    accentClass: "border-amber-300/60 bg-amber-950/50",
  },
  [MAP_IDS.EAST_LATE_NIGHT]: {
    id: MAP_IDS.EAST_LATE_NIGHT,
    name: "East Late-Night Woods",
    subtitle: "Eastern Forest",
    description:
      "Lair of Spiders, Green Slimes, Nightwood Herbs, Ironwood trees, and the Boss The Big Wrecker.",
    dangerLevel: "Lv.1 – Lv.9",
    accentClass: "border-emerald-400/50 bg-emerald-950/45",
  },
  [MAP_IDS.WEST_LATE_NIGHT]: {
    id: MAP_IDS.WEST_LATE_NIGHT,
    name: "West Late-Night Woods",
    subtitle: "Western Forest",
    description:
      "A perilous road holding the Ruined Watchpost, patrolling Corrupted Goblins, and the gateway leading to the Ancient Temple.",
    dangerLevel: "Lv.4 – Lv.12",
    accentClass: "border-amber-400/50 bg-amber-950/45",
  },
  [MAP_IDS.SOUTH_LATE_NIGHT]: {
    id: MAP_IDS.SOUTH_LATE_NIGHT,
    name: "South Late-Night Woods",
    subtitle: "Southern Forest",
    description:
      "Dense woodland guarded by Snakes and home to the Sacred Aquamus Spring used to purify Phantomite Crystals.",
    dangerLevel: "Lv.8 – Lv.14",
    accentClass: "border-sky-400/50 bg-sky-950/45",
  },
  [MAP_IDS.ANCIENT_TEMPLE]: {
    id: MAP_IDS.ANCIENT_TEMPLE,
    name: "Ancient Temple",
    subtitle: "Far Western Ruins",
    description:
      "An ancient sanctum housing the Eternal Torch, Goblin Stalkers, and the throne room of final boss Warlordz Lv.20.",
    dangerLevel: "Lv.15 – Lv.20",
    accentClass: "border-purple-400/50 bg-purple-950/45",
  },
};

function UnchartedRegionCell({ label }: { label: string }) {
  return (
    <div
      aria-label={`${label} — Unexplored`}
      className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-[#050508] p-3 text-center text-[#c5c9da]/45 [@media(max-height:500px)]:min-h-10 [@media(max-height:500px)]:gap-0 [@media(max-height:500px)]:p-1"
    >
      <LockIcon aria-hidden="true" className="size-4 opacity-50 [@media(max-height:500px)]:size-3" />
      <span className="text-[11px] font-medium tracking-wide uppercase [@media(max-height:500px)]:text-[9px]">
        Unexplored
      </span>
      <span className="text-[10px] opacity-70 [@media(max-height:500px)]:hidden">{label}</span>
    </div>
  );
}

function ExploredRegionTile({
  region,
  isCurrent,
  isSelected,
  isPurifiedTorch,
  onSelect,
}: {
  region: ExploredRegionMeta;
  isCurrent: boolean;
  isSelected: boolean;
  isPurifiedTorch?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        "ts-cursor-pointer relative flex min-h-24 flex-col items-start justify-between rounded-xl border p-3 text-left transition-all focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none [@media(max-height:500px)]:min-h-11 [@media(max-height:500px)]:p-1.5",
        region.accentClass,
        isSelected ? "ring-2 ring-amber-300 brightness-110" : "hover:brightness-110",
      )}
    >
      <div className="flex w-full items-start justify-between gap-1">
        <span className="text-xs font-bold text-[#fff8ea] sm:text-sm [@media(max-height:500px)]:text-[10px] [@media(max-height:500px)]:leading-tight">
          {region.name}
        </span>
        {isCurrent && (
          <GameRibbonTitle
            color="yellow"
            size="tag"
            as="span"
            className="min-h-5 text-[10px]"
          >
            <MapPinIcon aria-hidden="true" className="mr-0.5 size-2.5" />
            <span>You</span>
          </GameRibbonTitle>
        )}
      </div>

      <p className="text-[11px] text-[#d9ceb8] [@media(max-height:500px)]:hidden">{region.subtitle}</p>

      <div className="flex flex-wrap items-center gap-1">
        <span className="rounded border border-amber-200/25 bg-black/45 px-1.5 py-0.5 font-mono text-[10px] text-amber-100">
          {region.dangerLevel}
        </span>
        {region.id === MAP_IDS.ANCIENT_TEMPLE && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded border bg-black/45 px-1.5 py-0.5 text-[10px]",
              isPurifiedTorch
                ? "border-[var(--color-flamus)]/60 text-[var(--color-flamus)]"
                : "border-[var(--color-phantomite)]/60 text-[var(--color-phantomite)]",
            )}
          >
            <FlameIcon aria-hidden="true" className="size-2.5" />
            <span>{isPurifiedTorch ? "Crimson Torch" : "Violet Torch"}</span>
          </span>
        )}
      </div>
    </button>
  );
}

/**
 * World map panel placing Shivering Candle at the center surrounded by the 4 explored
 * regions (`east_late_night`, `west_late_night`, `south_late_night`, `ancient_temple`),
 * framed in Tiny Swords `WoodTable` & `RegularPaper`.
 */
export function WorldMapPanel({
  open,
  currentMapId,
  isWorldPurified = false,
  playerLevel = 1,
  onClose,
  onUiSound,
}: WorldMapPanelProps) {
  const [selectedMapId, setSelectedMapId] = React.useState<string>(currentMapId);

  const selectRegion = (mapId: string) => {
    onUiSound?.("ui-interact");
    setSelectedMapId(mapId);
  };

  const activeRegion =
    EXPLORED_REGIONS[selectedMapId] ??
    EXPLORED_REGIONS[currentMapId] ??
    EXPLORED_REGIONS[MAP_IDS.SHIVERING_CANDLE];

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="border-0 bg-transparent p-0 shadow-none sm:max-w-3xl [@media(max-height:500px)]:w-[min(34rem,78vw)] [@media(max-height:500px)]:max-w-[78vw] [@media(max-height:500px)]:max-h-[78dvh]"
      >
        <GamePanel
          variant="wood-table"
          scale="md"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
        >
          <div className="space-y-4 [@media(max-height:500px)]:space-y-1.5">
            <DialogHeader>
              <div className="flex flex-wrap items-center justify-between gap-2 [@media(max-height:500px)]:flex-nowrap">
                <DialogTitle asChild>
                  <GameRibbonTitle
                    color="blue"
                    size="small"
                    as="h2"
                    className="[@media(max-height:500px)]:min-h-6 [@media(max-height:500px)]:text-[11px]"
                  >
                    <CompassIcon aria-hidden="true" className="mr-1.5 size-4 [@media(max-height:500px)]:size-3.5" />
                    <span>World Map — Shivering Candle</span>
                  </GameRibbonTitle>
                </DialogTitle>
                <div className="flex shrink-0 items-center gap-2 [@media(max-height:500px)]:gap-1">
                  <GameRibbonTitle
                    color="black"
                    size="tag"
                    as="span"
                    className="[@media(max-height:500px)]:min-h-5 [@media(max-height:500px)]:text-[10px]"
                  >
                    Current Level: Lv.{playerLevel}
                  </GameRibbonTitle>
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
              <DialogDescription className="text-sm text-[#e5d5b5] [@media(max-height:500px)]:hidden">
                Shivering Candle sits at the heart of the explored frontier. Lands
                beyond its borders remain shrouded in uncharted night.
              </DialogDescription>
            </DialogHeader>

            {/* Outer Darkened World Frame */}
            <div
              aria-label="Map of the 5 explored regions and unexplored territories"
              className="rounded-xl border border-amber-200/20 bg-[#05050a] p-3 shadow-inner [@media(max-height:500px)]:p-2"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4 [@media(max-height:500px)]:gap-1.5">
                <UnchartedRegionCell label="Northwest" />
                <UnchartedRegionCell label="North Late-Night" />
                <UnchartedRegionCell label="Far North" />
                <UnchartedRegionCell label="Northeast" />

                <ExploredRegionTile
                  region={EXPLORED_REGIONS[MAP_IDS.ANCIENT_TEMPLE]}
                  isCurrent={currentMapId === MAP_IDS.ANCIENT_TEMPLE}
                  isSelected={activeRegion.id === MAP_IDS.ANCIENT_TEMPLE}
                  isPurifiedTorch={isWorldPurified}
                  onSelect={() => selectRegion(MAP_IDS.ANCIENT_TEMPLE)}
                />
                <ExploredRegionTile
                  region={EXPLORED_REGIONS[MAP_IDS.WEST_LATE_NIGHT]}
                  isCurrent={currentMapId === MAP_IDS.WEST_LATE_NIGHT}
                  isSelected={activeRegion.id === MAP_IDS.WEST_LATE_NIGHT}
                  onSelect={() => selectRegion(MAP_IDS.WEST_LATE_NIGHT)}
                />
                <ExploredRegionTile
                  region={EXPLORED_REGIONS[MAP_IDS.SHIVERING_CANDLE]}
                  isCurrent={currentMapId === MAP_IDS.SHIVERING_CANDLE}
                  isSelected={activeRegion.id === MAP_IDS.SHIVERING_CANDLE}
                  onSelect={() => selectRegion(MAP_IDS.SHIVERING_CANDLE)}
                />
                <ExploredRegionTile
                  region={EXPLORED_REGIONS[MAP_IDS.EAST_LATE_NIGHT]}
                  isCurrent={currentMapId === MAP_IDS.EAST_LATE_NIGHT}
                  isSelected={activeRegion.id === MAP_IDS.EAST_LATE_NIGHT}
                  onSelect={() => selectRegion(MAP_IDS.EAST_LATE_NIGHT)}
                />

                <UnchartedRegionCell label="Western Abyss" />
                <UnchartedRegionCell label="Southwest" />
                <ExploredRegionTile
                  region={EXPLORED_REGIONS[MAP_IDS.SOUTH_LATE_NIGHT]}
                  isCurrent={currentMapId === MAP_IDS.SOUTH_LATE_NIGHT}
                  isSelected={activeRegion.id === MAP_IDS.SOUTH_LATE_NIGHT}
                  onSelect={() => selectRegion(MAP_IDS.SOUTH_LATE_NIGHT)}
                />
                <UnchartedRegionCell label="Southeast" />
              </div>
            </div>

            {/* Selected Region Summary */}
            <GamePanel
              variant="regular-paper"
              scale="sm"
              aria-live="polite"
              className="w-full"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-[#221409]">{activeRegion.name}</h3>
                <GameRibbonTitle color="red" size="tag" as="span">
                  {activeRegion.dangerLevel}
                </GameRibbonTitle>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4f3416] [@media(max-height:500px)]:mt-1 [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug">
                {activeRegion.description}
              </p>
            </GamePanel>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}
