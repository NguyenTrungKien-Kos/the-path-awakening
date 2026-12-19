import { Suspense } from "react";
import { cookies } from "next/headers";
import { GmConsoleBanner, GmThemeViewport } from "@/components/gm/gm-shell";
import { GmThemeProvider } from "@/components/gm/gm-theme";
import {
  GM_THEME_STORAGE_KEY,
  parseGmTheme,
} from "@/components/gm/gm-theme-shared";
import { GM_SKELETON_PANEL_CLASS } from "@/components/gm/gm-ui";
import { SiteHeader } from "@/components/layout/site-header";
import { requireGameMaster } from "@/lib/dal";

export async function GmShellGuard({ children }: { children: React.ReactNode }) {
  await requireGameMaster({ redirectTo: "/saves" });
  const cookieStore = await cookies();
  const serverTheme = parseGmTheme(
    cookieStore.get(GM_THEME_STORAGE_KEY)?.value,
  );

  return (
    <GmThemeProvider serverTheme={serverTheme}>
      <GmThemeViewport>
        <SiteHeader />

        <div className="relative z-30 shrink-0 px-3 sm:px-6">
          <GmConsoleBanner />
        </div>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 pt-4 pb-6 sm:px-6">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
            {children}
          </div>
        </main>
      </GmThemeViewport>
    </GmThemeProvider>
  );
}

function GmLayoutSkeleton() {
  return (
    <GmThemeViewport>
      <div
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-3 py-6 sm:px-6"
        aria-busy="true"
      >
        <div className={`h-24 ${GM_SKELETON_PANEL_CLASS}`} />
        <div className={`h-96 ${GM_SKELETON_PANEL_CLASS}`} />
      </div>
    </GmThemeViewport>
  );
}

export default function GmLayout({ children }: LayoutProps<"/gm">) {
  return (
    <Suspense fallback={<GmLayoutSkeleton />}>
      <GmShellGuard>{children}</GmShellGuard>
    </Suspense>
  );
}
