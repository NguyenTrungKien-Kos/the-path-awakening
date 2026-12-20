"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RotateCcwIcon, SearchIcon } from "lucide-react";
import {
  GM_PARCHMENT_INPUT_CLASS,
  GM_PARCHMENT_LABEL_CLASS,
  GM_PARCHMENT_SELECT_CONTENT_CLASS,
  GM_PARCHMENT_SELECT_ITEM_CLASS,
  GM_PARCHMENT_SELECT_TRIGGER_CLASS,
  GmActionButton,
} from "@/components/gm/gm-ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GamePanel, TINY_SWORDS_ICONS } from "@/components/ui/tiny-swords";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import { cn } from "@/lib/utils";
import {
  buildCodexHref,
  ITEM_TYPE_LABELS,
  ITEM_TYPES,
  MAX_SEARCH_QUERY_LENGTH,
  MONSTER_CATEGORIES,
  MONSTER_CATEGORY_LABELS,
  type CodexTab,
  type ParsedCodexSearchParams,
} from "@/lib/validations/search-params";

export interface CodexNavigationParams {
  tab?: CodexTab;
  q?: string;
  category?: string;
  page?: number;
}

export interface CodexFilterBarProps {
  tab: CodexTab;
  q: string;
  category: ParsedCodexSearchParams["category"];
  tabCounts: {
    monsters: number;
    items: number;
  };
  /** `"url"` syncs via Next.js router/searchParams (`/codex`), `"local"` invokes `onNavigate` in-memory. */
  mode?: "url" | "local";
  onNavigate?: (next: CodexNavigationParams) => void;
}

interface CodexFilterBarViewProps extends CodexFilterBarProps {
  mode: "url" | "local";
  isPending: boolean;
  onDispatchNavigate: (next: CodexNavigationParams) => void;
}

