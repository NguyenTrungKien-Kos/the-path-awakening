import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CoinsIcon,
  HeartIcon,
  MapPinIcon,
  ShieldIcon,
  SkullIcon,
  SparklesIcon,
  SwordIcon,
  SwordsIcon,
} from "lucide-react";
import { CodexFilterBar } from "@/components/codex/codex-filter-bar";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { SiteHeader } from "@/components/layout/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isValidSpriteKey, type SpriteKey } from "@/lib/game/assets/manifest";
import { getSpriteSrc } from "@/lib/game/assets/sprite-loader";
import {
  queryCodexEntries,
  type CodexItemRecord,
  type CodexMonsterRecord,
} from "@/lib/queries/codex-queries";
import { cn } from "@/lib/utils";
import { formatMapDisplayName } from "@/lib/validations/save";
import {
  buildCodexHref,
  buildPaginationWindow,
  ITEM_TYPE_LABELS,
  MONSTER_CATEGORY_LABELS,
  parseCodexSearchParams,
  type RawSearchParams,
} from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "Codex Thế Giới",
  description:
    "Tra cứu Sổ Tay Quái Vật (Bestiary) và Kho Vật Phẩm (Items) trong thế giới Shivering Candle — The Path Awakening.",
};

const NPC_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  elder: "Già Làng",
  luna: "Luna",
  bloomer: "Thầy thuốc Bloomer",
  gareth: "Lính gác Gareth",
  orin: "Thợ rèn Orin",
};

function resolveSprite(spriteKey: string, fallback: SpriteKey): SpriteKey {
  return isValidSpriteKey(spriteKey) ? spriteKey : fallback;
}

