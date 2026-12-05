import * as React from "react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";
import {
  TINY_SWORDS_PANELS,
  type GamePanelVariant,
} from "./assets";

export type GamePanelScale = "sm" | "md" | "lg";

const SCALE_FACTOR: Readonly<Record<GamePanelScale, number>> = {
  sm: 0.35,
  md: 0.5,
  lg: 0.7,
};

const VARIANT_TEXT_CLASS: Readonly<Record<GamePanelVariant, string>> = {
  banner: "text-[#2d1b0e]",
  "regular-paper": "text-[#2d1b0e]",
  "special-paper": "text-[#f6ecd7]",
  "wood-table": "text-[#f6ecd7]",
};

export interface GamePanelProps extends React.ComponentProps<"div"> {
  /** 9-slice frame style from Tiny Swords UI Pack. */
  variant?: GamePanelVariant;
  /** Visual scale multiplier for the 9-slice border thickness. */
  scale?: GamePanelScale;
  asChild?: boolean;
}

/**
 * 9-slice pixel-art container supporting Banner scroll, RegularPaper,
 * SpecialPaper (dark gold-trimmed), and WoodTable surfaces.
 */
export function GamePanel({
  variant = "regular-paper",
  scale = "md",
  asChild = false,
  className,
  style,
  children,
  ...props
}: GamePanelProps) {
  const Comp = asChild ? Slot.Root : "div";
  const spec = TINY_SWORDS_PANELS[variant];
  const factor = SCALE_FACTOR[scale];

  const borderTop = Math.round(spec.slice.top * factor);
  const borderRight = Math.round(spec.slice.right * factor);
  const borderBottom = Math.round(spec.slice.bottom * factor);
  const borderLeft = Math.round(spec.slice.left * factor);

  return (
    <Comp
      data-slot="game-panel"
      data-variant={variant}
      data-scale={scale}
      className={cn(
        "ts-nine-slice relative box-border",
        VARIANT_TEXT_CLASS[variant],
        className,
      )}
      style={{
        borderImageSource: `url(${spec.src})`,
        borderImageSlice: `${spec.slice.top} ${spec.slice.right} ${spec.slice.bottom} ${spec.slice.left} fill`,
        borderImageWidth: `${borderTop}px ${borderRight}px ${borderBottom}px ${borderLeft}px`,
        borderWidth: `${borderTop}px ${borderRight}px ${borderBottom}px ${borderLeft}px`,
        ...style,
      }}
      {...props}
    >
      {children}
    </Comp>
  );
}
