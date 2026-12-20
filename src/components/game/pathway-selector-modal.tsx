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
import type { UiSoundKey } from "@/lib/game/audio/sound-engine";
import type { ActivePathway } from "@/lib/game/mechanics";
import {
  DEFAULT_PATHWAY_CATALOG,
  PATHWAY_ORDER,
  PATHWAY_SKILL_KEYS,
  PATHWAY_VISUAL_THEMES,
  type PathwayCatalogMap,
} from "@/lib/game/pathway-catalog";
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
    title: DEFAULT_PATHWAY_CATALOG.FLAMUS.title,
    subtitle: DEFAULT_PATHWAY_CATALOG.FLAMUS.subtitle,
    lore: DEFAULT_PATHWAY_CATALOG.FLAMUS.lore,
    effectSummary: DEFAULT_PATHWAY_CATALOG.FLAMUS.skills[0].effectSummary,
    ribbonColor: PATHWAY_VISUAL_THEMES.FLAMUS.ribbonColor,
    accentTextClass: "text-[var(--color-flamus)]",
  },
  AQUAMUS: {
    pathway: "AQUAMUS",
    title: DEFAULT_PATHWAY_CATALOG.AQUAMUS.title,
    subtitle: DEFAULT_PATHWAY_CATALOG.AQUAMUS.subtitle,
    lore: DEFAULT_PATHWAY_CATALOG.AQUAMUS.lore,
    effectSummary: DEFAULT_PATHWAY_CATALOG.AQUAMUS.skills[0].effectSummary,
    ribbonColor: PATHWAY_VISUAL_THEMES.AQUAMUS.ribbonColor,
    accentTextClass: "text-[var(--color-aquamus)]",
  },
  BLOOMUS: {
    pathway: "BLOOMUS",
    title: DEFAULT_PATHWAY_CATALOG.BLOOMUS.title,
    subtitle: DEFAULT_PATHWAY_CATALOG.BLOOMUS.subtitle,
    lore: DEFAULT_PATHWAY_CATALOG.BLOOMUS.lore,
    effectSummary: DEFAULT_PATHWAY_CATALOG.BLOOMUS.skills[0].effectSummary,
    ribbonColor: PATHWAY_VISUAL_THEMES.BLOOMUS.ribbonColor,
    accentTextClass: "text-[#2d1b0e]",
  },
};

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
  pathwayCatalog?: PathwayCatalogMap;
  onAwakened: (pathway: ActivePathway) => void;
  onClose?: () => void;
  onUiSound?: (key: UiSoundKey) => void;
}