function MonsterCard({ monster }: { monster: CodexMonsterRecord }) {
  const spriteKey = resolveSprite(monster.spriteKey, "monster-shadow-wolf");

  return (
    <Card
      className={cn(
        "flex h-full flex-col justify-between transition-colors hover:border-primary/45",
        monster.isBoss && "border-destructive/40",
      )}
    >
      <CardHeader className="gap-3">
        <div className="flex items-start gap-3">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-background/85 p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getSpriteSrc(spriteKey)}
              alt={monster.name}
              width={48}
              height={48}
              className="pixel-art size-11 object-contain"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <CardTitle className="text-base">{monster.name}</CardTitle>
              {monster.isBoss && (
                <Badge variant="destructive" className="px-2 py-0 text-[11px]">
                  BOSS
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[11px]">
                {MONSTER_CATEGORY_LABELS[monster.category]}
              </Badge>
              <Badge variant="secondary" className="font-mono text-[11px]">
                Lv.{monster.level}
              </Badge>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <MapPinIcon aria-hidden="true" className="size-3.5 text-primary" />
                {formatMapDisplayName(monster.habitatMap)}
              </span>
            </div>
          </div>
        </div>

        <CardDescription className="leading-relaxed text-muted-foreground">
          {monster.lore}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 border-t border-border/70 pt-4">
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-muted-foreground">
              <HeartIcon aria-hidden="true" className="size-3 text-destructive" />
              <span>HP</span>
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-foreground">
              {monster.maxHp}
            </dd>
          </div>

          <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-muted-foreground">
              <SwordIcon aria-hidden="true" className="size-3 text-flamus" />
              <span>ATK</span>
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-foreground">
              {monster.atk}
            </dd>
          </div>

          <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-muted-foreground">
              <ShieldIcon aria-hidden="true" className="size-3 text-aquamus" />
              <span>DEF</span>
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-foreground">
              {monster.def}
            </dd>
          </div>

          <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
            <dt className="text-muted-foreground">EXP thưởng</dt>
            <dd className="mt-0.5 font-mono font-semibold text-bloomus">
              +{monster.expReward}
            </dd>
          </div>

          <div className="col-span-2 rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2 sm:col-span-2">
            <dt className="flex items-center gap-1 text-muted-foreground">
              <CoinsIcon aria-hidden="true" className="size-3 text-primary" />
              <span>Coin rơi</span>
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-primary">
              {monster.coinMin} – {monster.coinMax} Coin
            </dd>
          </div>
        </dl>

        {monster.dropItemSlug && (
          <p className="text-xs text-muted-foreground">
            Vật phẩm rơi:{" "}
            <span className="font-mono text-foreground">
              {monster.dropItemSlug}
            </span>{" "}
            ({Math.round(monster.dropChance * 100)}%)
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function ItemCard({ item }: { item: CodexItemRecord }) {
  const spriteKey = resolveSprite(item.iconKey, "item-rusty-sword");
  const statEntries: Array<{ label: string; value: string; toneClass: string }> =
    [];

  if (item.atkBonus > 0) {
    statEntries.push({
      label: "ATK",
      value: `+${item.atkBonus}`,
      toneClass: "text-flamus",
    });
  }
  if (item.defBonus > 0) {
    statEntries.push({
      label: "DEF",
      value: `+${item.defBonus}`,
      toneClass: "text-aquamus",
    });
  }
  if (item.hpRestore > 0) {
    statEntries.push({
      label: "Hồi HP",
      value: `+${item.hpRestore}`,
      toneClass: "text-bloomus",
    });
  }
  if (item.manaRestore > 0) {
    statEntries.push({
      label: "Hồi MN",
      value: `+${item.manaRestore}`,
      toneClass: "text-aquamus",
    });
  }

  return (
    <Card className="flex h-full flex-col justify-between transition-colors hover:border-primary/45">
      <CardHeader className="gap-3">
        <div className="flex items-start gap-3">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-background/85 p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getSpriteSrc(spriteKey)}
              alt={item.name}
              width={40}
              height={40}
              className="pixel-art size-10 object-contain"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <CardTitle className="text-base">{item.name}</CardTitle>
              {item.isStoryProtected && (
                <Badge variant="phantomite" className="px-2 py-0 text-[11px]">
                  Cốt truyện
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[11px]">
                {ITEM_TYPE_LABELS[item.type]}
              </Badge>
              {item.isShopAvailable && item.shopNpcCode && (
                <Badge variant="secondary" className="text-[11px]">
                  Shop: {NPC_DISPLAY_NAMES[item.shopNpcCode] ?? item.shopNpcCode}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <CardDescription className="leading-relaxed text-muted-foreground">
          {item.lore}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 border-t border-border/70 pt-4">
        {statEntries.length > 0 && (
          <dl className="flex flex-wrap gap-2 text-xs">
            {statEntries.map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-1.5"
              >
                <dt className="inline text-muted-foreground">{stat.label}: </dt>
                <dd className={cn("inline font-mono font-semibold", stat.toneClass)}>
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
            <dt className="text-muted-foreground">Giá mua</dt>
            <dd className="mt-0.5 font-mono font-semibold text-primary">
              {item.buyPrice > 0 ? `${item.buyPrice} Coin` : "Không bán"}
            </dd>
          </div>
          <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2">
            <dt className="text-muted-foreground">Giá bán</dt>
            <dd className="mt-0.5 font-mono font-semibold text-foreground">
              {item.sellPrice > 0 ? `${item.sellPrice} Coin` : "Không bán"}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

function CodexPagination({
  tab,
  q,
  category,
  page,
  totalPages,
}: {
  tab: "monsters" | "items";
  q: string;
  category: string;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) {
    return null;
  }

  const pageNumbers = buildPaginationWindow(page, totalPages);

  return (
    <nav
      aria-label="Phân trang Codex"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/70 px-4 py-3"
    >
      <p className="font-mono text-xs text-muted-foreground">
        Trang {page} / {totalPages}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        {page > 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link
              href={buildCodexHref({ tab, q, category, page: page - 1 })}
              aria-label="Trang trước"
            >
              <ChevronLeftIcon aria-hidden="true" />
              <span>Trước</span>
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled aria-label="Trang trước">
            <ChevronLeftIcon aria-hidden="true" />
            <span>Trước</span>
          </Button>
        )}

        {pageNumbers.map((pageNumber) => {
          const isCurrent = pageNumber === page;
          return (
            <Button
              key={pageNumber}
              asChild
              variant={isCurrent ? "default" : "ghost"}
              size="sm"
              className="min-w-9 font-mono"
            >
              <Link
                href={buildCodexHref({ tab, q, category, page: pageNumber })}
                aria-current={isCurrent ? "page" : undefined}
                aria-label={`Trang ${pageNumber}`}
              >
                {pageNumber}
              </Link>
            </Button>
          );
        })}

        {page < totalPages ? (
          <Button asChild variant="outline" size="sm">
            <Link
              href={buildCodexHref({ tab, q, category, page: page + 1 })}
              aria-label="Trang sau"
            >
              <span>Sau</span>
              <ChevronRightIcon aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled aria-label="Trang sau">
            <span>Sau</span>
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        )}
      </div>
    </nav>
  );
}

async function CodexContent({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const rawSearchParams = await searchParams;
  const parsed = parseCodexSearchParams(rawSearchParams);
  const result = await queryCodexEntries(parsed);

  const rangeStart =
    result.totalCount === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const rangeEnd = Math.min(
    result.page * result.pageSize,
    result.totalCount,
  );

  return (
    <div className="space-y-6">
      <CodexFilterBar
        tab={result.tab}
        q={result.q}
        category={result.category}
        totalCount={result.totalCount}
        tabCounts={result.tabCounts}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          {result.tab === "monsters" ? (
            <>
              <SkullIcon aria-hidden="true" className="size-5 text-flamus" />
              <span>Danh sách Quái vật &amp; Boss</span>
            </>
          ) : (
            <>
              <SparklesIcon aria-hidden="true" className="size-5 text-primary" />
              <span>Danh sách Vật phẩm &amp; Trang bị</span>
            </>
          )}
        </h2>

        <p className="font-mono text-xs text-muted-foreground">
          {result.totalCount === 0
            ? "0 mục được hiển thị"
            : `Hiển thị ${rangeStart}–${rangeEnd} trên ${result.totalCount} mục`}
        </p>
      </div>

      {result.totalCount === 0 ? (
        <Card className="border-dashed bg-card/60">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <BookOpenIcon
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                Không tìm thấy dữ liệu phù hợp
              </p>
              <p className="text-sm text-muted-foreground">
                Hãy thử đổi từ khóa tìm kiếm hoặc chọn lại phân loại khác.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={buildCodexHref({ tab: result.tab })}>
                Đặt lại bộ lọc
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : result.tab === "monsters" ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {result.monsters.map((monster) => (
            <MonsterCard key={monster.id} monster={monster} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {result.items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <CodexPagination
        tab={result.tab}
        q={result.q}
        category={result.category}
        page={result.page}
        totalPages={result.totalPages}
      />
    </div>
  );
}

function CodexSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-36 animate-pulse rounded-xl border border-border bg-card/60" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((index) => (
          <div
            key={index}
            className="h-64 animate-pulse rounded-xl border border-border bg-card/60"
          />
        ))}
      </div>
    </div>
  );
}

export default function CodexPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  return (
    <GameViewportStage>
      <SiteHeader />

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          <div className="mb-6 flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <Badge variant="outline" className="w-fit font-mono text-primary">
                Codex · Shivering Candle
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">
                Từ Điển Thế Giới (Codex)
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Tra cứu thông số quái vật, Boss, trang bị, thuốc và tinh thể trong
                thế giới <strong className="text-foreground">The Path Awakening</strong>.
                Mọi thay đổi từ Game Master được đồng bộ trực tiếp từ cơ sở dữ liệu.
              </p>
            </div>

            <Button asChild size="sm" className="w-fit">
              <Link href="/saves">
                <SwordsIcon aria-hidden="true" />
                <span>Vào Save Slots</span>
              </Link>
            </Button>
          </div>

          <Suspense fallback={<CodexSkeleton />}>
            <CodexContent searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </GameViewportStage>
  );
}
