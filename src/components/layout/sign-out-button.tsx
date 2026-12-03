"use client";

import * as React from "react";
import { LogOutIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth-client";

/** Signs out the current Better Auth session and refreshes navigation state. */
export function SignOutButton() {
  const router = useRouter();
  const [isPending, setIsPending] = React.useState(false);

  async function handleSignOut() {
    setIsPending(true);
    try {
      await signOut();
      router.push("/");
      router.refresh();
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={handleSignOut}
      aria-label="Đăng xuất khỏi tài khoản"
    >
      <LogOutIcon aria-hidden="true" />
      <span>{isPending ? "Đang thoát..." : "Đăng xuất"}</span>
    </Button>
  );
}
