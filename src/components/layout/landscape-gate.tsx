"use client";

import * as React from "react";
import { ArrowLeft, Loader2Icon, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLandscapeEnforcement } from "@/components/layout/use-landscape-enforcement";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
} from "@/components/ui/tiny-swords";
import { signOut } from "@/lib/auth-client";
import { tryUnlockOrientation } from "@/lib/mobile/orientation";

export interface LandscapeGateProps {
  children: React.ReactNode;
  onBlockedChange?: (blocked: boolean) => void;
}

function LandscapeGateOverlay() {
  const router = useRouter();
  const titleId = React.useId();
  const [isReturning, setIsReturning] = React.useState(false);

  const handleBackToLogin = async () => {
    if (isReturning) {
      return;
    }
    setIsReturning(true);
    try {
      await signOut();
    } catch {
      // Proceed back to login even if signOut fails or the session already expired.
    } finally {
      await tryUnlockOrientation();
      router.push("/login");
      router.refresh();
      setIsReturning(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="landscape-gate-overlay"
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#070811]/95 p-4 backdrop-blur-sm"
    >
      <GamePanel
        variant="special-paper"
        scale="md"
        className="ts-mobile-frame mx-auto flex w-full max-w-md flex-col items-center gap-4 px-5 py-6 text-center shadow-2xl"
      >
        <GameRibbonTitle
          color="yellow"
          size="big"
          as="div"
          className="w-full max-w-xs"
        >
          Landscape Required
        </GameRibbonTitle>

        <div
          aria-hidden="true"
          className="flex size-16 items-center justify-center rounded-xl border-2 border-amber-300/45 bg-[#1a130b]/85 shadow-inner"
        >
          <Smartphone className="animate-landscape-hint size-9 text-amber-300 motion-reduce:animate-none" />
        </div>

        <h2
          id={titleId}
          className="font-ancient-fantasy text-xl font-bold tracking-wide text-[#f8e7bd]"
        >
          Rotate Your Device to Landscape
        </h2>

        <div className="flex w-full flex-col gap-2.5 pt-1">
          <GameButton
            type="button"
            variant="red"
            size="big"
            disabled={isReturning}
            onClick={handleBackToLogin}
            icon={
              isReturning ? (
                <Loader2Icon
                  aria-hidden="true"
                  className="size-4 shrink-0 animate-spin"
                />
              ) : (
                <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
              )
            }
            className="w-full"
          >
            <span>{isReturning ? "Returning..." : "Back to login"}</span>
          </GameButton>
        </div>
      </GamePanel>
    </div>
  );
}

/**
 * Blocks Save Slots and Gameplay interaction when a touch/mobile device is
 * held in portrait orientation, rendering a single Tiny Swords landscape
 * prompt with a Back to login action while keeping underlying content inert.
 */
export function LandscapeGate({
  children,
  onBlockedChange,
}: LandscapeGateProps) {
  const isPortraitBlocked = useLandscapeEnforcement();

  React.useEffect(() => {
    onBlockedChange?.(isPortraitBlocked);
  }, [isPortraitBlocked, onBlockedChange]);

  return (
    <>
      <div
        data-testid="landscape-gate-content"
        inert={isPortraitBlocked}
        aria-hidden={isPortraitBlocked ? true : undefined}
        className="contents"
      >
        {children}
      </div>

      {isPortraitBlocked && <LandscapeGateOverlay />}
    </>
  );
}
