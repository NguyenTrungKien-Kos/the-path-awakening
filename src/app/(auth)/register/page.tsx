import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = {
  title: "Đăng ký",
  description:
    "Tạo tài khoản Player trong The Path Awakening bằng bất kỳ email hợp lệ và mật khẩu từ 8 ký tự.",
};

export default function RegisterPage() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <SiteHeader />

      <main className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top,rgba(229,169,60,0.1),transparent_65%)] px-4 py-12">
        <AuthForm mode="register" />
      </main>
    </div>
  );
}
