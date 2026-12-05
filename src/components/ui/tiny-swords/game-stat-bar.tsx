import * as React from "react";
import { cn } from "@/lib/utils";
import {
  getBarFillSprite,
  TINY_SWORDS_BAR_BASES,
  type GameBarColor,
  type GameBarSize,
} from "./assets";

export type GameStatTone = "hp" | "mana" | "boss" | "exp" | "stamina";

const TONE_TO_COLOR: Readonly<Record<GameStatTone, GameBarColor>> = {
  hp: "red",
  mana: "blue",
  boss: "purple",
  exp: "purple",
  stamina: "green",
};

export interface GameStatBarProps extends React.ComponentProps<"div"> {
  value: number;
  max: number;
  tone?: GameStatTone;
  color?: GameBarColor;
  size?: GameBarSize;
  label?: string;
  ariaLabel?: string;
  showValue?: boolean;
  formatValue?: (clampedValue: number, max: number) => string;
}

function clampValue(value: number, max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 0;
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, value));
}

function computePercent(clamped: number, max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((clamped / max) * 100)));
}

/**
 * 3-slice HP / Mana / Boss / EXP bar built on `BigBar_Base` or `SmallBar_Base`
 * with matching tiled `*_Fill` textures.
 */
export function GameStatBar({
  value,
  max,
  tone = "hp",
  color,
  size = "big",
  label,
  ariaLabel,
  showValue = size === "big",
  formatValue,
  className,
  style,
  ...props
}: GameStatBarProps) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const clamped = clampValue(value, safeMax);
  const percent = computePercent(clamped, safeMax);
  const resolvedColor: GameBarColor = color ?? TONE_TO_COLOR[tone];
  const baseSpec = TINY_SWORDS_BAR_BASES[size];
  const fillSrc = getBarFillSprite(size, resolvedColor);

  const scale = size === "big" ? 2 / 3 : 1;
  const borderLeft = Math.round(baseSpec.slice.left * scale);
  const borderRight = Math.round(baseSpec.slice.right * scale);

  const formatted =
    formatValue !== undefined
      ? formatValue(clamped, safeMax)
      : `${Math.round(clamped)}/${Math.round(safeMax)}`;

  return (
    <div
      data-slot="game-stat-bar"
      data-size={size}
      data-tone={tone}
      data-color={resolvedColor}
      data-percent={percent}
      className={cn("flex w-full flex-col gap-1", className)}
      {...props}
    >
      {(label || showValue) && (
        <div className="flex items-center justify-between gap-2 text-xs font-semibold tracking-wide text-[#f6ecd7]">
          {label ? <span>{label}</span> : <span />}
          {showValue ? (
            <span className="tabular-nums text-[#f6ecd7]/90">{formatted}</span>
          ) : null}
        </div>
      )}

      <div
        role="progressbar"
        aria-label={ariaLabel ?? label ?? `${tone.toUpperCase()} bar`}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        className={cn(
          "ts-three-slice relative w-full overflow-hidden",
          size === "big" ? "h-[34px]" : "h-[19px]",
        )}
        style={{
          borderImageSource: `url(${baseSpec.src})`,
          borderImageSlice: `0 ${baseSpec.slice.right} 0 ${baseSpec.slice.left} fill`,
          borderImageWidth: `0px ${borderRight}px 0px ${borderLeft}px`,
          borderWidth: "0px",
          ...style,
        }}
      >
        <div
          className={cn(
            "pointer-events-none absolute overflow-hidden",
            size === "big"
              ? "inset-x-[7px] top-[21.57%] h-[47.06%]"
              : "inset-x-[10px] top-[42.1%] h-[15.79%]",
          )}
        >
          <div
            data-slot="game-stat-bar-fill"
            className="ts-pixelated h-full transition-[width] duration-200 ease-out"
            style={{
              width: `${percent}%`,
              backgroundImage: `url(${fillSrc})`,
              backgroundRepeat: "repeat-x",
              backgroundSize: "auto 100%",
            }}
          />
        </div>
      </div>
    </div>
  );
}
