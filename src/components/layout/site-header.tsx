import { Suspense } from "react";
import Link from "next/link";
import { BookOpenIcon, FlameIcon, ShieldIcon, SwordsIcon } from "lucide-react";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/dal";

async function HeaderSessionActions() {
  let session: Awaited<ReturnType<typeof getSession>> = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }

  if (!session?.user) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">Đăng nhập</Link>
        </Button>
        <Button asChild size="sm">
          <Link href="/register">Đăng ký</Link>
        </Button>
      </div>
    );
  }

  const isGameMaster = session.user.role === "GAME_MASTER";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="hidden items-center gap-2 sm:flex">
        <Badge variant={isGameMaster ? "phantomite" : "secondary"}>
          {isGameMaster ? "Game Master" : "Player"}
        </Badge>
        <span className="max-w-36 truncate text-xs text-muted-foreground">
          {session.user.name || session.user.email}
        </span>
      </div>

      {isGameMaster && (
        <Button asChild variant="secondary" size="sm">
          <Link href="/gm">
            <ShieldIcon aria-hidden="true" />
            <span>GM Console</span>
          </Link>
        </Button>
      )}

      <Button asChild size="sm">
        <Link href="/saves">
          <SwordsIcon aria-hidden="true" />
          <span>Save Slots</span>
        </Link>
      </Button>

      <SignOutButton />
    </div>
  );
}

function HeaderSessionFallback() {
  return (
    <div className="flex items-center gap-2" aria-hidden="true">
      <div className="h-7 w-20 rounded-md bg-muted/70" />
      <div className="h-7 w-20 rounded-md bg-muted/70" />
    </div>
  );
}

/** Shared Dark Fantasy top navigation bar for public and authenticated pages. */
export function SiteHeader() {
  return (
    <header className="z-40 shrink-0 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-5">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-foreground transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="flex size-8 items-center justify-center rounded-lg border border-primary/40 bg-primary/15 text-primary">
              <FlameIcon aria-hidden="true" className="size-4" />
            </span>
            <span className="text-sm sm:text-base">The Path Awakening</span>
          </Link>

          <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 sm:flex">
            <Button asChild variant="ghost" size="sm">
              <Link href="/">Trang chủ</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/codex">
                <BookOpenIcon aria-hidden="true" />
                <span>Codex</span>
              </Link>
            </Button>
          </nav>
        </div>

        <Suspense fallback={<HeaderSessionFallback />}>
          <HeaderSessionActions />
        </Suspense>
      </div>
    </header>
  );
}
