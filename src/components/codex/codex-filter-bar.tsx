"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PackageIcon,
  RotateCcwIcon,
  SearchIcon,
  SkullIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

export interface CodexFilterBarProps {
  tab: CodexTab;
  q: string;
  category: ParsedCodexSearchParams["category"];
  totalCount: number;
  tabCounts: {
    monsters: number;
    items: number;
  };
}

export function CodexFilterBar({
  tab,
  q,
  category,
  totalCount,
  tabCounts,
}: CodexFilterBarProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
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

  const navigateWithParams = React.useCallback(
    (next: {
      tab?: CodexTab;
      q?: string;
      category?: string;
      page?: number;
    }) => {
      const href = buildCodexHref(next);
      startTransition(() => {
        router.push(href, { scroll: false });
      });
    },
    [router],
  );

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setDraftQuery(nextValue);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      navigateWithParams({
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
    navigateWithParams({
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
    navigateWithParams({
      tab,
      q: searchInput,
      category: nextCategory,
      page: 1,
    });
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

  return (
    <section
      aria-label="Bộ lọc và tìm kiếm Codex"
      className="space-y-4 rounded-xl border border-border bg-card/85 p-4 sm:p-5"
    >
      {/* Tab navigation synced via URL searchParams */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <nav
          aria-label="Chọn danh mục Codex"
          className="inline-flex flex-wrap gap-2 rounded-lg border border-border bg-muted/70 p-1"
        >
          <Link
            href={buildCodexHref({ tab: "monsters", q: searchInput })}
            aria-current={tab === "monsters" ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              tab === "monsters"
                ? "bg-card text-foreground shadow-xs ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <SkullIcon aria-hidden="true" className="size-4 text-flamus" />
            <span>Quái vật (Bestiary)</span>
            <Badge variant="secondary" className="font-mono text-[11px]">
              {tabCounts.monsters}
            </Badge>
          </Link>

          <Link
            href={buildCodexHref({ tab: "items", q: searchInput })}
            aria-current={tab === "items" ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              tab === "items"
                ? "bg-card text-foreground shadow-xs ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <PackageIcon aria-hidden="true" className="size-4 text-primary" />
            <span>Vật phẩm (Items)</span>
            <Badge variant="secondary" className="font-mono text-[11px]">
              {tabCounts.items}
            </Badge>
          </Link>
        </nav>

        <p
          aria-live="polite"
          className="font-mono text-xs text-muted-foreground"
        >
          {isPending ? "Đang cập nhật..." : `${totalCount} kết quả phù hợp`}
        </p>
      </div>

      {/* Search & Category filter form */}
      <form
        action="/codex"
        method="get"
        onSubmit={handleSubmit}
        className="grid gap-4 md:grid-cols-[1fr_240px_auto] md:items-end"
      >
        <input type="hidden" name="tab" value={tab} />
        {category !== "ALL" && (
          <input type="hidden" name="category" value={category} />
        )}

        <div className="space-y-2">
          <Label htmlFor="codex-search">Tìm kiếm theo tên hoặc Lore</Label>
          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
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
                  ? "Ví dụ: Slime, Goblin, Warlordz..."
                  : "Ví dụ: Kiếm, Phantomite, Thuốc..."
              }
              className="pl-9"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="codex-category">
            {tab === "monsters" ? "Phân loại quái vật" : "Loại vật phẩm"}
          </Label>
          <Select value={category} onValueChange={handleCategoryChange}>
            <SelectTrigger id="codex-category" className="w-full">
              <SelectValue placeholder="Tất cả phân loại" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả phân loại</SelectItem>
              {categoryOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={isPending}>
            <SearchIcon aria-hidden="true" />
            <span>Tìm kiếm</span>
          </Button>

          {hasActiveFilter && (
            <Button asChild variant="outline">
              <Link
                href={buildCodexHref({ tab })}
                onClick={() => {
                  if (debounceRef.current) {
                    clearTimeout(debounceRef.current);
                  }
                  setDraftQuery(null);
                }}
              >
                <RotateCcwIcon aria-hidden="true" />
                <span>Xóa bộ lọc</span>
              </Link>
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
