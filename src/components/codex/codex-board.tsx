"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SkullIcon,
  SparklesIcon,
} from "lucide-react";
import {
  CodexFilterBar,
  type CodexNavigationParams,
} from "@/components/codex/codex-filter-bar";
import { GmActionButton } from "@/components/gm/gm-ui";
import {
  GamePanel,
  GameRibbonTitle,
  GameSlotFrame,
} from "@/components/ui/tiny-swords";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import type { UiSoundKey } from "@/lib/game/audio/sound-engine";
import type {
  CodexItemRecord,
  CodexMonsterRecord,
  CodexQueryResult,
} from "@/lib/queries/codex-queries";
import { cn } from "@/lib/utils";
import { formatMapDisplayName } from "@/lib/validations/save";
import {
  buildCodexHref,
  buildPaginationWindow,
  ITEM_TYPE_LABELS,
  MONSTER_CATEGORY_LABELS,
} from "@/lib/validations/search-params";

const NPC_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  elder: "Village Elder",
  luna: "Luna",
  bloomer: "Healer Bloomer",
  gareth: "Guard Gareth",
  orin: "Blacksmith Orin",
};

function resolveSprite(spriteKey: string, fallback: SpriteKey): SpriteKey {
  return isValidSpriteKey(spriteKey) ? spriteKey : fallback;
}

