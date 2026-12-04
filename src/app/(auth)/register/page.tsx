import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { GameViewportStage } from "@/components/layout/game-viewport-stage";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = {
  title: "Đăng ký",
  description:
    "Tạo tài khoản Player trong The Path Awakening bằng bất kỳ email hợp lệ và mật khẩu từ 8 ký tự.",
};

export default function RegisterPage() {
  return (
    <GameViewportStage>
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <SiteHeader />

      <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,rgba(229,169,60,0.1),transparent_65%)] px-4 py-6">
        <AuthForm mode="register" />
      </main>
    </GameViewportStage>
  );
}
