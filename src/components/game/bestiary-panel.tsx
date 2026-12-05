"use client";

import * as React from "react";
import { BookOpenIcon, ExternalLinkIcon, SkullIcon, XIcon } from "lucide-react";
import Link from "next/link";
import type { MonsterCategory } from "@/generated/prisma/enums";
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
} from "@/components/ui/tiny-swords";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import { cn } from "@/lib/utils";
import { formatMapDisplayName } from "@/lib/validations/save";

export interface BestiaryMonsterEntry {
  id: string;
  slug: string;
  name: string;
  category: MonsterCategory;
  lore: string;
  spriteKey: string;
  habitatMap: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  expReward: number;
  coinMin: number;
  coinMax: number;
  isBoss: boolean;
}

export interface BestiaryPanelProps {
  open: boolean;
  monsters: readonly BestiaryMonsterEntry[];
  onClose: () => void;
}

const CATEGORY_LABELS: Readonly<Record<MonsterCategory, string>> = {
  WILD_BEAST: "Wild Beast",
  SLIME: "Slime",
  GOBLIN: "Goblin",
  BOSS: "Boss",
};

function resolveMonsterSprite(spriteKey: string): SpriteKey {
  if (isValidSpriteKey(spriteKey)) {
    return spriteKey;
  }
  return "monster-shadow-wolf";
}

