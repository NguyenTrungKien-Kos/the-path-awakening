import * as React from "react";
import { cn } from "@/lib/utils";
import {
  getRibbonSprite,
  TINY_SWORDS_RIBBON_SPECS,
  type GameRibbonColor,
  type GameRibbonSize,
} from "./assets";

export interface GameRibbonTitleProps extends React.HTMLAttributes<HTMLElement> {
  color?: GameRibbonColor;
  size?: GameRibbonSize;
  as?: "h1" | "h2" | "h3" | "h4" | "div" | "span";
}

const SIZE_LAYOUT: Readonly<
  Record<GameRibbonSize, { readonly heightClass: string; readonly scale: number; readonly textClass: string }>
> = {
  big: {
    heightClass: "min-h-[52px]",
    scale: 0.505,
    textClass: "text-base sm:text-lg font-bold tracking-wider uppercase",
  },
  small: {
    heightClass: "min-h-[36px]",
    scale: 0.6,
    textClass: "text-xs sm:text-sm font-semibold tracking-wide",
  },
  tag: {
    heightClass: "min-h-[32px]",
    scale: 0.6,
    textClass: "text-xs font-semibold tracking-wide",
  },
};

const COLOR_TEXT_CLASS: Readonly<Record<GameRibbonColor, string>> = {
  blue: "text-[#fff8ea] ts-text-shadow",
  red: "text-[#fff8ea] ts-text-shadow",
  yellow: "text-[#2b1a09] ts-text-shadow-light",
  purple: "text-[#fff8ea] ts-text-shadow",
  black: "text-[#f6ecd7] ts-text-shadow",
};

/**
 * 3-slice decorative ribbon title / tag supporting 5 Tiny Swords colors
 * (`blue`, `red`, `yellow`, `purple`, `black`) in `big`, `small`, and `tag` styles.
 */
export function GameRibbonTitle({
  color = "blue",
  size = "big",
  as: Tag = "h2",
  className,
  style,
  children,
  ...props
}: GameRibbonTitleProps) {
  const spec = TINY_SWORDS_RIBBON_SPECS[size];
  const layout = SIZE_LAYOUT[size];
  const src = getRibbonSprite(size, color);

  const borderLeft = Math.round(spec.left * layout.scale);
  const borderRight = Math.round(spec.right * layout.scale);

  return (
    <Tag
      data-slot="game-ribbon-title"
      data-color={color}
      data-size={size}
      className={cn(
        "ts-three-slice inline-flex items-center justify-center text-center select-none",
        layout.heightClass,
        layout.textClass,
        COLOR_TEXT_CLASS[color],
        className,
      )}
      style={{
        borderImageSource: `url(${src})`,
        borderImageSlice: `0 ${spec.right} 0 ${spec.left} fill`,
        borderImageWidth: `0px ${borderRight}px 0px ${borderLeft}px`,
        borderWidth: "0px",
        paddingLeft: `${borderLeft + 8}px`,
        paddingRight: `${borderRight + 8}px`,
        ...style,
      }}
      {...props}
    >
      {children}
    </Tag>
  );
}
