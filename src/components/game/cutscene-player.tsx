"use client";

import * as React from "react";
import type { CutsceneSlide } from "@/lib/game/cutscene-slides";
import { CutsceneArtwork } from "@/components/game/cutscene-artwork";

export interface CutscenePlayerProps {
  slides: readonly CutsceneSlide[];
  typingIntervalMs?: number;
  onComplete: () => void;
  onSkip: () => void;
}

/**
 * Pixel-fantasy cutscene stage matching the classic parchment-and-arrow layout:
 * - Full-bleed background artwork that updates with each dialogue segment
 * - Top-right metallic silver pixel-fantasy arrow SKIP button
 * - Bottom rectangular aged yellow parchment text box with typewriter narration
 * - Clickable `CONTINUE >>` button and Spacebar support to advance segments
 */
export function CutscenePlayer({
  slides,
  typingIntervalMs = 22,
  onComplete,
  onSkip,
}: CutscenePlayerProps) {
  const [slideIndex, setSlideIndex] = React.useState(0);
  const [visibleChars, setVisibleChars] = React.useState(0);

  const totalSlides = slides.length;
  const currentSlide = slides[slideIndex]!;
  const isLastSlide = slideIndex >= totalSlides - 1;
  const fullNarration = currentSlide.narration;
  const effectiveVisibleChars =
    typingIntervalMs <= 0
      ? fullNarration.length
      : Math.min(visibleChars, fullNarration.length);
  const isTyping = effectiveVisibleChars < fullNarration.length;
  const displayedNarration = fullNarration.slice(0, effectiveVisibleChars);

  React.useEffect(() => {
    if (typingIntervalMs <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= fullNarration.length) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, typingIntervalMs);

    return () => window.clearInterval(timer);
  }, [fullNarration.length, slideIndex, typingIntervalMs]);

  const handleRevealFullText = React.useCallback(() => {
    setVisibleChars(fullNarration.length);
  }, [fullNarration.length]);

  const handleContinue = React.useCallback(() => {
    if (isTyping) {
      handleRevealFullText();
      return;
    }
    if (isLastSlide) {
      onComplete();
      return;
    }
    setVisibleChars(0);
    setSlideIndex((prev) => Math.min(prev + 1, totalSlides - 1));
  }, [handleRevealFullText, isLastSlide, isTyping, onComplete, totalSlides]);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.code !== "Space" && event.key !== " ") {
        return;
      }

      const activeTag = document.activeElement?.tagName;
      if (
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT" ||
        (document.activeElement as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }

      // Avoid double-firing if focus is on the SKIP button
      if (
        document.activeElement?.getAttribute("data-cutscene-skip") === "true"
      ) {
        return;
      }

      event.preventDefault();
      handleContinue();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleContinue]);

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#070810] select-none"
      aria-label={`Cutscene segment ${slideIndex + 1} of ${totalSlides}`}
    >
      {/* Fullscreen scene background changing per slide */}
      <div className="absolute inset-0">
        <CutsceneArtwork slide={currentSlide} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/75"
        />
      </div>

      {/* Top-right pixel-fantasy silver arrow SKIP button */}
      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-7">
        <button
          type="button"
          data-cutscene-skip="true"
          onClick={onSkip}
          aria-label="Skip cutscene"
          className="group relative inline-flex cursor-pointer items-center justify-center transition-transform duration-150 hover:scale-105 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2e8f0]"
        >
          <svg
            viewBox="0 0 132 48"
            className="pixel-art h-11 w-32 drop-shadow-[0_4px_0_rgba(10,12,20,0.85)] sm:h-12 sm:w-36"
            aria-hidden="true"
            shapeRendering="crispEdges"
          >
            {/* Dark pixel outline */}
            <polygon
              points="4,8 92,8 92,2 130,24 92,46 92,40 4,40 16,24"
              fill="#111622"
            />
            {/* Silver outer rim */}
            <polygon
              points="9,11 95,11 95,6 125,24 95,42 95,37 9,37 20,24"
              fill="#64748b"
            />
            {/* Metallic silver body */}
            <polygon
              points="12,13 96,13 96,9 121,24 96,39 96,35 12,35 22,24"
              fill="#cbd5e1"
            />
            {/* Top specular pixel bevel */}
            <polygon
              points="14,14 96,14 96,11 115,22 96,22 20,22"
              fill="#f1f5f9"
            />
            {/* Lower steel shadow bevel */}
            <polygon
              points="20,27 96,27 115,26 96,37 96,34 14,34"
              fill="#94a3b8"
            />
          </svg>
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center pr-3 pl-2 text-xs font-bold tracking-[0.2em] text-[#111622] uppercase drop-shadow-[0_1px_0_rgba(255,255,255,0.65)] sm:text-sm">
            SKIP
          </span>
        </button>
      </div>

      {/* Bottom rectangular aged yellow parchment text box */}
      <div className="absolute inset-x-0 bottom-4 z-20 mx-auto w-[94%] max-w-5xl sm:bottom-7">
        <div
          onClick={isTyping ? handleRevealFullText : undefined}
          className="pixel-parchment-box relative px-5 py-4 text-[#23160c] sm:px-8 sm:py-5"
        >
          {/* Pixel fantasy corner rivets / notched ink accents */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-2 size-2 border border-[#1b1109] bg-[#9b7137]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-2 size-2 border border-[#1b1109] bg-[#9b7137]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-2 size-2 border border-[#1b1109] bg-[#9b7137]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 bottom-2 size-2 border border-[#1b1109] bg-[#9b7137]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 border border-[#6e4a1e]/45"
          />

          <div className="relative z-10 flex min-h-32 flex-col justify-between gap-3 sm:min-h-36">
            {/* Chapter / Segment Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#6e4a1e]/35 pb-1.5">
              <h2 className="text-sm font-bold tracking-[0.08em] text-[#2b1a0c] uppercase sm:text-base">
                {currentSlide.title}
              </h2>
              <span className="text-xs font-semibold tracking-wider text-[#5a3b1a]">
                {slideIndex + 1} / {totalSlides}
              </span>
            </div>

            {/* Typewriter Dialogue Content */}
            <div
              aria-live="polite"
              className="flex-1 text-base leading-relaxed font-medium text-[#221409] sm:text-lg"
            >
              <p>
                {displayedNarration}
                {isTyping && (
                  <span
                    aria-hidden="true"
                    className="ml-1 inline-block h-4 w-2 animate-pulse bg-[#4a2e14] align-middle"
                  />
                )}
              </p>
            </div>

            {/* Bottom row: subtle caption / hint + CONTINUE >> button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs italic text-[#5c3d1c] sm:text-sm">
                {isTyping
                  ? "Click text or press Space to reveal..."
                  : `${currentSlide.caption} — Press Space or click Continue`}
              </p>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleContinue();
                }}
                disabled={isTyping}
                className="inline-flex cursor-pointer items-center gap-1.5 border-2 border-[#1b1109] bg-[#d9b264] px-3.5 py-1 text-sm font-bold tracking-[0.12em] text-[#1b1109] uppercase shadow-[2px_2px_0_#1b1109] transition-all hover:bg-[#ebd08e] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b1109] disabled:cursor-not-allowed disabled:opacity-45 sm:text-base"
              >
                <span>CONTINUE</span>
                <span aria-hidden="true" className="font-bold tracking-tighter">
                  &gt;&gt;
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
