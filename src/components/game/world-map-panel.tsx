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
    subtitle: "Trung tâm • Làng an toàn",
    description:
      "Ngọn nến cuối cùng giữa rừng đêm. Nơi sinh sống của Già Làng, Luna, Thầy thuốc Bloomer, Lính gác Gareth và Thợ rèn Orin.",
    dangerLevel: "An toàn",
    accentClass: "border-primary/60 bg-primary/15",
  },
  [MAP_IDS.EAST_LATE_NIGHT]: {
    id: MAP_IDS.EAST_LATE_NIGHT,
    name: "Đông Late-Night",
    subtitle: "Khu rừng phía Đông",
    description:
      "Nơi trú ngụ của Sói Bóng Đêm, bầy Slime Lục Nhầy, Thảo Dược Rừng Đêm, Gỗ Thiết Mộc và sào huyệt Boss The Big Wrecker.",
    dangerLevel: "Lv.1 – Lv.9",
    accentClass: "border-emerald-500/50 bg-emerald-500/10",
  },
  [MAP_IDS.WEST_LATE_NIGHT]: {
    id: MAP_IDS.WEST_LATE_NIGHT,
    name: "Tây Late-Night",
    subtitle: "Khu rừng phía Tây",
    description:
      "Tuyến đường có Trạm gác bị phá hủy, bầy Goblin Tha Hóa tuần tra và cánh cổng dẫn thẳng tới Đền Thờ Cổ.",
    dangerLevel: "Lv.4 – Lv.12",
    accentClass: "border-amber-500/50 bg-amber-500/10",
  },
  [MAP_IDS.SOUTH_LATE_NIGHT]: {
    id: MAP_IDS.SOUTH_LATE_NIGHT,
    name: "Nam Late-Night",
    subtitle: "Khu rừng phía Nam",
    description:
      "Vùng rừng rậm có Lợn Rừng Rêu canh giữ và Dòng Suối Thiêng Aquamus dùng để thanh tẩy Tinh Thể Phantomite.",
    dangerLevel: "Lv.8 – Lv.14",
    accentClass: "border-[var(--color-aquamus)]/50 bg-[var(--color-aquamus)]/10",
  },
  [MAP_IDS.ANCIENT_TEMPLE]: {
    id: MAP_IDS.ANCIENT_TEMPLE,
    name: "Đền Thờ Cổ",
    subtitle: "Tận cùng phía Tây",
    description:
      "Thánh địa cổ đại có Ngọn Đuốc Vĩnh Hằng, bầy Goblin Rình Rập và đại điện của trùm cuối Warlordz Lv.20.",
    dangerLevel: "Lv.15 – Lv.20",
    accentClass: "border-[var(--color-phantomite)]/50 bg-[var(--color-phantomite)]/10",
  },
};

function UnchartedRegionCell({ label }: { label: string }) {
  return (
    <div
      aria-label={`${label} — Chưa khai phá`}
      className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-[#050508] p-3 text-center text-muted-foreground/50"
    >
      <LockIcon aria-hidden="true" className="size-4 opacity-50" />
      <span className="text-[11px] font-medium tracking-wide uppercase">
        Chưa khai phá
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
            <span>Bạn</span>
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
            <span>{isPurifiedTorch ? "Đuốc Đỏ" : "Đuốc Tím"}</span>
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
              <span>Bản Đồ Thế Giới — Shivering Candle</span>
            </DialogTitle>
            <Badge variant="outline" className="font-mono text-xs">
              Cấp hiện tại: Lv.{playerLevel}
            </Badge>
          </div>
          <DialogDescription>
            Shivering Candle nằm ở trung tâm vùng đất đã khai phá. Các vùng ngoài
            biên giới bị bao phủ bởi màn đêm chưa được thám hiểm.
          </DialogDescription>
        </DialogHeader>

        {/* Outer Darkened World Frame */}
        <div
          aria-label="Sơ đồ 5 khu vực và vùng thế giới chưa khai phá"
          className="rounded-2xl border border-white/10 bg-[#030306] p-3 shadow-inner"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            {/* Row 1: Northern Uncharted Frontier */}
            <UnchartedRegionCell label="Tây Bắc" />
            <UnchartedRegionCell label="Bắc Late-Night" />
            <UnchartedRegionCell label="Trung Bắc" />
            <UnchartedRegionCell label="Đông Bắc" />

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
            <UnchartedRegionCell label="Vực Sâu Tây" />
            <UnchartedRegionCell label="Tây Nam" />
            <ExploredRegionTile
              region={EXPLORED_REGIONS[MAP_IDS.SOUTH_LATE_NIGHT]}
              isCurrent={currentMapId === MAP_IDS.SOUTH_LATE_NIGHT}
              isSelected={activeRegion.id === MAP_IDS.SOUTH_LATE_NIGHT}
              onSelect={() => setSelectedMapId(MAP_IDS.SOUTH_LATE_NIGHT)}
            />
            <UnchartedRegionCell label="Đông Nam" />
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
            Đóng bản đồ
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
