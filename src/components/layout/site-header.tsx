import { Suspense } from "react";
import Link from "next/link";
import { BookOpenIcon, SwordsIcon } from "lucide-react";
import { GmThemeToggle } from "@/components/gm/gm-theme";
import {
  GM_HEADER_LINK_CLASS,
  GmActionButton,
} from "@/components/gm/gm-ui";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { SiteHeaderShell } from "@/components/layout/site-header-shell";
import {
  GameButton,
  TINY_SWORDS_ICONS,
} from "@/components/ui/tiny-swords";
import { getSession } from "@/lib/dal";

export type SiteHeaderExitMode = "sign-out" | "codex-exit";

function CodexExitButton({ href, label }: { href: string; label: string }) {
  return (
    <GameButton asChild variant="red" size="small" shape="square">
      <Link href={href} aria-label={label} title={label}>
        <span
          aria-hidden="true"
          className="ts-pixelated inline-block size-5 shrink-0 bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${TINY_SWORDS_ICONS.exit})` }}
        />
      </Link>
    </GameButton>
  );
}

export async function HeaderSessionActions({
  exitMode = "sign-out",
}: {
  exitMode?: SiteHeaderExitMode;
}) {
  let session: Awaited<ReturnType<typeof getSession>> = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }

  if (!session?.user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login" className={GM_HEADER_LINK_CLASS}>
          Login
        </Link>
        <GmActionButton asChild variant="blue" size="sm">
          <Link href="/register">Register</Link>
        </GmActionButton>
        {exitMode === "codex-exit" && (
          <CodexExitButton href="/" label="Exit Codex" />
        )}
      </div>
    );
  }

  const isGameMaster = session.user.role === "GAME_MASTER";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <GmActionButton asChild variant="blue" size="sm">
        <Link href="/saves">
          <SwordsIcon aria-hidden="true" className="size-3.5" />
          <span>Save Slots</span>
        </Link>
      </GmActionButton>

      {exitMode === "codex-exit" ? (
        <CodexExitButton
          href={isGameMaster ? "/gm" : "/saves"}
          label={
            isGameMaster
              ? "Exit Codex to GM Console"
              : "Exit Codex to Save Slots"
          }
        />
      ) : (
        <SignOutButton />
      )}
    </div>
  );
}

function HeaderSessionFallback() {
  return (
    <div className="flex items-center gap-2" aria-hidden="true">
      <div className="h-9 w-24 animate-pulse rounded-md border-2 border-[#7b522a]/50 bg-[#26180f]/80 group-data-[gm-theme=light]/header:border-[#8b5e2b]/50 group-data-[gm-theme=light]/header:bg-[#e4cea1]/80" />
      <div className="h-9 w-24 animate-pulse rounded-md border-2 border-[#7b522a]/50 bg-[#26180f]/80 group-data-[gm-theme=light]/header:border-[#8b5e2b]/50 group-data-[gm-theme=light]/header:bg-[#e4cea1]/80" />
    </div>
  );
}

/** Shared Tiny Swords top navigation bar; adapts to Light/Dark when mounted inside `/gm`. */
export function SiteHeader({
  exitMode = "sign-out",
}: {
  exitMode?: SiteHeaderExitMode;
}) {
  return (
    <SiteHeaderShell>
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="ts-cursor-pointer flex items-center gap-2.5 rounded-md font-bold tracking-wide text-[#fff8ea] [text-shadow:0_2px_0_rgba(16,12,22,0.85)] transition-colors hover:text-[#ffe399] focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none group-data-[gm-theme=light]/header:text-[#2d1b0e] group-data-[gm-theme=light]/header:[text-shadow:none] group-data-[gm-theme=light]/header:hover:text-[#7c4c12]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md border-2 border-[#d4a64c]/85 bg-[#1f140c] shadow-[inset_0_1px_0_rgba(255,248,234,0.22),0_2px_0_#0f0905] group-data-[gm-theme=light]/header:border-[#8b5e2b] group-data-[gm-theme=light]/header:bg-[#fff8e6] group-data-[gm-theme=light]/header:shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_0_#8b5e2b]">
              <span
                aria-hidden="true"
                className="ts-pixelated inline-block size-5 bg-contain bg-center bg-no-repeat"
                style={{ backgroundImage: `url(${TINY_SWORDS_ICONS.sword})` }}
              />
            </span>
            <span className="text-sm sm:text-base">The Path Awakening</span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-2 sm:flex"
          >
            <Link href="/codex" className={GM_HEADER_LINK_CLASS}>
              <BookOpenIcon
                aria-hidden="true"
                className="size-3.5 text-[#f0d28b] group-data-[gm-theme=light]/header:text-[#7a4f1d]"
              />
              <span>Codex</span>
            </Link>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GmThemeToggle />

          <Suspense fallback={<HeaderSessionFallback />}>
            <HeaderSessionActions exitMode={exitMode} />
          </Suspense>
        </div>
      </div>
    </SiteHeaderShell>
  );
}
