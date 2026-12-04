"use client";

import * as React from "react";
import { Trash2Icon } from "lucide-react";
import { DynamicCharacterPreview } from "@/components/title/dynamic-character-preview";
import { ParchmentScroll } from "@/components/title/parchment-scroll";
import type { PathwayType } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import { formatSaveRomanLabel } from "@/lib/validations/save";

export interface SaveScrollSlotData {
  id: string;
  slotNumber: number;
  characterName: string;
  pathway: PathwayType;
  level: number;
  coin: number;
  currentMap: string;
  hasCompletedIntro: boolean;
  isWorldPurified: boolean;
  title: string | null;
  playTimeSeconds: number;
  updatedAt: string;
  equippedArmorSlug: string | null;
  equippedWeaponSlug: string | null;
}

export interface SaveScrollButtonProps {
  slotNumber: number;
  slot?: SaveScrollSlotData;
  onSelect: (slotNumber: number) => void;
  onRequestDelete?: (slot: SaveScrollSlotData) => void;
}

/**
 * Full-scroll clickable Save Slot button (`SAVE I` – `SAVE V`) with a dynamic
 * pixel-art character portrait reflecting live equipped armor/weapon state or
 * an empty hollow silhouette when unused.
 */
export function SaveScrollButton({
  slotNumber,
  slot,
  onSelect,
  onRequestDelete,
}: SaveScrollButtonProps) {
  const romanLabel = formatSaveRomanLabel(slotNumber);
  const upperRomanLabel = romanLabel.toUpperCase();
  const isEmpty = !slot;
  const displayName = slot?.characterName.trim() || "Unnamed";

  return (
    <div className="group relative flex flex-col items-center">
      <button
        type="button"
        onClick={() => onSelect(slotNumber)}
        aria-label={
          isEmpty
            ? `Select ${romanLabel} (Empty)`
            : `Select ${romanLabel}: ${displayName}, Level ${slot.level}`
        }
        className={cn(
          "w-full cursor-pointer text-left transition-all duration-200",
          "hover:-translate-y-1.5 hover:drop-shadow-[0_0_18px_rgba(229,169,60,0.65)]",
          "focus-visible:-translate-y-1.5 focus-visible:drop-shadow-[0_0_20px_rgba(255,255,255,0.85)] focus-visible:outline-none",
        )}
      >
        <ParchmentScroll
          className="w-full"
          bodyClassName="px-3 py-3 sm:px-3.5 sm:py-3.5"
        >
          <div className="flex flex-col items-center gap-2">
            <span className="font-pixel-fantasy text-center text-sm font-bold tracking-[0.12em] text-[#22160c] uppercase sm:text-base">
              {upperRomanLabel}
            </span>

            <DynamicCharacterPreview
              isEmpty={isEmpty}
              characterName={slot?.characterName}
              pathway={slot?.pathway ?? "NONE"}
              equippedArmorSlug={slot?.equippedArmorSlug ?? null}
              equippedWeaponSlug={slot?.equippedWeaponSlug ?? null}
              className="w-full max-w-[108px]"
            />

            <div className="w-full text-center">
              {isEmpty ? (
                <p className="font-pixel-fantasy text-xs font-semibold tracking-wider text-[#6e522d] uppercase">
                  Empty
                </p>
              ) : (
                <>
                  <p className="truncate text-xs font-bold text-[#22160c]">
                    {displayName}
                  </p>
                  <p className="font-pixel-fantasy text-[11px] font-semibold text-[#5b3d1d]">
                    Lv.{slot.level}
                    {!slot.hasCompletedIntro ? " · Intro" : ""}
                  </p>
                </>
              )}
            </div>
          </div>
        </ParchmentScroll>
      </button>

      {slot && onRequestDelete && (
        <button
          type="button"
          onClick={() => onRequestDelete(slot)}
          aria-label={`Delete ${romanLabel}`}
          title={`Delete ${romanLabel}`}
          className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded border border-[#e5d5b5]/25 bg-black/65 px-2 py-0.5 text-[11px] text-[#e5d5b5]/80 transition-colors hover:border-destructive/70 hover:bg-destructive/20 hover:text-destructive focus-visible:ring-2 focus-visible:ring-destructive/70 focus-visible:outline-none"
        >
          <Trash2Icon aria-hidden="true" className="size-3" />
          <span>Delete</span>
        </button>
      )}
    </div>
  );
}
