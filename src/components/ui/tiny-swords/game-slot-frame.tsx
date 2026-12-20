import * as React from "react";
import { cn } from "@/lib/utils";
import {
  TINY_SWORDS_CURSORS,
  TINY_SWORDS_SLOTS,
  type GameSlotVariant,
} from "./assets";

export type GameSlotSize = "sm" | "md" | "lg";

const SLOT_DIMENSIONS: Readonly<Record<GameSlotSize, string>> = {
  sm: "size-12",
  md: "size-16",
  lg: "size-20",
};

const SLOT_BORDER_SCALE: Readonly<Record<GameSlotSize, number>> = {
  sm: 0.14,
  md: 0.18,
  lg: 0.22,
};

export interface GameSlotFrameProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "onClick"> {
  variant?: GameSlotVariant;
  size?: GameSlotSize;
  selected?: boolean;
  disabled?: boolean;
  /** Optional corner badge (e.g. item stack count `x3`). */
  badge?: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  "aria-label"?: string;
}

/**
 * 9-slice inventory / skill / equipment slot frame built on
 * `Banner_Slots` or `WoodTable_Slots`, with optional selection reticle.
 */
export function GameSlotFrame({
  variant = "wood-table",
  size = "md",
  selected = false,
  disabled = false,
  badge,
  onClick,
  className,
  style,
  children,
  ...props
}: GameSlotFrameProps) {
  const spec = TINY_SWORDS_SLOTS[variant];
  const scale = SLOT_BORDER_SCALE[size];
  const bwTop = Math.round(spec.slice.top * scale);
  const bwRight = Math.round(spec.slice.right * scale);
  const bwBottom = Math.round(spec.slice.bottom * scale);
  const bwLeft = Math.round(spec.slice.left * scale);

  const sharedClass = cn(
    "ts-nine-slice relative inline-flex shrink-0 items-center justify-center p-1 select-none",
    SLOT_DIMENSIONS[size],
    variant === "banner" ? "text-[#2d1b0e]" : "text-[#f6ecd7]",
    selected && "ring-2 ring-amber-300 ring-offset-1 ring-offset-black/70",
    disabled && "ts-cursor-not-allowed opacity-55",
    className,
  );

  const sharedStyle: React.CSSProperties = {
    borderImageSource: `url(${spec.src})`,
    borderImageSlice: `${spec.slice.top} ${spec.slice.right} ${spec.slice.bottom} ${spec.slice.left} fill`,
    borderImageWidth: `${bwTop}px ${bwRight}px ${bwBottom}px ${bwLeft}px`,
    borderWidth: `${bwTop}px ${bwRight}px ${bwBottom}px ${bwLeft}px`,
    ...style,
  };

  const innerContent = (
    <>
      <span className="relative z-10 flex size-full items-center justify-center overflow-hidden">
        {children}
      </span>
      {selected ? (
        <span
          aria-hidden="true"
          className="ts-pixelated pointer-events-none absolute -inset-1 z-20 bg-contain bg-center bg-no-repeat"
          style={{
            backgroundImage: `url(${TINY_SWORDS_CURSORS.reticle})`,
          }}
        />
      ) : null}
      {badge !== undefined && badge !== null ? (
        <span
          data-slot="game-slot-badge"
          className="ts-text-shadow pointer-events-none absolute right-1 bottom-0.5 z-20 rounded bg-black/70 px-1 text-[10px] leading-tight font-bold text-[#fff8ea] tabular-nums [@media(max-height:500px)]:right-0.5 [@media(max-height:500px)]:bottom-0 [@media(max-height:500px)]:px-0.5 [@media(max-height:500px)]:text-[8px]"
        >
          {badge}
        </span>
      ) : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-pressed={selected}
        data-slot="game-slot-frame"
        data-variant={variant}
        data-size={size}
        data-selected={selected ? "true" : "false"}
        className={cn(
          sharedClass,
          !disabled && "ts-cursor-pointer hover:brightness-110 active:translate-y-px",
          "outline-none focus-visible:ring-2 focus-visible:ring-amber-300",
        )}
        style={sharedStyle}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div
      data-slot="game-slot-frame"
      data-variant={variant}
      data-size={size}
      data-selected={selected ? "true" : "false"}
      className={sharedClass}
      style={sharedStyle}
      {...props}
    >
      {innerContent}
    </div>
  );
}