function MonsterDetailCard({ monster }: { monster: CodexMonsterRecord }) {
  const spriteKey = resolveSprite(monster.spriteKey, "monster-spider");

  return (
    <GamePanel
      variant="special-paper"
      scale="sm"
      className="ts-mobile-frame flex h-full flex-col justify-between"
    >
      <div className="space-y-4 [@media(max-height:500px)]:space-y-2">
        <div className="flex items-center gap-4 rounded-lg border border-amber-200/15 bg-black/30 p-3.5 [@media(max-height:500px)]:gap-2.5 [@media(max-height:500px)]:p-2">
          <GameSlotFrame
            variant="wood-table"
            size="lg"
            className="size-20 [@media(max-height:500px)]:size-14"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getSpriteSrc(spriteKey)}
              alt={`Illustration of ${monster.name}`}
              width={64}
              height={64}
              className="pixel-art size-16 object-contain [@media(max-height:500px)]:size-11"
            />
          </GameSlotFrame>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-[#fff8ea]">
                {monster.name}
              </h3>
              {monster.isBoss && (
                <GameRibbonTitle
                  color="red"
                  size="tag"
                  as="span"
                  className="min-h-6 text-[10px]"
                >
                  <SkullIcon aria-hidden="true" className="mr-1 size-3" />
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
                {MONSTER_CATEGORY_LABELS[monster.category]}
              </GameRibbonTitle>
              <GameRibbonTitle
                color="yellow"
                size="tag"
                as="span"
                className="min-h-6 font-mono text-[11px]"
              >
                Lv.{monster.level}
              </GameRibbonTitle>
            </div>

            <p className="text-xs text-[#d9ceb8]">
              Habitat: {formatMapDisplayName(monster.habitatMap)}
            </p>
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-bold tracking-wide text-amber-200 uppercase">
            Lore
          </p>
          <p className="text-sm leading-relaxed text-[#f6ecd7]">
            {monster.lore}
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
                {monster.maxHp}
              </dd>
            </div>
            <div className="rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
              <dt className="text-[#d9ceb8]">ATK / DEF</dt>
              <dd className="font-mono font-semibold text-[#fff8ea]">
                {monster.atk} / {monster.def}
              </dd>
            </div>
            <div className="rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
              <dt className="text-[#d9ceb8]">EXP</dt>
              <dd className="font-mono font-semibold text-sky-300">
                +{monster.expReward}
              </dd>
            </div>
            <div className="col-span-3 rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
              <dt className="text-[#d9ceb8]">Coin Drop</dt>
              <dd className="font-mono font-semibold text-amber-300">
                {monster.coinMin === monster.coinMax
                  ? `${monster.coinMin} Coin`
                  : `${monster.coinMin} – ${monster.coinMax} Coin`}
              </dd>
            </div>
            {monster.dropItemSlug && (
              <div className="col-span-3 rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
                <dt className="text-[#d9ceb8]">Item Drop</dt>
                <dd className="font-mono font-semibold text-[#f6ecd7]">
                  {monster.dropItemSlug} ({Math.round(monster.dropChance * 100)}
                  %)
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </GamePanel>
  );
}

function ItemDetailCard({ item }: { item: CodexItemRecord }) {
  const spriteKey = resolveSprite(item.iconKey, "item-rusty-sword");
  const statEntries: Array<{
    label: string;
    value: string;
    toneClass: string;
  }> = [];

  if (item.atkBonus > 0) {
    statEntries.push({
      label: "ATK",
      value: `+${item.atkBonus}`,
      toneClass: "text-red-300",
    });
  }
  if (item.defBonus > 0) {
    statEntries.push({
      label: "DEF",
      value: `+${item.defBonus}`,
      toneClass: "text-sky-300",
    });
  }
  if (item.hpRestore > 0) {
    statEntries.push({
      label: "Restore HP",
      value: `+${item.hpRestore}`,
      toneClass: "text-emerald-300",
    });
  }
  if (item.manaRestore > 0) {
    statEntries.push({
      label: "Restore MN",
      value: `+${item.manaRestore}`,
      toneClass: "text-sky-300",
    });
  }

  return (
    <GamePanel
      variant="special-paper"
      scale="sm"
      className="ts-mobile-frame flex h-full flex-col justify-between"
    >
      <div className="space-y-4 [@media(max-height:500px)]:space-y-2">
        <div className="flex items-center gap-4 rounded-lg border border-amber-200/15 bg-black/30 p-3.5 [@media(max-height:500px)]:gap-2.5 [@media(max-height:500px)]:p-2">
          <GameSlotFrame
            variant="wood-table"
            size="lg"
            className="size-20 [@media(max-height:500px)]:size-14"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getSpriteSrc(spriteKey)}
              alt={`Illustration of ${item.name}`}
              width={56}
              height={56}
              className="pixel-art size-14 object-contain [@media(max-height:500px)]:size-10"
            />
          </GameSlotFrame>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-[#fff8ea]">
                {item.name}
              </h3>
              {item.isStoryProtected && (
                <GameRibbonTitle
                  color="purple"
                  size="tag"
                  as="span"
                  className="min-h-6 text-[10px]"
                >
                  Story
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
                {ITEM_TYPE_LABELS[item.type]}
              </GameRibbonTitle>
              {item.isShopAvailable && item.shopNpcCode && (
                <GameRibbonTitle
                  color="yellow"
                  size="tag"
                  as="span"
                  className="min-h-6 text-[11px]"
                >
                  Shop: {NPC_DISPLAY_NAMES[item.shopNpcCode] ?? item.shopNpcCode}
                </GameRibbonTitle>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-bold tracking-wide text-amber-200 uppercase">
            Lore
          </p>
          <p className="text-sm leading-relaxed text-[#f6ecd7]">{item.lore}</p>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold tracking-wide text-amber-200 uppercase">
            Bonuses &amp; Market Value
          </p>

          {statEntries.length > 0 && (
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {statEntries.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded border border-amber-200/15 bg-black/30 px-2.5 py-2"
                >
                  <dt className="text-[#d9ceb8]">{stat.label}</dt>
                  <dd className={cn("font-mono font-semibold", stat.toneClass)}>
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
              <dt className="text-[#d9ceb8]">Buy Price</dt>
              <dd className="font-mono font-semibold text-amber-300">
                {item.buyPrice > 0 ? `${item.buyPrice} Coin` : "Not for sale"}
              </dd>
            </div>
            <div className="rounded border border-amber-200/15 bg-black/30 px-2.5 py-2">
              <dt className="text-[#d9ceb8]">Sell Price</dt>
              <dd className="font-mono font-semibold text-[#fff8ea]">
                {item.sellPrice > 0 ? `${item.sellPrice} Coin` : "Unsellable"}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </GamePanel>
  );
}

function CodexPaginationBar({
  result,
  mode,
  onNavigate,
  onUiSound,
}: {
  result: CodexQueryResult;
  mode: "url" | "local";
  onNavigate?: (next: CodexNavigationParams) => void;
  onUiSound?: (key: UiSoundKey) => void;
}) {
  if (result.totalPages <= 1) {
    return null;
  }

  const pageNumbers = buildPaginationWindow(result.page, result.totalPages);
  const goTo = (pageNumber: number) => {
    onUiSound?.("ui-interact");
    onNavigate?.({
      tab: result.tab,
      q: result.q,
      category: result.category,
      page: pageNumber,
    });
  };

  return (
    <GamePanel variant="banner" scale="sm" className="ts-mobile-frame w-full">
      <nav
        aria-label="Codex pagination"
        className="flex flex-col items-center justify-between gap-2 sm:flex-row sm:flex-wrap sm:gap-3"
      >
        <p className="font-mono text-xs font-semibold text-[#4f3416]">
          Page {result.page} / {result.totalPages}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-end sm:gap-1.5">
          {result.page > 1 ? (
            mode === "url" ? (
              <GmActionButton asChild variant="blue" size="xs">
                <Link
                  href={buildCodexHref({
                    tab: result.tab,
                    q: result.q,
                    category: result.category,
                    page: result.page - 1,
                  })}
                  aria-label="Previous page"
                >
                  <ChevronLeftIcon aria-hidden="true" className="size-3.5" />
                  <span>Prev</span>
                </Link>
              </GmActionButton>
            ) : (
              <GmActionButton
                type="button"
                variant="blue"
                size="xs"
                aria-label="Previous page"
                onClick={() => goTo(result.page - 1)}
              >
                <ChevronLeftIcon aria-hidden="true" className="size-3.5" />
                <span>Prev</span>
              </GmActionButton>
            )
          ) : (
            <GmActionButton
              type="button"
              variant="blue"
              size="xs"
              disabled
              aria-label="Previous page"
            >
              <ChevronLeftIcon aria-hidden="true" className="size-3.5" />
              <span>Prev</span>
            </GmActionButton>
          )}

          {pageNumbers.map((pageNumber) => {
            const isCurrent = pageNumber === result.page;
            if (mode === "url") {
              return (
                <GmActionButton
                  key={pageNumber}
                  asChild
                  variant={isCurrent ? "red" : "blue"}
                  pressed={isCurrent}
                  size="xs"
                  className="min-w-8 font-mono"
                >
                  <Link
                    href={buildCodexHref({
                      tab: result.tab,
                      q: result.q,
                      category: result.category,
                      page: pageNumber,
                    })}
                    aria-current={isCurrent ? "page" : undefined}
                    aria-label={`Page ${pageNumber}`}
                  >
                    {pageNumber}
                  </Link>
                </GmActionButton>
              );
            }
            return (
              <GmActionButton
                key={pageNumber}
                type="button"
                variant={isCurrent ? "red" : "blue"}
                pressed={isCurrent}
                size="xs"
                className="min-w-8 font-mono"
                aria-current={isCurrent ? "page" : undefined}
                aria-label={`Page ${pageNumber}`}
                onClick={() => goTo(pageNumber)}
              >
                {pageNumber}
              </GmActionButton>
            );
          })}

          {result.page < result.totalPages ? (
            mode === "url" ? (
              <GmActionButton asChild variant="blue" size="xs">
                <Link
                  href={buildCodexHref({
                    tab: result.tab,
                    q: result.q,
                    category: result.category,
                    page: result.page + 1,
                  })}
                  aria-label="Next page"
                >
                  <span>Next</span>
                  <ChevronRightIcon aria-hidden="true" className="size-3.5" />
                </Link>
              </GmActionButton>
            ) : (
              <GmActionButton
                type="button"
                variant="blue"
                size="xs"
                aria-label="Next page"
                onClick={() => goTo(result.page + 1)}
              >
                <span>Next</span>
                <ChevronRightIcon aria-hidden="true" className="size-3.5" />
              </GmActionButton>
            )
          ) : (
            <GmActionButton
              type="button"
              variant="blue"
              size="xs"
              disabled
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRightIcon aria-hidden="true" className="size-3.5" />
            </GmActionButton>
          )}
        </div>
      </nav>
    </GamePanel>
  );
}

export interface CodexBoardProps {
  result: CodexQueryResult;
  mode?: "url" | "local";
  onNavigate?: (next: CodexNavigationParams) => void;
  onUiSound?: (key: UiSoundKey) => void;
  /** Optional header slot rendered inside the top wood-table frame (used by modal or web page). */
  header?: React.ReactNode;
}

/**
 * Shared Tiny Swords Master-Detail Codex panel used identically on `/codex`
 * and inside the in-game Codex modal.
 */
export function CodexBoard({
  result,
  mode = "url",
  onNavigate,
  onUiSound,
  header,
}: CodexBoardProps) {
  const [selectedSlug, setSelectedSlug] = React.useState<string | null>(null);
  const detailAsideRef = React.useRef<HTMLElement | null>(null);

  const handleSelectEntry = (slug: string) => {
    onUiSound?.("ui-interact");
    setSelectedSlug(slug);
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 767.98px)").matches
    ) {
      const target = detailAsideRef.current;
      if (target && typeof target.scrollIntoView === "function") {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  const selectedMonster =
    result.tab === "monsters"
      ? (result.monsters.find((m) => m.slug === selectedSlug) ??
        result.monsters[0] ??
        null)
      : null;

  const selectedItem =
    result.tab === "items"
      ? (result.items.find((item) => item.slug === selectedSlug) ??
        result.items[0] ??
        null)
      : null;

  return (
    <GamePanel
      variant="wood-table"
      scale="md"
      className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.85)]"
    >
      <div className="space-y-4 [@media(max-height:500px)]:space-y-2.5">
        {header}

        <CodexFilterBar
          tab={result.tab}
          q={result.q}
          category={result.category}
          tabCounts={result.tabCounts}
          mode={mode}
          onNavigate={onNavigate}
          onUiSound={onUiSound}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#fff8ea] [text-shadow:0_2px_0_rgba(16,12,22,0.85)] sm:text-lg">
            {result.tab === "monsters" ? (
              <>
                <SkullIcon
                  aria-hidden="true"
                  className="size-5 text-amber-300"
                />
                <span>Monsters &amp; Bosses</span>
              </>
            ) : (
              <>
                <SparklesIcon
                  aria-hidden="true"
                  className="size-5 text-amber-300"
                />
                <span>Items &amp; Equipment</span>
              </>
            )}
          </h2>
        </div>

        {result.totalCount === 0 ? (
          <GamePanel variant="regular-paper" scale="sm" className="w-full">
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <BookOpenIcon
                aria-hidden="true"
                className="size-8 text-[#6e4a1e]"
              />
              <div className="space-y-1">
                <p className="font-bold text-[#221409]">
                  No matching entries found
                </p>
                <p className="text-sm text-[#4f3416]">
                  Try changing your search keyword or selecting another category.
                </p>
              </div>
              {mode === "url" ? (
                <GmActionButton asChild variant="blue" size="sm">
                  <Link href={buildCodexHref({ tab: result.tab })}>
                    Reset Filters
                  </Link>
                </GmActionButton>
              ) : (
                <GmActionButton
                  type="button"
                  variant="blue"
                  size="sm"
                  onClick={() => {
                    onUiSound?.("ui-interact");
                    onNavigate?.({
                      tab: result.tab,
                      q: "",
                      category: "ALL",
                      page: 1,
                    });
                  }}
                >
                  Reset Filters
                </GmActionButton>
              )}
            </div>
          </GamePanel>
        ) : (
          <div className="grid gap-4 md:grid-cols-[0.95fr_1.05fr] [@media(max-height:500px)]:gap-2.5">
            {/* Left: Paginated Monster / Item list */}
            <ul
              aria-label={
                result.tab === "monsters"
                  ? "Codex monster list"
                  : "Codex item list"
              }
              className="space-y-2"
            >
              {result.tab === "monsters"
                ? result.monsters.map((monster) => {
                    const isSelected = selectedMonster?.slug === monster.slug;
                    return (
                      <li key={monster.id}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleSelectEntry(monster.slug)}
                          className="ts-cursor-pointer w-full rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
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
                                  resolveSprite(
                                    monster.spriteKey,
                                    "monster-spider",
                                  ),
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
                                {MONSTER_CATEGORY_LABELS[monster.category]} •
                                Lv.{monster.level}
                              </p>
                            </div>
                          </GamePanel>
                        </button>
                      </li>
                    );
                  })
                : result.items.map((item) => {
                    const isSelected = selectedItem?.slug === item.slug;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleSelectEntry(item.slug)}
                          className="ts-cursor-pointer w-full rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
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
                                  resolveSprite(
                                    item.iconKey,
                                    "item-rusty-sword",
                                  ),
                                )}
                                alt={item.name}
                                width={32}
                                height={32}
                                className="pixel-art size-8 object-contain"
                              />
                            </GameSlotFrame>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-bold text-[#221409]">
                                  {item.name}
                                </span>
                                {item.isStoryProtected && (
                                  <GameRibbonTitle
                                    color="purple"
                                    size="tag"
                                    as="span"
                                    className="min-h-5 text-[10px]"
                                  >
                                    STORY
                                  </GameRibbonTitle>
                                )}
                              </div>
                              <p className="text-xs text-[#5a3b1a]">
                                {ITEM_TYPE_LABELS[item.type]} •{" "}
                                {item.buyPrice > 0
                                  ? `${item.buyPrice} Coin`
                                  : "Not for sale"}
                              </p>
                            </div>
                          </GamePanel>
                        </button>
                      </li>
                    );
                  })}
            </ul>

            {/* Right: Selected entry Lore & Stats inside SpecialPaper */}
            {result.tab === "monsters" && selectedMonster ? (
              <aside
                ref={detailAsideRef}
                aria-label="Monster details"
                aria-live="polite"
                className="scroll-mt-4"
              >
                <MonsterDetailCard monster={selectedMonster} />
              </aside>
            ) : result.tab === "items" && selectedItem ? (
              <aside
                ref={detailAsideRef}
                aria-label="Item details"
                aria-live="polite"
                className="scroll-mt-4"
              >
                <ItemDetailCard item={selectedItem} />
              </aside>
            ) : null}
          </div>
        )}

        <CodexPaginationBar
          result={result}
          mode={mode}
          onNavigate={onNavigate}
          onUiSound={onUiSound}
        />
      </div>
    </GamePanel>
  );
}
