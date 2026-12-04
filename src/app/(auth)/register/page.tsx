import type { Metadata } from "next";
import { Suspense } from "react";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { TitleAuthScreen } from "@/components/title/title-auth-screen";

export const metadata: Metadata = {
  title: "Register",
  description:
    "Create a Player account in The Path Awakening using any valid email and an 8+ character password.",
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
