"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, RotateCw, Smartphone } from "lucide-react";
import { useLandscapeEnforcement } from "@/components/layout/use-landscape-enforcement";
import {
  GameButton,
  GamePanel,
  GameRibbonTitle,
} from "@/components/ui/tiny-swords";
import { tryLockLandscape } from "@/lib/mobile/orientation";

export interface LandscapeGateProps {
  children: React.ReactNode;
  isGameMaster?: boolean;
  backHref?: string;
  backLabel?: string;
  onBlockedChange?: (blocked: boolean) => void;
}

export interface LandscapeGateBackConfig {
  isGameMaster?: boolean;
  backHref?: string;
  backLabel?: string;
}

const LandscapeGateBackContext = React.createContext<
  ((config: LandscapeGateBackConfig | null) => void) | null
>(null);

/**
 * Allows an inner authenticated boundary (such as inside a Suspense child)
 * to enable the outer `LandscapeGate` back action once auth resolves.
 */
export function useLandscapeGateBackSync(
  config: LandscapeGateBackConfig | null,
) {
  const setBackOverride = React.useContext(LandscapeGateBackContext);
  const isGameMaster = config?.isGameMaster;
  const backHref = config?.backHref;
  const backLabel = config?.backLabel;

  React.useEffect(() => {
    if (!setBackOverride) return;
    if (!isGameMaster && !backHref) {
      setBackOverride(null);
      return;
    }

    setBackOverride({ isGameMaster, backHref, backLabel });
    return () => {
      setBackOverride(null);
    };
  }, [setBackOverride, isGameMaster, backHref, backLabel]);
}

interface LandscapeGateOverlayProps {
  showBackButton: boolean;
  backHref: string;
  backLabel: string;
}

function LandscapeGateOverlay({
  showBackButton,
  backHref,
  backLabel,
}: LandscapeGateOverlayProps) {
  const titleId = React.useId();
  const descriptionId = React.useId();
  const [isSwitching, setIsSwitching] = React.useState(false);
  const [showManualHint, setShowManualHint] = React.useState(false);

  const handleSwitchToLandscape = async () => {
    setIsSwitching(true);
    try {
      const result = await tryLockLandscape();
      if (!result.locked) {
        setShowManualHint(true);
      }
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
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

        <div className="space-y-2">
          <h2
            id={titleId}
            className="font-ancient-fantasy text-xl font-bold tracking-wide text-[#f8e7bd]"
          >
            Rotate Your Device to Landscape
          </h2>
          <p
            id={descriptionId}
            className="text-sm leading-relaxed text-[#e6d5b2]"
          >
            Portrait mode is locked for Save Slots and Gameplay. Turn your
            device sideways to continue.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5 pt-1">
          <GameButton
            type="button"
            variant="blue"
            size="big"
            disabled={isSwitching}
            onClick={handleSwitchToLandscape}
            icon={<RotateCw aria-hidden="true" className="size-4" />}
            className="w-full"
          >
            <span>
              {isSwitching ? "Switching..." : "Switch to Landscape"}
            </span>
          </GameButton>

          {showManualHint && (
            <p
              role="status"
              className="rounded-md border border-amber-300/35 bg-[#1b140d]/85 px-3 py-2 text-xs leading-relaxed text-[#f8e7bd]"
            >
              Auto-rotation is unsupported by this browser. Turn off{" "}
              <strong className="font-semibold text-amber-200">
                Portrait Orientation Lock
              </strong>{" "}
              and rotate your device sideways.
            </p>
          )}

          {showBackButton && (
            <GameButton
              asChild
              variant="red"
              size="big"
              className="w-full"
            >
              <Link href={backHref}>
                <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
                <span>{backLabel}</span>
              </Link>
            </GameButton>
          )}
        </div>
      </GamePanel>
    </div>
  );
}

/**
 * Blocks Save Slots and Gameplay interaction when a touch/mobile device is
 * held in portrait orientation, rendering a Tiny Swords landscape prompt
 * while keeping underlying content inert and accessible once rotated.
 */
export function LandscapeGate({
  children,
  isGameMaster = false,
  backHref,
  backLabel = "Back to GM Console",
  onBlockedChange,
}: LandscapeGateProps) {
  const isPortraitBlocked = useLandscapeEnforcement();
  const [backOverride, setBackOverride] =
    React.useState<LandscapeGateBackConfig | null>(null);

  const effectiveIsGameMaster = backOverride?.isGameMaster ?? isGameMaster;
  const effectiveBackHref = backOverride?.backHref ?? backHref;
  const effectiveBackLabel = backOverride?.backLabel ?? backLabel;

  const showBackButton = Boolean(effectiveIsGameMaster || effectiveBackHref);
  const resolvedBackHref = effectiveBackHref ?? "/gm";

  React.useEffect(() => {
    onBlockedChange?.(isPortraitBlocked);
  }, [isPortraitBlocked, onBlockedChange]);

  return (
    <LandscapeGateBackContext.Provider value={setBackOverride}>
      <div
        data-testid="landscape-gate-content"
        inert={isPortraitBlocked}
        aria-hidden={isPortraitBlocked ? true : undefined}
        className="contents"
      >
        {children}
      </div>

      {isPortraitBlocked && (
        <LandscapeGateOverlay
          showBackButton={showBackButton}
          backHref={resolvedBackHref}
          backLabel={effectiveBackLabel}
        />
      )}
    </LandscapeGateBackContext.Provider>
  );
}
