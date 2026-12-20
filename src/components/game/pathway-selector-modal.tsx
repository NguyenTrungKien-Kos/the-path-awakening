"use client";

import * as React from "react";
import { DropletsIcon, FlameIcon, LeafIcon, SparklesIcon, XIcon } from "lucide-react";
import { awakenPathwayAction } from "@/app/actions/gameplay-actions";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
  GameSlotFrame,
  type GameRibbonColor,
} from "@/components/ui/tiny-swords";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import { type ActivePathway, PATHWAY_SKILLS } from "@/lib/game/mechanics";
import { cn } from "@/lib/utils";

export interface PathwayMetadata {
  pathway: ActivePathway;
  title: string;
  subtitle: string;
  lore: string;
  effectSummary: string;
  ribbonColor: GameRibbonColor;
  accentTextClass: string;
}

export const PATHWAY_SPARK_INFO: Readonly<Record<ActivePathway, PathwayMetadata>> = {
  FLAMUS: {
    pathway: "FLAMUS",
    title: "Flamus",
    subtitle: "The Primordial Flame",
    lore: "The spark of Fire God Flamus — the eternal torch that once kept humanity warm through the long night. Those who awaken Flamus hurl explosive fireballs that incinerate monster packs.",
    effectSummary: "Area Blast (44px radius)",
    ribbonColor: "red",
    accentTextClass: "text-[var(--color-flamus)]",
  },
  AQUAMUS: {
    pathway: "AQUAMUS",
    title: "Aquamus",
    subtitle: "The Abyssal Current",
    lore: "The spark of Water God Aquamus — the sacred spring that purifies all dark corruption. Those who awaken Aquamus command piercing currents that cut through multiple enemies and knock them back.",
    effectSummary: "Piercing & Knockback (42px)",
    ribbonColor: "blue",
    accentTextClass: "text-[var(--color-aquamus)]",
  },
  BLOOMUS: {
    pathway: "BLOOMUS",
    title: "Bloomus",
    subtitle: "The Undying Sprout",
    lore: "The spark of Growth God Bloomus — resilient life blooming amid the Late-Night Woods. Those who awaken Bloomus summon thorny roots from the earth to damage and slow foes.",
    effectSummary: "Root & 55% Slow (2.8s)",
    ribbonColor: "yellow",
    accentTextClass: "text-[#2d1b0e]",
  },
};

const PATHWAY_ORDER: readonly ActivePathway[] = ["FLAMUS", "AQUAMUS", "BLOOMUS"];

function PathwayEmblemIcon({
  pathway,
  className,
}: {
  pathway: ActivePathway;
  className?: string;
}) {
  if (pathway === "FLAMUS") {
    return <FlameIcon aria-hidden="true" className={className} />;
  }
  if (pathway === "AQUAMUS") {
    return <DropletsIcon aria-hidden="true" className={className} />;
  }
  return <LeafIcon aria-hidden="true" className={className} />;
}

export interface PathwaySelectorModalProps {
  open: boolean;
  saveSlotId: string;
  onAwakened: (pathway: ActivePathway) => void;
  onClose?: () => void;
}