function CodexFilterBarView({
  tab,
  q,
  category,
  tabCounts,
  mode,
  isPending,
  onDispatchNavigate,
}: CodexFilterBarViewProps) {
  const [draftQuery, setDraftQuery] = React.useState<string | null>(null);
  const [prevQ, setPrevQ] = React.useState(q);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  if (q !== prevQ) {
    setPrevQ(q);
    if (
      draftQuery === null ||
      q === "" ||
      q === draftQuery ||
      draftQuery === prevQ
    ) {
      setDraftQuery(null);
    }
  }

  const searchInput = draftQuery ?? q;

  React.useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setDraftQuery(nextValue);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      onDispatchNavigate({
        tab,
        q: nextValue,
        category,
        page: 1,
      });
    }, 320);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    onDispatchNavigate({
      tab,
      q: searchInput,
      category,
      page: 1,
    });
  };

  const handleCategoryChange = (nextCategory: string) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    onDispatchNavigate({
      tab,
      q: searchInput,
      category: nextCategory,
      page: 1,
    });
  };

  const handleReset = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    setDraftQuery(null);
    if (mode === "local") {
      onDispatchNavigate({ tab, q: "", category: "ALL", page: 1 });
    }
  };

  const categoryOptions =
    tab === "monsters"
      ? MONSTER_CATEGORIES.map((value) => ({
          value,
          label: MONSTER_CATEGORY_LABELS[value],
        }))
      : ITEM_TYPES.map((value) => ({
          value,
          label: ITEM_TYPE_LABELS[value],
        }));

  const hasActiveFilter = q.trim().length > 0 || category !== "ALL";

  const tabButtonClass = (isActive: boolean) =>
    cn(
      "ts-cursor-pointer inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md border-2 px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-[#1f568d] focus-visible:outline-none sm:gap-2 sm:px-3 sm:text-sm",
      isActive
        ? "border-[#5e3a16] bg-[#fff8e6] text-[#221409] shadow-[0_2px_0_rgba(94,58,22,0.35)]"
        : "border-[#8a6030]/45 bg-[#dfc89a]/75 text-[#4a2f14] hover:border-[#6e4a1e] hover:bg-[#f2e2be] hover:text-[#221409]",
    );

  const countPillClass = (isActive: boolean, activeTone: "red" | "blue") =>
    cn(
      "rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none",
      isActive
        ? activeTone === "red"
          ? "border-[#7d1f1f] bg-[#a32e2e] text-[#fff8ea]"
          : "border-[#1b4673] bg-[#245c96] text-[#fff8ea]"
        : "border-[#6e4a1e]/60 bg-[#2b1c11] text-[#f5e7ca]",
    );

  return (
    <GamePanel variant="banner" scale="sm" className="ts-mobile-frame w-full">
      <section aria-label="Codex search and filters" className="space-y-4">
        {/* Tab navigation synced via URL searchParams or local state */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#6e4a1e]/30 pb-3">
          <nav
            aria-label="Select Codex category"
            className="grid w-full grid-cols-2 gap-2 sm:inline-flex sm:w-auto sm:flex-wrap"
          >
            {mode === "url" ? (
              <>
                <Link
                  href={buildCodexHref({ tab: "monsters", q: searchInput })}
                  aria-current={tab === "monsters" ? "page" : undefined}
                  className={tabButtonClass(tab === "monsters")}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getSpriteSrc("monster-green-slime")}
                    alt=""
                    aria-hidden="true"
                    width={18}
                    height={18}
                    className="pixel-art size-4.5 shrink-0 object-contain"
                  />
                  <span>Monsters</span>{" "}
                  <span className={countPillClass(tab === "monsters", "red")}>
                    {tabCounts.monsters}
                  </span>
                </Link>

                <Link
                  href={buildCodexHref({ tab: "items", q: searchInput })}
                  aria-current={tab === "items" ? "page" : undefined}
                  className={tabButtonClass(tab === "items")}
                >
                  <span
                    aria-hidden="true"
                    className="ts-pixelated inline-block size-4 shrink-0 bg-contain bg-center bg-no-repeat"
                    style={{
                      backgroundImage: `url(${TINY_SWORDS_ICONS.sword})`,
                    }}
                  />
                  <span>Items</span>{" "}
                  <span className={countPillClass(tab === "items", "blue")}>
                    {tabCounts.items}
                  </span>
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  aria-pressed={tab === "monsters"}
                  onClick={() => {
                    if (debounceRef.current) {
                      clearTimeout(debounceRef.current);
                    }
                    onDispatchNavigate({
                      tab: "monsters",
                      q: searchInput,
                      category: "ALL",
                      page: 1,
                    });
                  }}
                  className={tabButtonClass(tab === "monsters")}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getSpriteSrc("monster-green-slime")}
                    alt=""
                    aria-hidden="true"
                    width={18}
                    height={18}
                    className="pixel-art size-4.5 shrink-0 object-contain"
                  />
                  <span>Monsters</span>{" "}
                  <span className={countPillClass(tab === "monsters", "red")}>
                    {tabCounts.monsters}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={tab === "items"}
                  onClick={() => {
                    if (debounceRef.current) {
                      clearTimeout(debounceRef.current);
                    }
                    onDispatchNavigate({
                      tab: "items",
                      q: searchInput,
                      category: "ALL",
                      page: 1,
                    });
                  }}
                  className={tabButtonClass(tab === "items")}
                >
                  <span
                    aria-hidden="true"
                    className="ts-pixelated inline-block size-4 shrink-0 bg-contain bg-center bg-no-repeat"
                    style={{
                      backgroundImage: `url(${TINY_SWORDS_ICONS.sword})`,
                    }}
                  />
                  <span>Items</span>{" "}
                  <span className={countPillClass(tab === "items", "blue")}>
                    {tabCounts.items}
                  </span>
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Search & Category filter form */}
        <form
          action={mode === "url" ? "/codex" : undefined}
          method={mode === "url" ? "get" : undefined}
          onSubmit={handleSubmit}
          className="no-scrollbar flex flex-nowrap items-end gap-2 overflow-x-auto pb-0.5 md:grid md:grid-cols-[1fr_220px_auto] md:items-end md:gap-3 md:overflow-visible md:pb-0"
        >
          <input type="hidden" name="tab" value={tab} />
          {category !== "ALL" && (
            <input type="hidden" name="category" value={category} />
          )}

          <div className="flex min-w-44 shrink-0 flex-1 flex-col gap-1.5 md:min-w-0 md:flex-none">
            <Label
              htmlFor="codex-search"
              className={cn(GM_PARCHMENT_LABEL_CLASS, "whitespace-nowrap")}
            >
              Search by name or Lore
            </Label>
            <div className="relative">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e4a1e]"
              />
              <Input
                id="codex-search"
                name="q"
                type="search"
                value={searchInput}
                maxLength={MAX_SEARCH_QUERY_LENGTH}
                onChange={handleSearchChange}
                placeholder={
                  tab === "monsters"
                    ? "e.g. Slime, Goblin, Warlordz..."
                    : "e.g. Sword, Phantomite, Potion..."
                }
                className={cn(GM_PARCHMENT_INPUT_CLASS, "h-10 pl-9")}
              />
            </div>
          </div>

          <div className="flex w-40 shrink-0 flex-col gap-1.5 md:w-auto md:min-w-0">
            <Label
              htmlFor="codex-category"
              className={cn(GM_PARCHMENT_LABEL_CLASS, "whitespace-nowrap")}
            >
              {tab === "monsters" ? "Monster Category" : "Item Type"}
            </Label>
            <div>
              <Select value={category} onValueChange={handleCategoryChange}>
                <SelectTrigger
                  id="codex-category"
                  className={cn(
                    GM_PARCHMENT_SELECT_TRIGGER_CLASS,
                    "data-[size=default]:h-10",
                  )}
                >
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent className={GM_PARCHMENT_SELECT_CONTENT_CLASS}>
                  <SelectItem
                    value="ALL"
                    className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                  >
                    All Categories
                  </SelectItem>
                  {categoryOptions.map((option) => (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                      className={GM_PARCHMENT_SELECT_ITEM_CLASS}
                    >
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex shrink-0 flex-nowrap items-center gap-2">
            <GmActionButton
              type="submit"
              variant="blue"
              size="sm"
              className="h-10 min-h-10 shrink-0 justify-center whitespace-nowrap"
              disabled={isPending}
            >
              <SearchIcon aria-hidden="true" className="size-3.5" />
              <span>Search</span>
            </GmActionButton>

            {hasActiveFilter &&
              (mode === "url" ? (
                <GmActionButton
                  asChild
                  variant="red"
                  size="sm"
                  className="h-10 min-h-10 shrink-0 justify-center whitespace-nowrap"
                >
                  <Link href={buildCodexHref({ tab })} onClick={handleReset}>
                    <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                    <span>Clear Filters</span>
                  </Link>
                </GmActionButton>
              ) : (
                <GmActionButton
                  type="button"
                  variant="red"
                  size="sm"
                  className="h-10 min-h-10 shrink-0 justify-center whitespace-nowrap"
                  onClick={handleReset}
                >
                  <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                  <span>Clear Filters</span>
                </GmActionButton>
              ))}
          </div>
        </form>
      </section>
    </GamePanel>
  );
}

function UrlCodexFilterBar(props: CodexFilterBarProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const handleDispatchNavigate = React.useCallback(
    (next: CodexNavigationParams) => {
      const href = buildCodexHref(next);
      startTransition(() => {
        router.push(href, { scroll: false });
      });
    },
    [router],
  );

  return (
    <CodexFilterBarView
      {...props}
      mode="url"
      isPending={isPending}
      onDispatchNavigate={handleDispatchNavigate}
    />
  );
}

export function CodexFilterBar({
  mode = "url",
  onNavigate,
  ...rest
}: CodexFilterBarProps) {
  if (mode === "local") {
    return (
      <CodexFilterBarView
        {...rest}
        mode="local"
        onNavigate={onNavigate}
        isPending={false}
        onDispatchNavigate={(next) => onNavigate?.(next)}
      />
    );
  }

  return <UrlCodexFilterBar {...rest} mode="url" onNavigate={onNavigate} />;
}
