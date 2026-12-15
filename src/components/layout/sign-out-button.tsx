"use client";

import * as React from "react";
import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { GameButton, TINY_SWORDS_ICONS } from "@/components/ui/tiny-swords";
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
    <GameButton
      type="button"
      variant="red"
      size="small"
      shape="square"
      disabled={isPending}
      onClick={handleSignOut}
      aria-label="Sign out of account"
      title={isPending ? "Signing out..." : "Sign Out"}
      icon={
        isPending ? (
          <Loader2Icon
            aria-hidden="true"
            className="size-4 animate-spin text-[#fff8ea]"
          />
        ) : (
          <span
            aria-hidden="true"
            className="ts-pixelated inline-block size-5 shrink-0 bg-contain bg-center bg-no-repeat"
            style={{ backgroundImage: `url(${TINY_SWORDS_ICONS.exit})` }}
          />
        )
      }
    />
  );
}