function BestiaryBody({
  monsters,
  onClose,
}: Omit<BestiaryPanelProps, "open">) {
  const [selectedSlug, setSelectedSlug] = React.useState<string | null>(
    monsters[0]?.slug ?? null,
  );

  const selectedMonster =
    monsters.find((m) => m.slug === selectedSlug) ?? monsters[0] ?? null;

  return (
    <DialogContent
      showCloseButton={false}
      className="border-0 bg-transparent p-0 shadow-none sm:max-w-4xl"
    >
      <GamePanel
        variant="banner"
        scale="md"
        className="w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
      >
        <div className="space-y-4">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DialogTitle asChild>
                <GameRibbonTitle color="purple" size="small" as="h2">
                  <BookOpenIcon aria-hidden="true" className="mr-1.5 size-4" />
                  <span>Bestiary</span>
                </GameRibbonTitle>
              </DialogTitle>
              <div className="flex items-center gap-2">
                <GameRibbonTitle color="black" size="tag" as="span">
                  {monsters.length} creatures recorded
                </GameRibbonTitle>
                <DialogClose asChild>
                  <GameButton
                    type="button"
                    variant="red"
                    size="tiny"
                    shape="square"
                    aria-label="Close dialog"
                    icon={<XIcon aria-hidden="true" className="size-3.5" />}
                  />
                </DialogClose>
              </div>
            </div>
            <DialogDescription className="text-sm text-[#4f3416]">
              Select any wild beast, monster, or Boss to inspect its Lore and combat
              stats.
            </DialogDescription>
          </DialogHeader>

          {monsters.length === 0 ? (
            <GamePanel variant="regular-paper" scale="sm" className="w-full">
              <p className="py-6 text-center text-sm text-[#5c3d1c]">
                No creature entries available in the Bestiary.
              </p>
            </GamePanel>
          ) : (
            <div className="grid gap-4 md:grid-cols-[0.95fr_1.05fr]">
              {/* Left: Monster list */}
              <ul
                aria-label="Bestiary monster list"
                className="max-h-96 space-y-2 overflow-y-auto pr-1"
              >
                {monsters.map((monster) => {
                  const isSelected = selectedMonster?.slug === monster.slug;
                  return (
                    <li key={monster.id}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedSlug(monster.slug)}
                        className="ts-cursor-pointer w-full rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-[#1b1109]"
                      >
                        <GamePanel
                          variant="regular-paper"
                          scale="sm"
                          className={cn(
                            "flex w-full items-center gap-3 transition-all",
                            isSelected
                              ? "ring-2 ring-[#7c3e10] brightness-105"
                              : "opacity-85 hover:opacity-100",
                          )}
                        >
                          <GameSlotFrame
                            variant="banner"
                            size="sm"
                            selected={isSelected}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getSpriteSrc(
                                resolveMonsterSprite(monster.spriteKey),
                              )}
                              alt={monster.name}
                              width={32}
                              height={32}
                              className="pixel-art size-8 object-contain"
                            />
                          </GameSlotFrame>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-bold text-[#221409]">
                                {monster.name}
                              </span>
                              {monster.isBoss && (
                                <GameRibbonTitle
                                  color="red"
                                  size="tag"
                                  as="span"
                                  className="min-h-5 text-[10px]"
                                >
                                  BOSS
                                </GameRibbonTitle>
                              )}
                            </div>
                            <p className="text-xs text-[#5a3b1a]">
                              {CATEGORY_LABELS[monster.category]} • Lv.
                              {monster.level}
                            </p>
                          </div>
                        </GamePanel>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* Right: Selected monster Lore & Stats inside SpecialPaper */}
              {selectedMonster && (
                <aside aria-label="Monster details" aria-live="polite">
                  <GamePanel
                    variant="special-paper"
                    scale="sm"
                    className="flex h-full flex-col justify-between"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center gap-4 rounded-lg border border-amber-200/15 bg-black/30 p-3.5">
                        <GameSlotFrame
                          variant="wood-table"
                          size="lg"
                          className="size-20"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getSpriteSrc(
                              resolveMonsterSprite(selectedMonster.spriteKey),
                            )}
                            alt={`Illustration of ${selectedMonster.name}`}
                            width={64}
                            height={64}
                            className="pixel-art size-16 object-contain"
                          />
                        </GameSlotFrame>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[#fff8ea]">
                              {selectedMonster.name}
                            </h3>
                            {selectedMonster.isBoss && (
                              <GameRibbonTitle
                                color="red"
                                size="tag"
                                as="span"
                                className="min-h-6 text-[10px]"
                              >
                                <SkullIcon
                                  aria-hidden="true"
                                  className="mr-1 size-3"
                                />
                                <span>Boss</span>
                              </GameRibbonTitle>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <GameRibbonTitle
                              color="black"
                              size="tag"
                              as="span"
                              className="min-h-6 text-[11px]"
                            >
                              {CATEGORY_LABELS[selectedMonster.category]}
                            </GameRibbonTitle>
                            <GameRibbonTitle
                              color="yellow"
                              size="tag"
                              as="span"
                              className="min-h-6 font-mono text-[11px]"
                            >
                              Lv.{selectedMonster.level}
                            </GameRibbonTitle>
                          </div>
                          <p className="text-xs text-[#d9ceb8]">
                            Habitat:{" "}
                            {formatMapDisplayName(selectedMonster.habitatMap)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs font-bold tracking-wide text-amber-200 uppercase">
                          Lore
                        </p>
                        <p className="text-sm leading-relaxed text-[#f6ecd7]">
                          {selectedMonster.lore}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-bold tracking-wide text-amber-200 uppercase">
                          Stats &amp; Rewards
                        </p>
                        <dl className="grid grid-cols-3 gap-2 text-xs">
                          <div className="rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
                            <dt className="text-[#d9ceb8]">Max HP</dt>
                            <dd className="font-mono font-semibold text-red-400">
                              {selectedMonster.maxHp}
                            </dd>
                          </div>
                          <div className="rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
                            <dt className="text-[#d9ceb8]">ATK / DEF</dt>
                            <dd className="font-mono font-semibold text-[#fff8ea]">
                              {selectedMonster.atk} / {selectedMonster.def}
                            </dd>
                          </div>
                          <div className="rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
                            <dt className="text-[#d9ceb8]">EXP</dt>
                            <dd className="font-mono font-semibold text-sky-300">
                              +{selectedMonster.expReward}
                            </dd>
                          </div>
                          <div className="col-span-3 rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
                            <dt className="text-[#d9ceb8]">Coin Drop</dt>
                            <dd className="font-mono font-semibold text-amber-300">
                              {selectedMonster.coinMin ===
                              selectedMonster.coinMax
                                ? `${selectedMonster.coinMin} Coin`
                                : `${selectedMonster.coinMin} – ${selectedMonster.coinMax} Coin`}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </GamePanel>
                </aside>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#6e4a1e]/30 pt-3">
            <GameButton asChild variant="blue" size="big" className="min-h-10 text-xs">
              <Link href="/codex?tab=monsters">
                <ExternalLinkIcon aria-hidden="true" className="size-4" />
                <span>Open Codex (/codex)</span>
              </Link>
            </GameButton>

            <GameButton
              type="button"
              variant="red"
              size="big"
              onClick={onClose}
              className="min-h-10 text-xs"
            >
              Close
            </GameButton>
          </div>
        </div>
      </GamePanel>
    </DialogContent>
  );
}

/**
 * Bestiary modal listing wild beasts, monsters, and bosses with Lore, stats,
 * and a shortcut link to `/codex`.
 */
export function BestiaryPanel({ open, monsters, onClose }: BestiaryPanelProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      {open && <BestiaryBody monsters={monsters} onClose={onClose} />}
    </Dialog>
  );
}
