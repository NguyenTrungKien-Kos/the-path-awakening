import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description:
    "Đăng nhập vào The Path Awakening để tiếp tục Save Slots hoặc truy cập GM Console.",
};

export default function LoginPage() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <SiteHeader />

      <main className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top,rgba(229,169,60,0.1),transparent_65%)] px-4 py-12">
        <AuthForm mode="login" />
      </main>
    </div>
  );
}
