"use client";

import { useLandscapeGateBackSync } from "@/components/layout/landscape-gate";

export interface SavesLandscapeBoundaryProps {
  isGameMaster: boolean;
  backHref?: string;
  backLabel?: string;
}

/**
 * Syncs the Game Master back link onto the outer `LandscapeGate` on `/saves`
 * only after `requireUser()` resolves, preventing GM UI exposure while the
 * Suspense loading fallback is active.
 */
export function SavesLandscapeBoundary({
  isGameMaster,
  backHref = "/gm",
  backLabel = "Back to GM Console",
}: SavesLandscapeBoundaryProps) {
  useLandscapeGateBackSync(
    isGameMaster ? { isGameMaster: true, backHref, backLabel } : null,
  );
  return null;
}
