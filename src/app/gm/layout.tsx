import { Suspense } from "react";
import Link from "next/link";
import { ShieldIcon, SwordsIcon } from "lucide-react";
import { GmNav } from "@/components/gm/gm-nav";
import {
  GM_SKELETON_PANEL_CLASS,
  GmActionButton,
} from "@/components/gm/gm-ui";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { SiteHeader } from "@/components/layout/site-header";
import { GamePanel, GameRibbonTitle } from "@/components/ui/tiny-swords";
import { requireGameMaster } from "@/lib/dal";

async function GmShellGuard({ children }: { children: React.ReactNode }) {
  const gmUser = await requireGameMaster({ redirectTo: "/saves" });

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="mx-auto w-full max-w-6xl shrink-0 px-4 pt-3 pb-2 sm:px-6">
        <GamePanel
          variant="wood-table"
          scale="sm"
          className="w-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]"
          style={{
            borderImageWidth: "10px 12px 14px 12px",
            borderWidth: "10px 12px 14px 12px",
          }}
        >
          <div className="flex flex-col gap-2.5 px-1.5 py-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <GameRibbonTitle
                  color="purple"
                  size="tag"
                  as="span"
                  className="min-h-7 gap-1.5 text-[11px] uppercase"
                >
                  <ShieldIcon aria-hidden="true" className="size-3.5" />
                  <span>Game Master Console</span>
                </GameRibbonTitle>
                <span className="ts-text-shadow text-xs text-[#f2e2c0]">
                  Managing as{" "}
                  <strong className="text-[#fff8ea]">
                    {gmUser.name || gmUser.email}
                  </strong>
                </span>
              </div>

              <GmActionButton asChild variant="blue" size="sm">
                <Link href="/saves">
                  <SwordsIcon aria-hidden="true" className="size-3.5" />
                  <span>Open Save Slots to Test Game</span>
                </Link>
              </GmActionButton>
            </div>

            <GmNav />
          </div>
        </GamePanel>
      </div>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-6 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

function GmLayoutSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6"
      aria-busy="true"
    >
      <div className={`h-24 ${GM_SKELETON_PANEL_CLASS}`} />
      <div className={`h-96 ${GM_SKELETON_PANEL_CLASS}`} />
    </div>
  );
}

export default function GmLayout({ children }: LayoutProps<"/gm">) {
  return (
    <GameViewportStage className="ts-cursor-default bg-[radial-gradient(ellipse_at_top,rgba(148,96,46,0.28),transparent_58%),linear-gradient(180deg,#1a120d_0%,#110c09_60%,#0b0806_100%)]">
      <SiteHeader />

      <Suspense fallback={<GmLayoutSkeleton />}>
        <GmShellGuard>{children}</GmShellGuard>
      </Suspense>
    </GameViewportStage>
  );
}
