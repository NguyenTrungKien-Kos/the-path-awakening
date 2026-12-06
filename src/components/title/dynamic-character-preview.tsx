import * as React from "react";
import type { PathwayType } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

export interface DynamicCharacterPreviewProps {
  isEmpty?: boolean;
  characterName?: string;
  pathway?: PathwayType;
  equippedArmorSlug?: string | null;
  equippedWeaponSlug?: string | null;
  className?: string;
}

const PATHWAY_AURA_COLORS: Record<Exclude<PathwayType, "NONE">, string> = {
  FLAMUS: "#ff8552",
  AQUAMUS: "#4cc9f0",
  BLOOMUS: "#4ade80",
};

const ARMOR_PALETTES: Record<
  string,
  {
    main: string;
    highlight: string;
    trim: string;
    cloak: string;
    cloakHighlight: string;
    label: string;
  }
> = {
  "traveler-tunic": {
    main: "#334e68",
    highlight: "#486581",
    trim: "#d4a64a",
    cloak: "#5c4033",
    cloakHighlight: "#7d5a46",
    label: "Traveler's Tunic",
  },
  "leather-armor": {
    main: "#6b4423",
    highlight: "#8c5b32",
    trim: "#cbd5e1",
    cloak: "#3e2723",
    cloakHighlight: "#5d4037",
    label: "Nightwood Leather Armor",
  },
  "guardian-plate": {
    main: "#64748b",
    highlight: "#cbd5e1",
    trim: "#e5a93c",
    cloak: "#8c2f39",
    cloakHighlight: "#b23a48",
    label: "Guardian Plate",
  },
};

const WEAPON_PALETTES: Record<
  string,
  {
    blade: string;
    edge: string;
    hilt: string;
    label: string;
  }
> = {
  "rusty-sword": {
    blade: "#8b4528",
    edge: "#b87352",
    hilt: "#5c3d2e",
    label: "Rusty Sword",
  },
  "iron-longsword": {
    blade: "#94a3b8",
    edge: "#f1f5f9",
    hilt: "#785333",
    label: "Iron Longsword",
  },
  "knights-blade": {
    blade: "#cbd5e1",
    edge: "#ffffff",
    hilt: "#e5a93c",
    label: "Knight's Blade",
  },
  "pathway-blade": {
    blade: "#e2e8f0",
    edge: "#fef08a",
    hilt: "#e5a93c",
    label: "Pathway Blade",
  },
};

const EMPTY_SILHOUETTE_ROWS = [
  "........................",
  "........oooooooo........",
  ".......o........o.......",
  "......o..........o......",
  "......o..........o......",
  "......o..........o......",
  ".......o........o.......",
  "........oooooooo........",
  ".......oo......oo.......",
  "......o..........o......",
  ".....o............o.....",
  "....o..o........o..o....",
  "....o..o........o..o....",
  "....ooo.o......o.ooo....",
  "........o......o........",
  "........o..oo..o........",
  "........o..oo..o........",
  "........o..oo..o........",
  "........oooo.oooo.......",
  "........................",
] as const;

function buildCharacterAriaLabel(props: DynamicCharacterPreviewProps): string {
  if (props.isEmpty) {
    return "Empty save slot - no character";
  }

  const name = props.characterName?.trim() || "Adventurer";
  const armorInfo = props.equippedArmorSlug
    ? ARMOR_PALETTES[props.equippedArmorSlug]?.label ?? props.equippedArmorSlug
    : "Unarmored";
  const weaponInfo = props.equippedWeaponSlug
    ? WEAPON_PALETTES[props.equippedWeaponSlug]?.label ?? props.equippedWeaponSlug
    : "Unarmed";

  return `Character ${name}: ${armorInfo}, ${weaponInfo}`;
}

/**
 * Renders a layered 24x24 pixel-art character portrait inside a Save Scroll panel.
 * Automatically updates visual equipment (unarmored vs armor tiers, weapons, pathway aura)
 * or renders an empty hollow silhouette when the save slot has not been created.
 */
export function DynamicCharacterPreview({
  isEmpty = false,
  characterName,
  pathway = "NONE",
  equippedArmorSlug = null,
  equippedWeaponSlug = null,
  className,
}: DynamicCharacterPreviewProps) {
  const armor = equippedArmorSlug ? ARMOR_PALETTES[equippedArmorSlug] : undefined;
  const weapon = equippedWeaponSlug ? WEAPON_PALETTES[equippedWeaponSlug] : undefined;
  const auraColor =
    pathway !== "NONE" ? PATHWAY_AURA_COLORS[pathway] : undefined;

  const pathwayBladeGlow =
    equippedWeaponSlug === "pathway-blade" && auraColor
      ? auraColor
      : weapon?.edge;

  const ariaLabel = buildCharacterAriaLabel({
    isEmpty,
    characterName,
    pathway,
    equippedArmorSlug,
    equippedWeaponSlug,
  });

  if (isEmpty) {
    return (
      <div
        className={cn(
          "relative flex aspect-square w-full items-center justify-center border-2 border-[#4e361b] bg-[#c9ab6d]/70 shadow-[inset_0_2px_6px_rgba(34,22,12,0.28)]",
          className,
        )}
      >
        <svg
          viewBox="0 0 24 20"
          role="img"
          aria-label={ariaLabel}
          data-empty="true"
          data-armor="none"
          data-weapon="none"
          data-pathway="NONE"
          shapeRendering="crispEdges"
          className="pixel-art h-[82%] w-[82%]"
        >
          {EMPTY_SILHOUETTE_ROWS.map((row, y) =>
            row.split("").map((ch, x) =>
              ch === "o" ? (
                <rect
                  key={`${x}-${y}`}
                  x={x}
                  y={y}
                  width={1}
                  height={1}
                  fill="#6e5430"
                  opacity={0.78}
                />
              ) : null,
            ),
          )}
        </svg>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex aspect-square w-full items-center justify-center border-2 border-[#2a1b0e] bg-[#1a1522] shadow-[inset_0_0_12px_rgba(0,0,0,0.7)]",
        className,
      )}
    >
      <div
        role="img"
        aria-label={ariaLabel}
        data-empty="false"
        data-armor={equippedArmorSlug ?? "none"}
        data-weapon={equippedWeaponSlug ?? "none"}
        data-pathway={pathway}
        className="relative flex h-[90%] w-[90%] items-center justify-center"
      >
        {auraColor && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full opacity-35 blur-sm"
            style={{ backgroundColor: auraColor }}
          />
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/sprites/player/preview.png"
          alt=""
          aria-hidden="true"
          width={80}
          height={80}
          className="ts-pixelated relative z-10 h-[86%] w-[86%] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
        />

        {armor ? (
          <span
            data-testid="character-armor-layer"
            aria-hidden="true"
            className="absolute bottom-0.5 left-0.5 z-20 size-2.5 rounded-xs border border-black/70"
            style={{ backgroundColor: armor.highlight }}
          />
        ) : (
          <span
            data-testid="character-unarmored-layer"
            aria-hidden="true"
            className="absolute bottom-0.5 left-0.5 z-20 size-2 rounded-xs border border-black/50 bg-[#a89882]"
          />
        )}

        {weapon && (
          <span
            data-testid="character-weapon-layer"
            aria-hidden="true"
            className="absolute right-0.5 bottom-0.5 z-20 size-2.5 rounded-xs border border-black/70"
            style={{ backgroundColor: pathwayBladeGlow }}
          />
        )}
      </div>
    </div>
  );
}
