import { Suspense } from "react";
import { GmConsoleBanner, GmThemeViewport } from "@/components/gm/gm-shell";
import { GmThemeProvider } from "@/components/gm/gm-theme";
import { GM_SKELETON_PANEL_CLASS } from "@/components/gm/gm-ui";
import { SiteHeader } from "@/components/layout/site-header";
import { requireGameMaster } from "@/lib/dal";

export async function GmShellGuard({ children }: { children: React.ReactNode }) {
  const gmUser = await requireGameMaster({ redirectTo: "/saves" });

  return (
    <>
      <SiteHeader />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <GmConsoleBanner managerLabel={gmUser.name || gmUser.email} />

        <main className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-6 sm:px-6">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </>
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
    <GmThemeProvider>
      <GmThemeViewport>
        <Suspense fallback={<GmLayoutSkeleton />}>
          <GmShellGuard>{children}</GmShellGuard>
        </Suspense>
      </GmThemeViewport>
    </GmThemeProvider>
  );
}
