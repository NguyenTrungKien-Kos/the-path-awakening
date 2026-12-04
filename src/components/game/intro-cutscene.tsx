"use client";

import * as React from "react";
import { ArrowRightIcon, FlameIcon, SparklesIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { completeIntroCutsceneAction } from "@/app/actions/save-actions";
import { CutsceneArtwork } from "@/components/game/cutscene-artwork";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INTRO_CUTSCENE_SLIDES } from "@/lib/game/cutscene-slides";
import {
  completeIntroCutsceneSchema,
  formatFirstSaveValidationError,
  formatSaveRomanLabel,
} from "@/lib/validations/save";

export interface IntroCutsceneProps {
  saveSlotId: string;
  slotNumber: number;
  typingIntervalMs?: number;
}

/**
 * 6-slide Intro Cutscene presenting the 12 Gods lore with character-by-character
 * typewriter narration, gated Next button, and permanent character naming on the final slide.
 */
export function IntroCutscene({
  saveSlotId,
  slotNumber,
  typingIntervalMs = 22,
}: IntroCutsceneProps) {
  const router = useRouter();
  const [slideIndex, setSlideIndex] = React.useState(0);
  const [visibleChars, setVisibleChars] = React.useState(0);
  const [characterName, setCharacterName] = React.useState("");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const currentSlide = INTRO_CUTSCENE_SLIDES[slideIndex]!;
  const totalSlides = INTRO_CUTSCENE_SLIDES.length;
  const isLastSlide = slideIndex === totalSlides - 1;
  const fullNarration = currentSlide.narration;
  const isTyping = visibleChars < fullNarration.length;
  const displayedNarration = fullNarration.slice(0, visibleChars);

  React.useEffect(() => {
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

  function handleNextSlide() {
    if (isTyping || isLastSlide) {
      return;
    }
    setVisibleChars(0);
    setSlideIndex((prev) => Math.min(prev + 1, totalSlides - 1));
  }

  function handleRevealFullText() {
    setVisibleChars(fullNarration.length);
  }

  async function handleConfirmName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isTyping) {
      return;
    }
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
      setErrorMessage("Không thể lưu tên nhân vật lúc này. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col justify-between gap-2.5 overflow-hidden p-3 sm:p-5">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-primary">
            {formatSaveRomanLabel(slotNumber)}
          </Badge>
          <Badge variant="secondary">Intro Cutscene</Badge>
        </div>

        <div
          className="flex items-center gap-2"
          aria-label={`Tiến độ đoạn ${slideIndex + 1} trên ${totalSlides}`}
        >
          <span className="font-mono text-xs text-muted-foreground">
            {slideIndex + 1} / {totalSlides}
          </span>
          <div className="flex items-center gap-1.5">
            {INTRO_CUTSCENE_SLIDES.map((slide, idx) => (
              <span
                key={slide.id}
                className={
                  idx <= slideIndex
                    ? "h-2 w-5 rounded-full bg-primary transition-colors"
                    : "h-2 w-2 rounded-full bg-muted transition-colors"
                }
              />
            ))}
          </div>
        </div>
      </div>

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden border-border bg-card/95 shadow-2xl shadow-black/60">
        <div className="relative min-h-0 w-full flex-1 overflow-hidden border-b border-border bg-black">
          <CutsceneArtwork slide={currentSlide} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-5 py-2.5">
            <p className="text-xs font-medium tracking-wide text-primary">
              {currentSlide.caption}
            </p>
          </div>
        </div>

        <CardHeader className="shrink-0 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-lg text-foreground sm:text-xl">
              <FlameIcon aria-hidden="true" className="size-4 text-primary" />
              <span>{currentSlide.title}</span>
            </CardTitle>

            {isTyping && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleRevealFullText}
              >
                Hiện nhanh chữ
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="shrink-0 space-y-2.5 py-2">
          <div
            aria-live="polite"
            className="min-h-16 rounded-lg border border-border/80 bg-muted/40 p-3 text-sm leading-relaxed text-foreground sm:text-base"
          >
            <p>
              {displayedNarration}
              {isTyping && (
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-4 w-2 animate-pulse bg-primary align-middle"
                />
              )}
            </p>
          </div>

          {isLastSlide && !isTyping && (
            <form
              id="intro-character-name-form"
              onSubmit={handleConfirmName}
              className="space-y-2 rounded-xl border border-primary/40 bg-primary/10 p-3"
              noValidate
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Label htmlFor="character-name-input" className="text-foreground">
                  Tên nhân vật (cố định, không thể đổi sau này)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Từ 2 đến 24 ký tự (chữ cái, số, khoảng trắng, dấu gạch nối hoặc gạch dưới).
                </p>
              </div>

              <Input
                id="character-name-input"
                name="characterName"
                value={characterName}
                onChange={(event) => setCharacterName(event.target.value)}
                placeholder="Ví dụ: Kael, Lyra, Vệ Binh..."
                maxLength={24}
                autoFocus
                aria-invalid={Boolean(errorMessage)}
                aria-describedby={errorMessage ? "character-name-error" : undefined}
              />

              {errorMessage && (
                <p
                  id="character-name-error"
                  role="alert"
                  className="text-xs font-medium text-destructive"
                >
                  {errorMessage}
                </p>
              )}
            </form>
          )}
        </CardContent>

        <CardFooter className="flex shrink-0 items-center justify-between gap-3 py-2.5">
          <span className="text-xs text-muted-foreground">
            {isTyping
              ? "Chờ dòng chữ chạy hết để tiếp tục..."
              : isLastSlide
                ? "Hãy đặt tên nhân vật để bước vào Shivering Candle."
                : "Dòng chữ đã hiển thị xong."}
          </span>

          {!isLastSlide ? (
            <Button
              type="button"
              onClick={handleNextSlide}
              disabled={isTyping}
              className="min-w-28 font-semibold"
            >
              <span>Next</span>
              <ArrowRightIcon aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="submit"
              form="intro-character-name-form"
              disabled={isTyping || isSubmitting}
              className="min-w-44 font-semibold"
            >
              <SparklesIcon aria-hidden="true" />
              <span>
                {isSubmitting ? "Đang khởi hành..." : "Xác nhận & Vào game"}
              </span>
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
