"use client";

import * as React from "react";
import { CompassIcon, FlameIcon, LockIcon, MapPinIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MAP_IDS } from "@/lib/game/seed-catalog";
import { cn } from "@/lib/utils";

export interface WorldMapPanelProps {
  open: boolean;
  currentMapId: string;
  isWorldPurified?: boolean;
  playerLevel?: number;
  onClose: () => void;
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
    accentClass: "border-primary/60 bg-primary/15",
  },
  [MAP_IDS.EAST_LATE_NIGHT]: {
    id: MAP_IDS.EAST_LATE_NIGHT,
    name: "East Late-Night Woods",
    subtitle: "Eastern Forest",
    description:
      "Lair of Shadow Wolves, Green Slimes, Nightwood Herbs, Ironwood trees, and the Boss The Big Wrecker.",
    dangerLevel: "Lv.1 – Lv.9",
    accentClass: "border-emerald-500/50 bg-emerald-500/10",
  },
  [MAP_IDS.WEST_LATE_NIGHT]: {
    id: MAP_IDS.WEST_LATE_NIGHT,
    name: "West Late-Night Woods",
    subtitle: "Western Forest",
    description:
      "A perilous road holding the Ruined Watchpost, patrolling Corrupted Goblins, and the gateway leading to the Ancient Temple.",
    dangerLevel: "Lv.4 – Lv.12",
    accentClass: "border-amber-500/50 bg-amber-500/10",
  },
  [MAP_IDS.SOUTH_LATE_NIGHT]: {
    id: MAP_IDS.SOUTH_LATE_NIGHT,
    name: "South Late-Night Woods",
    subtitle: "Southern Forest",
    description:
      "Dense woodland guarded by Moss Boars and home to the Sacred Aquamus Spring used to purify Phantomite Crystals.",
    dangerLevel: "Lv.8 – Lv.14",
    accentClass: "border-[var(--color-aquamus)]/50 bg-[var(--color-aquamus)]/10",
  },
  [MAP_IDS.ANCIENT_TEMPLE]: {
    id: MAP_IDS.ANCIENT_TEMPLE,
    name: "Ancient Temple",
    subtitle: "Far Western Ruins",
    description:
      "An ancient sanctum housing the Eternal Torch, Goblin Stalkers, and the throne room of final boss Warlordz Lv.20.",
    dangerLevel: "Lv.15 – Lv.20",
    accentClass: "border-[var(--color-phantomite)]/50 bg-[var(--color-phantomite)]/10",
  },
};

