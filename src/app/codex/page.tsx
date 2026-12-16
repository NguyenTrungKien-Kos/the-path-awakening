import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { BookOpenIcon, SwordsIcon } from "lucide-react";
import { CodexBoard } from "@/components/codex/codex-board";
import { GmActionButton } from "@/components/gm/gm-ui";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { SiteHeader } from "@/components/layout/site-header";
import { GamePanel, GameRibbonTitle } from "@/components/ui/tiny-swords";
import { queryCodexEntries } from "@/lib/queries/codex-queries";
import {
  parseCodexSearchParams,
  type RawSearchParams,
} from "@/lib/validations/search-params";

export const metadata: Metadata = {
  title: "World Codex",
  description:
    "Browse the Bestiary and Item Catalog in the world of Shivering Candle — The Path Awakening.",
};

function CodexPageHeader() {
  return (
    <div className="flex flex-col gap-4 border-b border-[#d4aa5d]/30 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        <GameRibbonTitle color="purple" size="tag" as="span">
          <BookOpenIcon aria-hidden="true" className="mr-1.5 size-3.5" />
          <span>Codex · Shivering Candle</span>
        </GameRibbonTitle>
        <h1 className="text-2xl font-bold tracking-tight text-[#fff8ea] [text-shadow:0_2px_0_rgba(16,12,22,0.85)] sm:text-3xl">
          World Encyclopedia (Codex)
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#e5d5b5] sm:text-base">
          Browse monster stats, Bosses, gear, potions, and crystals in the
          world of{" "}
          <strong className="text-[#fff8ea]">The Path Awakening</strong>. All
          Game Master updates sync directly from the database.
        </p>
      </div>

      <GmActionButton asChild variant="blue" size="sm" className="w-fit shrink-0">
        <Link href="/saves">
          <SwordsIcon aria-hidden="true" className="size-3.5" />
          <span>Go to Save Slots</span>
        </Link>
      </GmActionButton>
    </div>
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

  return (
    <CodexBoard
      result={result}
      mode="url"
      header={<CodexPageHeader />}
    />
  );
}

function CodexSkeleton() {
  return (
    <GamePanel variant="wood-table" scale="md" className="w-full" aria-busy="true">
      <div className="space-y-4">
        <CodexPageHeader />
        <div className="h-32 animate-pulse rounded-lg border-2 border-[#c8a156]/30 bg-[#2a1c12]/70" />
        <div className="grid gap-4 md:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-2">
            {[1, 2, 3, 4].map((index) => (
              <div
                key={index}
                className="h-16 animate-pulse rounded-lg border-2 border-[#c8a156]/25 bg-[#2a1c12]/60"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-lg border-2 border-[#c8a156]/25 bg-[#2a1c12]/60" />
        </div>
      </div>
    </GamePanel>
  );
}

export default function CodexPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  return (
    <GameViewportStage>
      <SiteHeader exitMode="codex-exit" />

      <main className="min-h-0 flex-1 overflow-y-auto bg-[radial-gradient(circle_at_top,#2a1c12_0%,#150e09_58%,#0b0805_100%)] px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          <Suspense fallback={<CodexSkeleton />}>
            <CodexContent searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </GameViewportStage>
  );
}
