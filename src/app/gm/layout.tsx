import { Suspense } from "react";
import Link from "next/link";
import { ShieldIcon, SwordsIcon } from "lucide-react";
import { GmNav } from "@/components/gm/gm-nav";
import { SiteHeader } from "@/components/layout/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireGameMaster } from "@/lib/dal";

async function GmShellGuard({ children }: { children: React.ReactNode }) {
  const gmUser = await requireGameMaster({ redirectTo: "/saves" });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="phantomite" className="gap-1.5 px-2.5 py-0.5">
              <ShieldIcon aria-hidden="true" className="size-3.5" />
              <span>Game Master Console</span>
            </Badge>
            <span className="text-xs text-muted-foreground">
              Đang quản trị với quyền{" "}
              <strong className="text-foreground">
                {gmUser.name || gmUser.email}
              </strong>
            </span>
          </div>

          <Button asChild variant="outline" size="sm">
            <Link href="/saves">
              <SwordsIcon aria-hidden="true" />
              <span>Vào Save Slots để Test Game</span>
            </Link>
          </Button>
        </div>

        <GmNav />
      </div>

      <main className="flex-1">{children}</main>
    </div>
  );
}

function GmLayoutSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6"
      aria-busy="true"
    >
      <div className="h-24 animate-pulse rounded-xl border border-border bg-card/60" />
      <div className="h-96 animate-pulse rounded-xl border border-border bg-card/60" />
    </div>
  );
}

export default function GmLayout({ children }: LayoutProps<"/gm">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background text-foreground">
      <SiteHeader />

      <Suspense fallback={<GmLayoutSkeleton />}>
        <GmShellGuard>{children}</GmShellGuard>
      </Suspense>
    </div>
  );
}
