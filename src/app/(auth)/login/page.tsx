import type { Metadata } from "next";
import { Suspense } from "react";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { TitleAuthScreen } from "@/components/title/title-auth-screen";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description:
    "Đăng nhập vào The Path Awakening để chọn Save Slot hoặc truy cập GM Console.",
};

export default function LoginPage() {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>
      <TitleAuthScreen mode="login" />
    </>
  );
}
