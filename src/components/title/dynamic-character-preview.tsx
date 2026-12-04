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
    label: "Áo Choàng Lữ Khách",
  },
  "leather-armor": {
    main: "#6b4423",
    highlight: "#8c5b32",
    trim: "#cbd5e1",
    cloak: "#3e2723",
    cloakHighlight: "#5d4037",
    label: "Giáp Da Rừng Đêm",
  },
  "guardian-plate": {
    main: "#64748b",
    highlight: "#cbd5e1",
    trim: "#e5a93c",
    cloak: "#8c2f39",
    cloakHighlight: "#b23a48",
    label: "Chiến Giáp Hộ Vệ",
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
    label: "Kiếm Rỉ Sét",
  },
  "iron-longsword": {
    blade: "#94a3b8",
    edge: "#f1f5f9",
    hilt: "#785333",
    label: "Trường Kiếm Sắt",
  },
  "knights-blade": {
    blade: "#cbd5e1",
    edge: "#ffffff",
    hilt: "#e5a93c",
    label: "Kiếm Hiệp Sĩ",
  },
  "pathway-blade": {
    blade: "#e2e8f0",
    edge: "#fef08a",
    hilt: "#e5a93c",
    label: "Thánh Kiếm Pathway",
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
    return "Ô lưu trống - nhân vật rỗng";
  }

  const name = props.characterName?.trim() || "Lữ khách";
  const armorInfo = props.equippedArmorSlug
    ? ARMOR_PALETTES[props.equippedArmorSlug]?.label ?? props.equippedArmorSlug
    : "Không mặc giáp";
  const weaponInfo = props.equippedWeaponSlug
    ? WEAPON_PALETTES[props.equippedWeaponSlug]?.label ?? props.equippedWeaponSlug
    : "Tay không";

  return `Nhân vật ${name}: ${armorInfo}, ${weaponInfo}`;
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
      <svg
        viewBox="0 0 24 24"
        role="img"
        aria-label={ariaLabel}
        data-empty="false"
        data-armor={equippedArmorSlug ?? "none"}
        data-weapon={equippedWeaponSlug ?? "none"}
        data-pathway={pathway}
        shapeRendering="crispEdges"
        className="pixel-art h-[90%] w-[90%]"
      >
        {/* Subtle Pathway aura sparks when awakened */}
        {auraColor && (
          <g opacity={0.75}>
            <rect x={3} y={4} width={1} height={1} fill={auraColor} />
            <rect x={20} y={5} width={1} height={1} fill={auraColor} />
            <rect x={2} y={13} width={1} height={1} fill={auraColor} />
            <rect x={21} y={12} width={1} height={1} fill={auraColor} />
            <rect x={5} y={19} width={1} height={1} fill={auraColor} />
            <rect x={18} y={19} width={1} height={1} fill={auraColor} />
          </g>
        )}

        {/* Base character silhouette outline & head */}
        <g>
          {/* Head outline */}
          <rect x={8} y={1} width={8} height={1} fill="#0b0c14" />
          <rect x={7} y={2} width={10} height={1} fill="#0b0c14" />
          <rect x={6} y={3} width={12} height={4} fill="#0b0c14" />
          <rect x={7} y={7} width={10} height={1} fill="#0b0c14" />

          {/* Hair */}
          <rect x={8} y={2} width={8} height={1} fill="#6b472f" />
          <rect x={7} y={3} width={10} height={1} fill="#6b472f" />
          <rect x={7} y={4} width={2} height={3} fill="#4a3222" />
          <rect x={15} y={4} width={2} height={3} fill="#4a3222" />

          {/* Face & eyes */}
          <rect x={9} y={4} width={6} height={3} fill="#e6b89c" />
          <rect x={8} y={5} width={8} height={2} fill="#e6b89c" />
          <rect x={9} y={5} width={2} height={1} fill="#1f2438" />
          <rect x={13} y={5} width={2} height={1} fill="#1f2438" />
          <rect x={9} y={7} width={6} height={1} fill="#c89678" />
        </g>

        {/* Torso & Legs: Unarmored vs Equipped Armor */}
        {armor ? (
          <g data-testid="character-armor-layer">
            {/* Cloak / Mantle behind shoulders */}
            <rect x={7} y={8} width={10} height={1} fill="#0b0c14" />
            <rect x={6} y={9} width={12} height={5} fill="#0b0c14" />
            <rect x={5} y={10} width={14} height={4} fill="#0b0c14" />

            <rect x={8} y={9} width={8} height={1} fill={armor.cloakHighlight} />
            <rect x={6} y={10} width={2} height={4} fill={armor.cloak} />
            <rect x={16} y={10} width={2} height={4} fill={armor.cloak} />

            {/* Heavy pauldrons for guardian-plate / leather-armor */}
            {equippedArmorSlug === "guardian-plate" && (
              <>
                <rect x={4} y={9} width={3} height={3} fill={armor.highlight} />
                <rect x={17} y={9} width={3} height={3} fill={armor.highlight} />
                <rect x={5} y={10} width={1} height={1} fill={armor.trim} />
                <rect x={18} y={10} width={1} height={1} fill={armor.trim} />
              </>
            )}
            {equippedArmorSlug === "leather-armor" && (
              <>
                <rect x={5} y={9} width={2} height={2} fill={armor.highlight} />
                <rect x={17} y={9} width={2} height={2} fill={armor.highlight} />
                <rect x={6} y={10} width={1} height={1} fill={armor.trim} />
                <rect x={17} y={10} width={1} height={1} fill={armor.trim} />
              </>
            )}

            {/* Armored chest & belt */}
            <rect x={8} y={10} width={8} height={5} fill={armor.main} />
            <rect x={9} y={10} width={6} height={2} fill={armor.highlight} />
            <rect x={8} y={12} width={8} height={1} fill={armor.trim} />

            {/* Hands */}
            <rect x={5} y={14} width={2} height={2} fill="#e6b89c" />
            <rect x={17} y={14} width={2} height={2} fill="#e6b89c" />

            {/* Armored trousers & boots */}
            <rect x={8} y={15} width={8} height={2} fill="#0b0c14" />
            <rect x={9} y={15} width={2} height={3} fill={armor.main} />
            <rect x={13} y={15} width={2} height={3} fill={armor.main} />
            <rect x={8} y={17} width={4} height={3} fill="#0b0c14" />
            <rect x={12} y={17} width={4} height={3} fill="#0b0c14" />
            <rect x={9} y={18} width={2} height={1} fill="#3b281e" />
            <rect x={13} y={18} width={2} height={1} fill="#3b281e" />
          </g>
        ) : (
          <g data-testid="character-unarmored-layer">
            {/* Simple unarmored cloth shirt & bare arms */}
            <rect x={7} y={8} width={10} height={1} fill="#0b0c14" />
            <rect x={6} y={9} width={12} height={6} fill="#0b0c14" />

            {/* Bare shoulders/arms */}
            <rect x={6} y={10} width={2} height={5} fill="#e6b89c" />
            <rect x={16} y={10} width={2} height={5} fill="#e6b89c" />

            {/* Plain linen shirt */}
            <rect x={8} y={9} width={8} height={5} fill="#a89882" />
            <rect x={9} y={9} width={6} height={2} fill="#c4b59e" />
            <rect x={8} y={14} width={8} height={1} fill="#5c4938" />

            {/* Simple dark trousers & bare/sandal feet */}
            <rect x={8} y={15} width={8} height={2} fill="#0b0c14" />
            <rect x={9} y={15} width={2} height={3} fill="#3a3f52" />
            <rect x={13} y={15} width={2} height={3} fill="#3a3f52" />
            <rect x={8} y={17} width={4} height={3} fill="#0b0c14" />
            <rect x={12} y={17} width={4} height={3} fill="#0b0c14" />
            <rect x={9} y={18} width={2} height={1} fill="#5c3d2e" />
            <rect x={13} y={18} width={2} height={1} fill="#5c3d2e" />
          </g>
        )}

        {/* Equipped Weapon held on right hand */}
        {weapon && (
          <g data-testid="character-weapon-layer">
            {/* Diagonal sword held upward-right */}
            <rect x={18} y={13} width={2} height={2} fill={weapon.hilt} />
            <rect x={19} y={12} width={1} height={1} fill={weapon.hilt} />
            <rect x={20} y={11} width={1} height={1} fill={weapon.blade} />
            <rect x={20} y={10} width={2} height={1} fill={weapon.blade} />
            <rect x={21} y={9} width={2} height={1} fill={pathwayBladeGlow} />
            <rect x={22} y={8} width={1} height={1} fill={pathwayBladeGlow} />
          </g>
        )}
      </svg>
    </div>
  );
}