function UnchartedRegionCell({ label }: { label: string }) {
  return (
    <div
      aria-label={`${label} — Unexplored`}
      className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-[#050508] p-3 text-center text-muted-foreground/50"
    >
      <LockIcon aria-hidden="true" className="size-4 opacity-50" />
      <span className="text-[11px] font-medium tracking-wide uppercase">
        Unexplored
      </span>
      <span className="text-[10px] opacity-70">{label}</span>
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
        "relative flex min-h-24 flex-col items-start justify-between rounded-xl border p-3 text-left transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        region.accentClass,
        isSelected
          ? "ring-2 ring-primary"
          : "hover:brightness-110",
      )}
    >
      <div className="flex w-full items-start justify-between gap-1">
        <span className="text-xs font-bold text-foreground sm:text-sm">
          {region.name}
        </span>
        {isCurrent && (
          <Badge variant="default" className="gap-1 px-1.5 py-0 text-[10px]">
            <MapPinIcon aria-hidden="true" className="size-2.5" />
            <span>You</span>
          </Badge>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">{region.subtitle}</p>

      <div className="flex flex-wrap items-center gap-1">
        <Badge variant="outline" className="font-mono text-[10px]">
          {region.dangerLevel}
        </Badge>
        {region.id === MAP_IDS.ANCIENT_TEMPLE && (
          <Badge
            variant="outline"
            className={cn(
              "gap-0.5 text-[10px]",
              isPurifiedTorch
                ? "border-[var(--color-flamus)]/60 text-[var(--color-flamus)]"
                : "border-[var(--color-phantomite)]/60 text-[var(--color-phantomite)]",
            )}
          >
            <FlameIcon aria-hidden="true" className="size-2.5" />
            <span>{isPurifiedTorch ? "Crimson Torch" : "Violet Torch"}</span>
          </Badge>
        )}
      </div>
    </button>
  );
}

/**
 * World map panel placing Shivering Candle at the center surrounded by the 4 explored
 * regions (`east_late_night`, `west_late_night`, `south_late_night`, `ancient_temple`),
 * with the outer world darkened as "Chưa khai phá".
 */
export function WorldMapPanel({
  open,
  currentMapId,
  isWorldPurified = false,
  playerLevel = 1,
  onClose,
}: WorldMapPanelProps) {
  const [selectedMapId, setSelectedMapId] = React.useState<string>(currentMapId);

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
      <DialogContent className="border-primary/30 bg-card/95 sm:max-w-3xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <DialogTitle className="flex items-center gap-2 text-lg text-foreground">
              <CompassIcon aria-hidden="true" className="size-5 text-primary" />
              <span>World Map — Shivering Candle</span>
            </DialogTitle>
            <Badge variant="outline" className="font-mono text-xs">
              Current Level: Lv.{playerLevel}
            </Badge>
          </div>
          <DialogDescription>
            Shivering Candle sits at the heart of the explored frontier. Lands beyond
            its borders remain shrouded in uncharted night.
          </DialogDescription>
        </DialogHeader>

        {/* Outer Darkened World Frame */}
        <div
          aria-label="Map of the 5 explored regions and unexplored territories"
          className="rounded-2xl border border-white/10 bg-[#030306] p-3 shadow-inner"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            {/* Row 1: Northern Uncharted Frontier */}
            <UnchartedRegionCell label="Northwest" />
            <UnchartedRegionCell label="North Late-Night" />
            <UnchartedRegionCell label="Far North" />
            <UnchartedRegionCell label="Northeast" />

            {/* Row 2: Ancient Temple <-> West <-> Shivering Candle (Center) <-> East */}
            <ExploredRegionTile
              region={EXPLORED_REGIONS[MAP_IDS.ANCIENT_TEMPLE]}
              isCurrent={currentMapId === MAP_IDS.ANCIENT_TEMPLE}
              isSelected={activeRegion.id === MAP_IDS.ANCIENT_TEMPLE}
              isPurifiedTorch={isWorldPurified}
              onSelect={() => setSelectedMapId(MAP_IDS.ANCIENT_TEMPLE)}
            />
            <ExploredRegionTile
              region={EXPLORED_REGIONS[MAP_IDS.WEST_LATE_NIGHT]}
              isCurrent={currentMapId === MAP_IDS.WEST_LATE_NIGHT}
              isSelected={activeRegion.id === MAP_IDS.WEST_LATE_NIGHT}
              onSelect={() => setSelectedMapId(MAP_IDS.WEST_LATE_NIGHT)}
            />
            <ExploredRegionTile
              region={EXPLORED_REGIONS[MAP_IDS.SHIVERING_CANDLE]}
              isCurrent={currentMapId === MAP_IDS.SHIVERING_CANDLE}
              isSelected={activeRegion.id === MAP_IDS.SHIVERING_CANDLE}
              onSelect={() => setSelectedMapId(MAP_IDS.SHIVERING_CANDLE)}
            />
            <ExploredRegionTile
              region={EXPLORED_REGIONS[MAP_IDS.EAST_LATE_NIGHT]}
              isCurrent={currentMapId === MAP_IDS.EAST_LATE_NIGHT}
              isSelected={activeRegion.id === MAP_IDS.EAST_LATE_NIGHT}
              onSelect={() => setSelectedMapId(MAP_IDS.EAST_LATE_NIGHT)}
            />

            {/* Row 3: Southern Sector (South Late-Night under Shivering Candle) */}
            <UnchartedRegionCell label="Western Abyss" />
            <UnchartedRegionCell label="Southwest" />
            <ExploredRegionTile
              region={EXPLORED_REGIONS[MAP_IDS.SOUTH_LATE_NIGHT]}
              isCurrent={currentMapId === MAP_IDS.SOUTH_LATE_NIGHT}
              isSelected={activeRegion.id === MAP_IDS.SOUTH_LATE_NIGHT}
              onSelect={() => setSelectedMapId(MAP_IDS.SOUTH_LATE_NIGHT)}
            />
            <UnchartedRegionCell label="Southeast" />
          </div>
        </div>

        {/* Selected Region Summary */}
        <div
          aria-live="polite"
          className="rounded-xl border border-border bg-muted/40 p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-foreground">{activeRegion.name}</h3>
            <Badge variant="outline" className="font-mono text-xs text-primary">
              {activeRegion.dangerLevel}
            </Badge>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {activeRegion.description}
          </p>
        </div>

        <div className="flex justify-end border-t border-border pt-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close Map
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
