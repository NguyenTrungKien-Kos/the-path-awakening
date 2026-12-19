"use client";

import * as React from "react";
import { SparklesIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { completeIntroCutsceneAction } from "@/app/actions/save-actions";
import { CutsceneArtwork } from "@/components/game/cutscene-artwork";
import { CutscenePlayer } from "@/components/game/cutscene-player";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
} from "@/components/ui/tiny-swords";
import {
  type CutsceneSlide,
  INTRO_CUTSCENE_SLIDES,
} from "@/lib/game/cutscene-slides";
import {
  completeIntroCutsceneSchema,
  formatFirstSaveValidationError,
  formatSaveRomanLabel,
} from "@/lib/validations/save";

export interface IntroCutsceneProps {
  saveSlotId: string;
  slotNumber: number;
  slides?: readonly CutsceneSlide[];
  typingIntervalMs?: number;
}

/**
 * Intro Cutscene presenting the 12 Gods lore in pixel-fantasy parchment style
 * with per-slide backgrounds, typewriter narration, Space/Continue advancement,
 * top-right silver arrow Skip button, and permanent character naming upon finish/skip.
 */
export function IntroCutscene({
  saveSlotId,
  slotNumber,
  slides,
  typingIntervalMs = 22,
}: IntroCutsceneProps) {
  const router = useRouter();
  const [phase, setPhase] = React.useState<"cutscene" | "naming">("cutscene");
  const [characterName, setCharacterName] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const effectiveSlides =
    slides && slides.length > 0 ? slides : INTRO_CUTSCENE_SLIDES;
  const finalSlide = effectiveSlides[effectiveSlides.length - 1]!;

  async function handleConfirmName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = completeIntroCutsceneSchema.safeParse({
      saveSlotId,
      characterName,
    });

    if (!parsed.success) {
      setErrorMessage(formatFirstSaveValidationError(parsed.error));
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await completeIntroCutsceneAction(parsed.data);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      router.push(`/play/${saveSlotId}`);
      router.refresh();
    } catch {
      setErrorMessage(
        "Unable to save your character name right now. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (phase === "cutscene") {
    return (
      <CutscenePlayer
        slides={effectiveSlides}
        typingIntervalMs={typingIntervalMs}
        onComplete={() => setPhase("naming")}
        onSkip={() => setPhase("naming")}
      />
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070810]">
      <div className="absolute inset-0">
        <CutsceneArtwork slide={finalSlide} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        />
      </div>

      <div
        data-testid="intro-naming-scroll-container"
        className="relative z-10 flex h-full w-full items-start justify-center overflow-y-auto overscroll-contain p-4 sm:items-center sm:p-6 [@media(max-height:500px)]:items-start [@media(max-height:500px)]:p-3"
      >
        <GamePanel
          variant="banner"
          scale="md"
          className="my-auto w-full max-w-lg drop-shadow-[0_22px_40px_rgba(0,0,0,0.85)]"
        >
          <form
            id="intro-character-name-form"
            onSubmit={handleConfirmName}
            className="relative z-10 space-y-4 px-1 py-1 sm:px-2 [@media(max-height:500px)]:space-y-2.5"
            noValidate
          >
            <div className="flex items-center justify-start gap-2 border-b border-[#6e4a1e]/35 pb-2 [@media(max-height:500px)]:pb-1">
              <GameRibbonTitle color="yellow" size="small" as="span">
                {formatSaveRomanLabel(slotNumber)}
              </GameRibbonTitle>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold tracking-wide text-[#221409] sm:text-2xl [@media(max-height:500px)]:text-lg">
                Inscribe Your Name
              </h2>
              <p className="text-sm text-[#4f3416] [@media(max-height:500px)]:text-xs">
                Choose your adventurer name. This name is permanent and cannot be
                changed later
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="character-name-input"
                className="block text-sm font-bold text-[#221409]"
              >
                Character Name
              </label>
              <input
                id="character-name-input"
                name="characterName"
                type="text"
                value={characterName}
                onChange={(event) => setCharacterName(event.target.value)}
                placeholder="e.g. Kael, Lyra, Warden..."
                maxLength={24}
                autoFocus
                aria-invalid={Boolean(errorMessage)}
                aria-describedby={
                  errorMessage ? "character-name-error" : "character-name-hint"
                }
                className="w-full border-2 border-[#1b1109] bg-[#fbf1d3] px-3 py-2 text-base font-medium text-[#1b1109] placeholder:text-[#7e5e38] focus:outline-none focus:ring-2 focus:ring-[#8f5b1e]"
              />
              <p id="character-name-hint" className="text-xs text-[#5c3d1c]">
                2 to 24 characters (letters, numbers, spaces, hyphens, or
                underscores).
              </p>
              {errorMessage && (
                <p
                  id="character-name-error"
                  role="alert"
                  className="text-xs font-bold text-[#8f1d1d]"
                >
                  {errorMessage}
                </p>
              )}
            </div>

            <div className="flex justify-end pt-1 [@media(max-height:500px)]:pt-0">
              <GameButton
                type="submit"
                variant="blue"
                size="big"
                disabled={isSubmitting}
                icon={<SparklesIcon aria-hidden="true" className="size-4" />}
                className="text-sm font-bold tracking-[0.08em] uppercase [@media(max-height:500px)]:min-h-10"
              >
                {isSubmitting ? "Entering World..." : "Confirm & Enter Game"}
              </GameButton>
            </div>
          </form>
        </GamePanel>
      </div>
    </div>
  );
}