function PathwaySelectorBody({
  saveSlotId,
  onAwakened,
  onClose,
}: {
  saveSlotId: string;
  onAwakened: (pathway: ActivePathway) => void;
  onClose?: () => void;
}) {
  const [selectedPathway, setSelectedPathway] =
    React.useState<ActivePathway | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const selectedMeta = selectedPathway
    ? PATHWAY_SPARK_INFO[selectedPathway]
    : null;
  const selectedSkill = selectedPathway
    ? PATHWAY_SKILLS[selectedPathway]
    : null;

  async function handleConfirm() {
    if (!selectedPathway || isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await awakenPathwayAction({
        saveSlotId,
        pathway: selectedPathway,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      onAwakened(result.pathway);
    } catch {
      setErrorMessage("Unable to awaken a Pathway right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <DialogContent
      showCloseButton={false}
      className="border-0 bg-transparent p-0 shadow-none sm:max-w-3xl [@media(max-height:500px)]:w-[min(36rem,80vw)] [@media(max-height:500px)]:max-w-[80vw] [@media(max-height:500px)]:max-h-[78dvh]"
    >
      <GamePanel
        variant="wood-table"
        scale="md"
        className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
      >
        <div className="space-y-4 [@media(max-height:500px)]:space-y-1.5">
          <DialogHeader>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <SparklesIcon aria-hidden="true" className="size-5 text-amber-300 [@media(max-height:500px)]:size-4" />
                <DialogTitle className="font-pixel-fantasy text-xl text-[#fff8ea] [@media(max-height:500px)]:text-base">
                  Awaken Your Pathway Spark
                </DialogTitle>
              </div>
              {onClose && (
                <DialogClose asChild>
                  <GameButton
                    type="button"
                    variant="red"
                    size="tiny"
                    shape="square"
                    aria-label="Close dialog"
                    className="shrink-0 [@media(max-height:500px)]:size-7"
                    icon={<XIcon aria-hidden="true" className="size-3.5" />}
                  />
                </DialogClose>
              )}
            </div>
            <DialogDescription className="text-sm text-[#e5d5b5] [@media(max-height:500px)]:hidden">
              Choose 1 of the 3 ancient elemental sparks. This choice is permanent and
              unlocks your [K] skill and first main quest.
            </DialogDescription>
          </DialogHeader>

          <div
            role="radiogroup"
            aria-label="Choose a Pathway Spark emblem"
            className="grid grid-cols-3 gap-3 [@media(max-height:500px)]:gap-2"
          >
            {PATHWAY_ORDER.map((pathway) => {
              const meta = PATHWAY_SPARK_INFO[pathway];
              const skill = PATHWAY_SKILLS[pathway];
              const isSelected = selectedPathway === pathway;
              const spriteSrc = getSpriteSrc(skill.spriteKey);

              return (
                <button
                  key={pathway}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setSelectedPathway(pathway);
                    setErrorMessage(null);
                  }}
                  className="ts-cursor-pointer group rounded-xl text-center outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <GamePanel
                    variant="special-paper"
                    scale="sm"
                    className={cn(
                      "flex h-full w-full flex-col items-center gap-2.5 transition-all [@media(max-height:500px)]:gap-1",
                      isSelected
                        ? "ring-2 ring-amber-300 brightness-110"
                        : "opacity-90 hover:opacity-100 hover:brightness-105",
                    )}
                  >
                    <GameSlotFrame
                      variant="wood-table"
                      size="md"
                      selected={isSelected}
                      className="[@media(max-height:500px)]:size-10 [@media(max-height:500px)]:p-1"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={spriteSrc}
                        alt={`${meta.title} emblem`}
                        width={44}
                        height={44}
                        className="pixel-art size-11 object-contain [@media(max-height:500px)]:size-7"
                      />
                    </GameSlotFrame>

                    <GameRibbonTitle
                      color={meta.ribbonColor}
                      size="small"
                      as="div"
                      className="w-full [@media(max-height:500px)]:text-xs"
                    >
                      <PathwayEmblemIcon
                        pathway={pathway}
                        className="mr-1 size-4 shrink-0 [@media(max-height:500px)]:size-3.5"
                      />
                      <span>{meta.title}</span>
                    </GameRibbonTitle>

                    <p className="text-xs text-[#d9ceb8] [@media(max-height:500px)]:text-[10px] [@media(max-height:500px)]:leading-tight">
                      {meta.subtitle}
                    </p>
                    <GameRibbonTitle
                      color={meta.ribbonColor}
                      size="tag"
                      as="span"
                      className="min-h-6 text-[11px]"
                    >
                      {skill.name}
                    </GameRibbonTitle>
                  </GamePanel>
                </button>
              );
            })}
          </div>

          <section aria-live="polite">
            <GamePanel variant="regular-paper" scale="sm" className="w-full">
              {selectedMeta && selectedSkill ? (
                <div className="space-y-3 text-[#221409] [@media(max-height:500px)]:space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#221409] [@media(max-height:500px)]:text-sm">
                      {selectedMeta.title} — {selectedSkill.name}
                    </h3>
                    <GameRibbonTitle color="black" size="tag" as="span">
                      Key [K] • {selectedSkill.manaCost} Mana
                    </GameRibbonTitle>
                  </div>

                  <p className="text-sm leading-relaxed text-[#3a2310] [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug">
                    {selectedMeta.lore}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 [@media(max-height:500px)]:grid-cols-4 [@media(max-height:500px)]:gap-1.5">
                    <div className="rounded border border-[#6e4a1e]/40 bg-[#f8ebc8]/70 px-3 py-2 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1">
                      <span className="block text-[#6e4a1e]">Skill</span>
                      <span className="font-bold text-[#221409]">
                        {selectedSkill.name}
                      </span>
                    </div>
                    <div className="rounded border border-[#6e4a1e]/40 bg-[#f8ebc8]/70 px-3 py-2 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1">
                      <span className="block text-[#6e4a1e]">Damage</span>
                      <span className="font-bold text-[#221409]">
                        {selectedSkill.damageMultiplier}x ATK
                      </span>
                    </div>
                    <div className="rounded border border-[#6e4a1e]/40 bg-[#f8ebc8]/70 px-3 py-2 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1">
                      <span className="block text-[#6e4a1e]">Cooldown</span>
                      <span className="font-bold text-[#221409]">
                        {selectedSkill.cooldownSeconds}s
                      </span>
                    </div>
                    <div className="rounded border border-[#6e4a1e]/40 bg-[#f8ebc8]/70 px-3 py-2 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1">
                      <span className="block text-[#6e4a1e]">Effect</span>
                      <span className="font-bold text-[#221409]">
                        {selectedMeta.effectSummary}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-center text-sm font-medium text-[#4f3416]">
                  Click one of the three Pathway Spark emblems above to view its lore
                  and detailed skill breakdown.
                </p>
              )}
            </GamePanel>
          </section>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg border-2 border-red-400/60 bg-red-950/75 px-3 py-2 text-sm text-red-200"
            >
              {errorMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-amber-200/20 pt-3 [@media(max-height:500px)]:pt-2">
            {onClose && (
              <GameButton
                type="button"
                variant="red"
                size="big"
                onClick={onClose}
                disabled={isSubmitting}
                className="min-h-10 text-xs"
              >
                Later
              </GameButton>
            )}
            <GameButton
              type="button"
              variant="blue"
              size="big"
              onClick={handleConfirm}
              disabled={!selectedPathway || isSubmitting}
              icon={<SparklesIcon aria-hidden="true" className="size-4" />}
              className="min-h-10 text-xs"
            >
              <span>{isSubmitting ? "Awakening..." : "Confirm Awakening"}</span>
            </GameButton>
          </div>
        </div>
      </GamePanel>
    </DialogContent>
  );
}

/**
 * Modal displaying the 3 Pathway Sparks (`Flamus`, `Aquamus`, `Bloomus`) in
 * SpecialPaper cards with elemental ribbons, wired to `awakenPathwayAction`.
 */
export function PathwaySelectorModal({
  open,
  saveSlotId,
  onAwakened,
  onClose,
}: PathwaySelectorModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && onClose) {
          onClose();
        }
      }}
    >
      {open && (
        <PathwaySelectorBody
          key={saveSlotId}
          saveSlotId={saveSlotId}
          onAwakened={onAwakened}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