function PathwaySelectorBody({
  saveSlotId,
  pathwayCatalog = DEFAULT_PATHWAY_CATALOG,
  onAwakened,
  onClose,
  onUiSound,
}: {
  saveSlotId: string;
  pathwayCatalog?: PathwayCatalogMap;
  onAwakened: (pathway: ActivePathway) => void;
  onClose?: () => void;
  onUiSound?: (key: UiSoundKey) => void;
}) {
  const [selectedPathway, setSelectedPathway] =
    React.useState<ActivePathway | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const selectedProfile = selectedPathway
    ? pathwayCatalog[selectedPathway]
    : null;
  const selectedVisual = selectedPathway
    ? PATHWAY_VISUAL_THEMES[selectedPathway]
    : null;

  async function handleConfirm() {
    if (!selectedPathway || isSubmitting) return;
    onUiSound?.("ui-confirm");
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
      className="max-h-[92dvh] overflow-y-auto overscroll-contain border-0 bg-transparent p-0 shadow-none sm:max-w-3xl [@media(max-height:500px)]:w-[min(38rem,84vw)] [@media(max-height:500px)]:max-w-[84vw] [@media(max-height:500px)]:max-h-[84dvh]"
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
              unlocks 3 elemental skills ([K], [U], [I]) and your first main quest.
            </DialogDescription>
          </DialogHeader>

          <div
            role="radiogroup"
            aria-label="Choose a Pathway Spark emblem"
            className="grid grid-cols-3 gap-3 [@media(max-height:500px)]:gap-2"
          >
            {PATHWAY_ORDER.map((pathway) => {
              const profile = pathwayCatalog[pathway];
              const visual = PATHWAY_VISUAL_THEMES[pathway];
              const primarySkill = profile.skills[0];
              const isSelected = selectedPathway === pathway;
              const spriteSrc = getSpriteSrc(primarySkill.spriteKey);

              return (
                <button
                  key={pathway}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    onUiSound?.("ui-interact");
                    setSelectedPathway(pathway);
                    setErrorMessage(null);
                  }}
                  className="ts-cursor-pointer group rounded-xl text-center outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <GamePanel
                    variant="special-paper"
                    scale="sm"
                    className={cn(
                      "flex h-full w-full flex-col items-center gap-2 transition-all [@media(max-height:500px)]:gap-1",
                      isSelected
                        ? "ring-2 ring-amber-300 brightness-110"
                        : "opacity-90 hover:opacity-100 hover:brightness-105",
                    )}
                  >
                    <GameSlotFrame
                      variant="wood-table"
                      size="md"
                      selected={isSelected}
                      className="[@media(max-height:500px)]:size-9 [@media(max-height:500px)]:p-1"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={spriteSrc}
                        alt={`${profile.title} emblem`}
                        width={44}
                        height={44}
                        className="pixel-art size-11 object-contain [@media(max-height:500px)]:size-6"
                      />
                    </GameSlotFrame>

                    <GameRibbonTitle
                      color={visual.ribbonColor}
                      size="small"
                      as="div"
                      className="w-full [@media(max-height:500px)]:text-xs"
                    >
                      <PathwayEmblemIcon
                        pathway={pathway}
                        className="mr-1 size-4 shrink-0 [@media(max-height:500px)]:size-3.5"
                      />
                      <span>{profile.title}</span>
                    </GameRibbonTitle>

                    <p className="text-xs text-[#d9ceb8] [@media(max-height:500px)]:text-[10px] [@media(max-height:500px)]:leading-tight">
                      {profile.subtitle}
                    </p>
                    <GameRibbonTitle
                      color={visual.ribbonColor}
                      size="tag"
                      as="span"
                      className="min-h-6 text-[10px]"
                    >
                      3 Skills [K·U·I]
                    </GameRibbonTitle>
                  </GamePanel>
                </button>
              );
            })}
          </div>

          <section aria-live="polite">
            <GamePanel variant="regular-paper" scale="sm" className="w-full">
              {selectedProfile && selectedVisual ? (
                <div className="space-y-2.5 text-[#221409] [@media(max-height:500px)]:space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#221409] [@media(max-height:500px)]:text-sm">
                      {selectedProfile.title} — {selectedProfile.subtitle}
                    </h3>
                    <GameRibbonTitle color="black" size="tag" as="span">
                      Keys [K] · [U] · [I]
                    </GameRibbonTitle>
                  </div>

                  <p className="text-xs leading-relaxed text-[#3a2310] [@media(max-height:500px)]:hidden">
                    {selectedProfile.lore}
                  </p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 [@media(max-height:500px)]:grid-cols-3 [@media(max-height:500px)]:gap-1.5">
                    {selectedProfile.skills.map((skill) => {
                      const keyLabel = PATHWAY_SKILL_KEYS[skill.slotNumber];
                      return (
                        <div
                          key={skill.slotNumber}
                          className="rounded border border-[#6e4a1e]/40 bg-[#f8ebc8]/75 p-2 text-xs [@media(max-height:500px)]:p-1.5 [@media(max-height:500px)]:text-[10px]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-bold text-[#221409]">
                              {skill.name}
                            </span>
                            <span className="shrink-0 rounded bg-[#2d1b0e] px-1 font-mono text-[10px] font-bold text-amber-200">
                              [{keyLabel}]
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#4a3118] [@media(max-height:500px)]:hidden">
                            {skill.description}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px] font-semibold text-[#5a3b18]">
                            <span>{skill.manaCost} Mana</span>
                            <span>CD {skill.cooldownSeconds}s</span>
                            {skill.damageMultiplier > 0 && (
                              <span>{skill.damageMultiplier}x ATK</span>
                            )}
                            {skill.durationSeconds > 0 && (
                              <span>{skill.durationSeconds}s</span>
                            )}
                          </div>
                          <p className="mt-0.5 font-semibold text-[#7c4a12]">
                            {skill.effectSummary}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-center text-sm font-medium text-[#4f3416]">
                  Click one of the three Pathway Spark emblems above to view its lore
                  and all 3 skills ([K], [U], [I]).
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
 * SpecialPaper cards with all 3 elemental skills (`[K]`, `[U]`, `[I]`),
 * wired to `awakenPathwayAction`.
 */
export function PathwaySelectorModal({
  open,
  saveSlotId,
  pathwayCatalog = DEFAULT_PATHWAY_CATALOG,
  onAwakened,
  onClose,
  onUiSound,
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
          pathwayCatalog={pathwayCatalog}
          onAwakened={onAwakened}
          onClose={onClose}
          onUiSound={onUiSound}
        />
      )}
    </Dialog>
  );
}
