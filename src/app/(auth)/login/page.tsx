import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description:
    "Đăng nhập vào The Path Awakening để tiếp tục Save Slots hoặc truy cập GM Console.",
};

export default function LoginPage() {
  return (
    <GameViewportStage>
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <SiteHeader />

      <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,rgba(229,169,60,0.1),transparent_65%)] px-4 py-6">
        <AuthForm mode="login" />
      </main>
    </GameViewportStage>
  );
}
