import type { Metadata } from "next";
import { Suspense } from "react";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { TitleAuthScreen } from "@/components/title/title-auth-screen";

export const metadata: Metadata = {
  title: "Đăng ký",
  description:
    "Tạo tài khoản Player trong The Path Awakening bằng bất kỳ email hợp lệ và mật khẩu từ 8 ký tự.",
};

export default function RegisterPage() {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>
      <TitleAuthScreen mode="register" />
    </>
  );
}
