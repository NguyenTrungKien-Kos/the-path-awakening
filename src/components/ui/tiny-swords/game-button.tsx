"use client";

import * as React from "react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";
import {
  getSmallButtonSprite,
  getTinyButtonSprite,
  TINY_SWORDS_BIG_BUTTONS,
  type GameButtonShape,
  type GameButtonSize,
  type GameButtonVariant,
} from "./assets";

export interface GameButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  variant?: GameButtonVariant;
  size?: GameButtonSize;
  /** Applicable for `small` and `tiny` buttons; `big` buttons are always rectangular 9-slice. */
  shape?: GameButtonShape;
  /** Controlled pressed override; if omitted, tracks pointer & Space/Enter keyboard presses. */
  pressed?: boolean;
  /** Optional icon placed before children (or centered for `small`/`tiny` icon buttons). */
  icon?: React.ReactNode;
  asChild?: boolean;
  children?: React.ReactNode;
}

const SMALL_DIMENSIONS: Readonly<Record<GameButtonShape, string>> = {
  square: "h-12 w-[50px]",
  round: "h-12 w-[52px]",
};

const TINY_DIMENSIONS = "h-8 w-8";

/**
 * Pixel-art tactile button built on Tiny Swords sprites with automatic
 * `_Regular` <-> `_Pressed` state transitions and cursor styling.
 */
export function GameButton({
  variant = "blue",
  size = "big",
  shape = "square",
  pressed,
  disabled = false,
  type = "button",
  icon,
  asChild = false,
  className,
  style,
  children,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: GameButtonProps) {
  const [internalPressed, setInternalPressed] = React.useState(false);
  const isPressed = !disabled && (pressed ?? internalPressed);
  const effectiveShape: GameButtonShape = size === "big" ? "square" : shape;

  const handlePointerDown: React.PointerEventHandler<HTMLButtonElement> = (event) => {
    if (!disabled && pressed === undefined && event.button === 0) {
      setInternalPressed(true);
    }
    onPointerDown?.(event);
  };

  const handlePointerRelease: React.PointerEventHandler<HTMLButtonElement> = (event) => {
    if (pressed === undefined) {
      setInternalPressed(false);
    }
    onPointerUp?.(event);
  };

  const handlePointerLeave: React.PointerEventHandler<HTMLButtonElement> = (event) => {
    if (pressed === undefined) {
      setInternalPressed(false);
    }
    onPointerLeave?.(event);
  };

  const handlePointerCancel: React.PointerEventHandler<HTMLButtonElement> = (event) => {
    if (pressed === undefined) {
      setInternalPressed(false);
    }
    onPointerCancel?.(event);
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
    if (!disabled && pressed === undefined && (event.key === " " || event.key === "Enter")) {
      setInternalPressed(true);
    }
    onKeyDown?.(event);
  };

  const handleKeyUp: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
    if (pressed === undefined && (event.key === " " || event.key === "Enter")) {
      setInternalPressed(false);
    }
    onKeyUp?.(event);
  };

  const handleBlur: React.FocusEventHandler<HTMLButtonElement> = (event) => {
    if (pressed === undefined) {
      setInternalPressed(false);
    }
    onBlur?.(event);
  };

  const cursorClass = disabled ? "ts-cursor-not-allowed opacity-55" : "ts-cursor-pointer";

  if (size === "big") {
    const spec = TINY_SWORDS_BIG_BUTTONS[variant][isPressed ? "pressed" : "regular"];
    const bwTop = Math.round(spec.slice.top * 0.45);
    const bwRight = Math.round(spec.slice.right * 0.45);
    const bwBottom = Math.round(spec.slice.bottom * 0.45);
    const bwLeft = Math.round(spec.slice.left * 0.45);

    const sharedProps = {
      "data-slot": "game-button",
      "data-variant": variant,
      "data-size": size,
      "data-shape": effectiveShape,
      "data-state": isPressed ? "pressed" : "regular",
      onPointerDown: handlePointerDown,
      onPointerUp: handlePointerRelease,
      onPointerLeave: handlePointerLeave,
      onPointerCancel: handlePointerCancel,
      onKeyDown: handleKeyDown,
      onKeyUp: handleKeyUp,
      onBlur: handleBlur,
      className: cn(
        "ts-nine-slice ts-text-shadow relative inline-flex min-h-12 items-center justify-center gap-2 bg-transparent px-3 font-semibold tracking-wide text-[#fff8ea] select-none outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 disabled:pointer-events-none",
        isPressed ? "translate-y-[2px]" : "hover:brightness-105",
        cursorClass,
        className,
      ),
      style: {
        borderImageSource: `url(${spec.src})`,
        borderImageSlice: `${spec.slice.top} ${spec.slice.right} ${spec.slice.bottom} ${spec.slice.left} fill`,
        borderImageWidth: `${bwTop}px ${bwRight}px ${bwBottom}px ${bwLeft}px`,
        borderWidth: `${bwTop}px ${bwRight}px ${bwBottom}px ${bwLeft}px`,
        ...style,
      },
    };

    if (asChild) {
      return (
        <Slot.Root {...sharedProps} {...props}>
          {children}
        </Slot.Root>
      );
    }

    return (
      <button type={type} disabled={disabled} {...sharedProps} {...props}>
        {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
        {children}
      </button>
    );
  }

  const bgSrc =
    size === "small"
      ? getSmallButtonSprite(variant, effectiveShape, isPressed)
      : getTinyButtonSprite(variant, effectiveShape);

  const smallSharedProps = {
    "data-slot": "game-button",
    "data-variant": variant,
    "data-size": size,
    "data-shape": effectiveShape,
    "data-state": isPressed ? "pressed" : "regular",
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerRelease,
    onPointerLeave: handlePointerLeave,
    onPointerCancel: handlePointerCancel,
    onKeyDown: handleKeyDown,
    onKeyUp: handleKeyUp,
    onBlur: handleBlur,
    className: cn(
      "ts-pixelated ts-text-shadow relative inline-flex shrink-0 items-center justify-center bg-transparent bg-contain bg-center bg-no-repeat font-semibold text-[#fff8ea] select-none outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 disabled:pointer-events-none",
      size === "small" ? SMALL_DIMENSIONS[effectiveShape] : TINY_DIMENSIONS,
      size === "tiny" && isPressed && "translate-y-[1px] brightness-90",
      size === "small" && !isPressed && "hover:brightness-105",
      cursorClass,
      className,
    ),
    style: {
      backgroundImage: `url(${bgSrc})`,
      ...style,
    },
  };

  if (asChild) {
    return (
      <Slot.Root {...smallSharedProps} {...props}>
        {children}
      </Slot.Root>
    );
  }

  return (
    <button type={type} disabled={disabled} {...smallSharedProps} {...props}>
      <span
        className={cn(
          "inline-flex items-center justify-center gap-1",
          size === "small" && isPressed && "translate-y-[2px]",
          size === "small" && !isPressed && "-translate-y-[1px]",
        )}
      >
        {icon}
        {children}
      </span>
    </button>
  );
}
