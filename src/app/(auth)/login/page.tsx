import type { Metadata } from "next";
import { Suspense } from "react";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { TitleAuthScreen } from "@/components/title/title-auth-screen";

export const metadata: Metadata = {
  title: "Login",
  description:
    "Sign in to The Path Awakening to choose a Save Slot or open the GM Console.",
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
