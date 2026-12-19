"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  CompassIcon,
  ExternalLinkIcon,
  ShieldIcon,
  ZapIcon,
} from "lucide-react";
import {
  gmSetTestLevelAction,
  gmTeleportMapAction,
} from "@/app/actions/gm-ingame-actions";
import {
  useIsShortLandscape,
  useIsTouchDevice,
} from "@/components/layout/use-landscape-enforcement";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VALID_MAP_IDS } from "@/lib/validations/gameplay";
import { formatMapDisplayName } from "@/lib/validations/save";

export interface GmIngameBarProps {
  saveSlotId: string;
  currentMapId: string;
  currentLevel: number;
  embedded?: boolean;
  defaultCollapsed?: boolean;
  onTeleported: (targetMap: string) => void;
  onLevelAdjusted: (stats: {
    level: number;
    exp: number;
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
    baseAtk: number;
    baseDef: number;
  }) => void;
}

const TEST_LEVELS = [15, 20] as const;

/**
 * Floating Game Master quick-test toolbar rendered inside `/play/[saveId]`
 * exclusively for `GAME_MASTER` accounts.
 */
export function GmIngameBar({
  saveSlotId,
  currentMapId,
  currentLevel,
  embedded = false,
  defaultCollapsed,
  onTeleported,
  onLevelAdjusted,
}: GmIngameBarProps) {
  const isTouchDevice = useIsTouchDevice();
  const isShortLandscape = useIsShortLandscape();
  const [collapsedOverride, setCollapsedOverride] = React.useState<
    boolean | null
  >(null);
  const collapsed =
    collapsedOverride ?? (defaultCollapsed ?? (isTouchDevice || isShortLandscape));
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const handleTeleport = async (
    targetMap: (typeof VALID_MAP_IDS)[number],
  ) => {
    setBusyAction(`map:${targetMap}`);
    setStatusMessage(null);
    try {
      const res = await gmTeleportMapAction({ saveSlotId, targetMap });
      if (!res.ok) {
        setStatusMessage(res.error);
        return;
      }
      onTeleported(res.currentMap);
      setStatusMessage(`Teleported to ${formatMapDisplayName(res.currentMap)}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSetLevel = async (targetLevel: number) => {
    setBusyAction(`lv:${targetLevel}`);
    setStatusMessage(null);
    try {
      const res = await gmSetTestLevelAction({ saveSlotId, targetLevel });
      if (!res.ok) {
        setStatusMessage(res.error);
        return;
      }
      onLevelAdjusted({
        level: res.level,
        exp: res.exp,
        hp: res.hp,
        maxHp: res.maxHp,
        mana: res.mana,
        maxMana: res.maxMana,
        baseAtk: res.baseAtk,
        baseDef: res.baseDef,
      });
      setStatusMessage(`Set test level to Lv.${res.level}`);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <aside
      aria-label="Game Master Test Toolbar"
      className={cn(
        "max-w-[calc(100vw-2rem)] rounded-xl border border-phantomite/50 shadow-2xl shadow-black/70 backdrop-blur-md",
        embedded
          ? "w-fit bg-card/90 p-2.5 sm:max-w-md"
          : "fixed right-4 bottom-4 z-40 bg-card/95 p-3",
        !collapsed && "max-h-[65dvh] overflow-y-auto overscroll-contain",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="phantomite" className="gap-1 px-2 py-0.5 text-[11px]">
            <ShieldIcon aria-hidden="true" className="size-3" />
            <span>GM In-Game</span>
          </Badge>
          <span className="font-mono text-xs text-muted-foreground">
            Lv.{currentLevel}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button asChild variant="outline" size="xs">
            <Link href="/gm">
              <span>Open /gm</span>
              <ExternalLinkIcon aria-hidden="true" className="size-3" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={
              collapsed ? "Expand GM Test toolbar" : "Collapse GM Test toolbar"
            }
            onClick={() => setCollapsedOverride(!collapsed)}
          >
            {collapsed ? (
              <ChevronUpIcon aria-hidden="true" />
            ) : (
              <ChevronDownIcon aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {!collapsed && (
        <div className="mt-2.5 space-y-2.5 border-t border-border/80 pt-2.5">
          {/* Quick teleport across 5 maps */}
          <div className="space-y-1">
            <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <CompassIcon aria-hidden="true" className="size-3 text-aquamus" />
              <span>Teleport Across 5 Regions</span>
            </p>
            <div className="flex flex-wrap gap-1">
              {VALID_MAP_IDS.map((mapId) => {
                const isCurrent = currentMapId === mapId;
                return (
                  <Button
                    key={mapId}
                    type="button"
                    size="xs"
                    variant={isCurrent ? "default" : "outline"}
                    disabled={busyAction !== null}
                    onClick={() => void handleTeleport(mapId)}
                  >
                    {formatMapDisplayName(mapId)}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Quick Lv.15 / Lv.20 test */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                <ZapIcon aria-hidden="true" className="size-3 text-primary" />
                <span>Test level:</span>
              </span>
              {TEST_LEVELS.map((lv) => (
                <Button
                  key={lv}
                  type="button"
                  size="xs"
                  variant="secondary"
                  disabled={busyAction !== null}
                  onClick={() => void handleSetLevel(lv)}
                >
                  Lv.{lv}
                </Button>
              ))}
            </div>

            {statusMessage && (
              <span
                role="status"
                className="font-mono text-[11px] text-bloomus"
              >
                {statusMessage}
              </span>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
