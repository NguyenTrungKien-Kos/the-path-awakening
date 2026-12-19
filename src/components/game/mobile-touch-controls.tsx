"use client";

import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  DropletsIcon,
  FlameIcon,
  HandIcon,
  LeafIcon,
  SwordIcon,
  WindIcon,
} from "lucide-react";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  clearVirtualInputState,
  type VirtualInputState,
} from "@/components/game/game-canvas";
import type { NearbyInteractionTarget } from "@/lib/game/engine/interaction-handler";
import { DASH_MANA_COST, getPathwaySkill } from "@/lib/game/mechanics";
import { cn } from "@/lib/utils";

export const JOYSTICK_RADIUS_PX = 56;
export const JOYSTICK_DEADZONE_RATIO = 0.2;

const EIGHT_WAY_AXIS_THRESHOLD = Math.sin(Math.PI / 8);

export interface JoystickDirectionResult {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  knobX: number;
  knobY: number;
}

/**
 * Maps a joystick delta `(dx, dy)` into clamped thumb coordinates `(knobX, knobY)`
 * and 8-way cardinal/diagonal directions while respecting a circular deadzone.
 */
export function computeJoystickDirection(
  dx: number,
  dy: number,
  radius = JOYSTICK_RADIUS_PX,
  deadzoneRatio = JOYSTICK_DEADZONE_RATIO,
): JoystickDirectionResult {
  const distance = Math.hypot(dx, dy);
  if (distance === 0 || !Number.isFinite(distance)) {
    return { up: false, down: false, left: false, right: false, knobX: 0, knobY: 0 };
  }

  const clampedScale = distance > radius ? radius / distance : 1;
  const knobX = dx * clampedScale;
  const knobY = dy * clampedScale;

  if (distance < radius * deadzoneRatio) {
    return { up: false, down: false, left: false, right: false, knobX, knobY };
  }

  const nx = dx / distance;
  const ny = dy / distance;

  return {
    up: ny < -EIGHT_WAY_AXIS_THRESHOLD,
    down: ny > EIGHT_WAY_AXIS_THRESHOLD,
    left: nx < -EIGHT_WAY_AXIS_THRESHOLD,
    right: nx > EIGHT_WAY_AXIS_THRESHOLD,
    knobX,
    knobY,
  };
}

type ActionButtonKey = "attack" | "skill" | "dash" | "interact";

export interface MobileTouchControlsProps {
  virtualInputRef: RefObject<VirtualInputState | null>;
  nearbyTarget: NearbyInteractionTarget | null;
  pathway: PathwayType;
  mana: number;
  skillManaCost?: number;
  dashManaCost?: number;
  visible?: boolean;
  onInteract?: (target: NearbyInteractionTarget) => void;
  onUnlockAudio?: () => void;
}

function safeSetPointerCapture(target: HTMLElement, pointerId: number): void {
  try {
    target.setPointerCapture?.(pointerId);
  } catch {
    // Synthetic events in jsdom or already-released pointers may throw.
  }
}

function safeReleasePointerCapture(target: HTMLElement, pointerId: number): void {
  try {
    if (target.hasPointerCapture?.(pointerId)) {
      target.releasePointerCapture?.(pointerId);
    }
  } catch {
    // Ignore release errors if browser already dropped capture.
  }
}

function renderPathwaySkillIcon(pathway: PathwayType) {
  switch (pathway) {
    case "FLAMUS":
      return <FlameIcon aria-hidden="true" className="size-6 text-amber-200" />;
    case "AQUAMUS":
      return <DropletsIcon aria-hidden="true" className="size-6 text-sky-200" />;
    case "BLOOMUS":
      return <LeafIcon aria-hidden="true" className="size-6 text-emerald-200" />;
    default:
      return <FlameIcon aria-hidden="true" className="size-6 text-stone-400" />;
  }
}

/**
 * Multi-touch landscape overlay controls (left 8-way virtual joystick + right combat/interact buttons)
 * writing directly into `virtualInputRef.current` for zero React re-renders during movement.
 */
export function MobileTouchControls(props: MobileTouchControlsProps) {
  const { visible = true, virtualInputRef } = props;

  useEffect(() => {
    if (!visible) {
      clearVirtualInputState(virtualInputRef.current);
    }
  }, [visible, virtualInputRef]);

  if (!visible) {
    return null;
  }

  return <MobileTouchControlsOverlay {...props} />;
}

function MobileTouchControlsOverlay({
  virtualInputRef,
  nearbyTarget,
  pathway,
  mana,
  skillManaCost,
  dashManaCost = DASH_MANA_COST,
  onInteract,
  onUnlockAudio,
}: MobileTouchControlsProps) {
  const joystickPointerIdRef = useRef<number | null>(null);
  const actionPointersRef = useRef<Record<ActionButtonKey, number | null>>({
    attack: null,
    skill: null,
    dash: null,
    interact: null,
  });
  const interactHandledByPointerRef = useRef(false);
  const interactClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);

  const [joystickActive, setJoystickActive] = useState(false);
  const [pressedAction, setPressedAction] = useState<
    Record<ActionButtonKey, boolean>
  >({
    attack: false,
    skill: false,
    dash: false,
    interact: false,
  });

  const resolvedSkillManaCost =
    skillManaCost ?? getPathwaySkill(pathway)?.manaCost ?? 0;
  const isSkillUnavailable = pathway === "NONE" || mana < resolvedSkillManaCost;
  const isDashUnavailable = mana < dashManaCost;

  const setKnobTransform = useCallback((x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }, []);

  const resetAllControls = useCallback(() => {
    joystickPointerIdRef.current = null;
    actionPointersRef.current = {
      attack: null,
      skill: null,
      dash: null,
      interact: null,
    };
    interactHandledByPointerRef.current = false;
    if (interactClearTimerRef.current) {
      clearTimeout(interactClearTimerRef.current);
      interactClearTimerRef.current = null;
    }
    setKnobTransform(0, 0);
    setJoystickActive(false);
    setPressedAction({
      attack: false,
      skill: false,
      dash: false,
      interact: false,
    });
    clearVirtualInputState(virtualInputRef.current);
  }, [setKnobTransform, virtualInputRef]);

  useEffect(() => {
    const handleWindowBlur = () => {
      resetAllControls();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        resetAllControls();
      }
    };

    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (interactClearTimerRef.current) {
        clearTimeout(interactClearTimerRef.current);
        interactClearTimerRef.current = null;
      }
    };
  }, [resetAllControls]);

  const updateJoystickFromPointer = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const { up, down, left, right, knobX, knobY } = computeJoystickDirection(
        event.clientX - centerX,
        event.clientY - centerY,
      );

      setKnobTransform(knobX, knobY);
      const virtualInput = virtualInputRef.current;
      if (virtualInput) {
        virtualInput.up = up;
        virtualInput.down = down;
        virtualInput.left = left;
        virtualInput.right = right;
      }
    },
    [setKnobTransform, virtualInputRef],
  );

  const handleJoystickPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    onUnlockAudio?.();

    if (
      joystickPointerIdRef.current !== null &&
      joystickPointerIdRef.current !== event.pointerId
    ) {
      return;
    }

    joystickPointerIdRef.current = event.pointerId;
    safeSetPointerCapture(event.currentTarget, event.pointerId);
    setJoystickActive(true);
    updateJoystickFromPointer(event);
  };

  const handleJoystickPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== joystickPointerIdRef.current) {
      return;
    }
    updateJoystickFromPointer(event);
  };

  const handleJoystickPointerRelease = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (event.pointerId !== joystickPointerIdRef.current) {
      return;
    }
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
    joystickPointerIdRef.current = null;
    setKnobTransform(0, 0);
    setJoystickActive(false);
    const virtualInput = virtualInputRef.current;
    if (virtualInput) {
      virtualInput.up = false;
      virtualInput.down = false;
      virtualInput.left = false;
      virtualInput.right = false;
    }
  };

  const handleActionPointerDown = (
    key: ActionButtonKey,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
    onUnlockAudio?.();

    if (
      actionPointersRef.current[key] !== null &&
      actionPointersRef.current[key] !== event.pointerId
    ) {
      return;
    }

    actionPointersRef.current[key] = event.pointerId;
    safeSetPointerCapture(event.currentTarget, event.pointerId);
    setPressedAction((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

    const virtualInput = virtualInputRef.current;
    if (key === "attack" && virtualInput) {
      virtualInput.attackPressed = true;
    } else if (key === "skill" && !isSkillUnavailable && virtualInput) {
      virtualInput.skillPressed = true;
    } else if (key === "dash" && !isDashUnavailable && virtualInput) {
      virtualInput.dashPressed = true;
    } else if (key === "interact" && nearbyTarget) {
      interactHandledByPointerRef.current = true;
      if (interactClearTimerRef.current) {
        clearTimeout(interactClearTimerRef.current);
        interactClearTimerRef.current = null;
      }
      onInteract?.(nearbyTarget);
    }
  };

  const handleActionPointerRelease = (
    key: ActionButtonKey,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (actionPointersRef.current[key] !== event.pointerId) {
      return;
    }
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
    actionPointersRef.current[key] = null;
    setPressedAction((prev) => (prev[key] ? { ...prev, [key]: false } : prev));

    if (key === "interact" && interactHandledByPointerRef.current) {
      interactClearTimerRef.current = setTimeout(() => {
        interactHandledByPointerRef.current = false;
        interactClearTimerRef.current = null;
      }, 0);
    }
  };

  const handleInteractClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (interactHandledByPointerRef.current) {
      interactHandledByPointerRef.current = false;
      if (interactClearTimerRef.current) {
        clearTimeout(interactClearTimerRef.current);
        interactClearTimerRef.current = null;
      }
      return;
    }
    event.preventDefault();
    onUnlockAudio?.();
    if (nearbyTarget) {
      onInteract?.(nearbyTarget);
    }
  };

  const interactLabel = nearbyTarget
    ? `Interact with ${
        nearbyTarget.kind === "npc"
          ? nearbyTarget.displayName
          : nearbyTarget.label
      } (E)`
    : "Interact (E)";

  return (
    <div
      role="group"
      aria-label="Mobile touch controls"
      onContextMenu={(event) => event.preventDefault()}
      className="pointer-events-none fixed inset-0 z-30 select-none"
    >
      {/* Left Cluster: 8-Way Virtual Joystick (56px radius) */}
      <div
        style={{
          left: "max(0.75rem, env(safe-area-inset-left, 0px))",
          bottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
        }}
        className="pointer-events-auto fixed"
      >
        <div
          role="application"
          aria-label="Movement joystick"
          onContextMenu={(event) => event.preventDefault()}
          onPointerDown={handleJoystickPointerDown}
          onPointerMove={handleJoystickPointerMove}
          onPointerUp={handleJoystickPointerRelease}
          onPointerCancel={handleJoystickPointerRelease}
          onLostPointerCapture={handleJoystickPointerRelease}
          className={cn(
            "touch-game-control relative flex size-28 items-center justify-center rounded-full border-2 border-amber-200/35 bg-[#0b0c14]/55 shadow-[0_6px_20px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-colors",
            joystickActive && "border-amber-300/75 bg-[#151828]/70",
          )}
        >
          {/* Subtle cardinal crosshairs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-amber-100/15"
          />
          <div
            ref={knobRef}
            aria-hidden="true"
            className={cn(
              "pointer-events-none size-11 rounded-full border-2 border-amber-200/80 bg-amber-400/35 shadow-[0_2px_10px_rgba(0,0,0,0.65)] transition-colors",
              joystickActive && "bg-amber-400/60",
            )}
          />
        </div>
      </div>

      {/* Right Cluster: Interact (when nearby) + Dash + Skill + Attack */}
      <div
        style={{
          right: "max(0.75rem, env(safe-area-inset-right, 0px))",
          bottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
        }}
        className="pointer-events-auto fixed flex flex-col items-end gap-2.5"
      >
        {nearbyTarget !== null && (
          <button
            type="button"
            aria-label={interactLabel}
            onContextMenu={(event) => event.preventDefault()}
            onPointerDown={(event) => handleActionPointerDown("interact", event)}
            onPointerUp={(event) => handleActionPointerRelease("interact", event)}
            onPointerCancel={(event) => handleActionPointerRelease("interact", event)}
            onLostPointerCapture={(event) =>
              handleActionPointerRelease("interact", event)
            }
            onClick={handleInteractClick}
            className={cn(
              "touch-game-control relative flex size-14 items-center justify-center rounded-full border-2 border-amber-200 bg-amber-500/90 text-[#1c120b] shadow-[0_4px_16px_rgba(245,158,11,0.5)] transition-transform",
              pressedAction.interact && "scale-95 bg-amber-400",
            )}
          >
            <HandIcon aria-hidden="true" className="size-6" />
            <span className="absolute -bottom-1 rounded bg-[#0b0c14] px-1 text-[9px] font-bold tracking-wider text-amber-200">
              E
            </span>
          </button>
        )}

        <div className="flex items-end gap-2.5">
          {/* Dash (Space) — 52x52px */}
          <button
            type="button"
            aria-label="Dash (Space)"
            aria-disabled={isDashUnavailable}
            onContextMenu={(event) => event.preventDefault()}
            onPointerDown={(event) => handleActionPointerDown("dash", event)}
            onPointerUp={(event) => handleActionPointerRelease("dash", event)}
            onPointerCancel={(event) => handleActionPointerRelease("dash", event)}
            onLostPointerCapture={(event) =>
              handleActionPointerRelease("dash", event)
            }
            className={cn(
              "touch-game-control relative flex size-[52px] items-center justify-center rounded-full border-2 border-sky-300/60 bg-[#0e1726]/80 text-sky-100 shadow-[0_4px_14px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform",
              pressedAction.dash && "scale-95 border-sky-200",
              isDashUnavailable && "opacity-45",
            )}
          >
            <WindIcon aria-hidden="true" className="size-5" />
            <span className="absolute -bottom-1 rounded bg-[#0b0c14]/95 px-1 text-[9px] font-bold text-sky-200">
              SP
            </span>
          </button>

          {/* Pathway Skill (K) — 52x52px */}
          <button
            type="button"
            aria-label="Pathway Skill (K)"
            aria-disabled={isSkillUnavailable}
            onContextMenu={(event) => event.preventDefault()}
            onPointerDown={(event) => handleActionPointerDown("skill", event)}
            onPointerUp={(event) => handleActionPointerRelease("skill", event)}
            onPointerCancel={(event) => handleActionPointerRelease("skill", event)}
            onLostPointerCapture={(event) =>
              handleActionPointerRelease("skill", event)
            }
            className={cn(
              "touch-game-control relative flex size-[52px] items-center justify-center rounded-full border-2 border-amber-300/60 bg-[#1a1324]/80 shadow-[0_4px_14px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform",
              pressedAction.skill && "scale-95 border-amber-200",
              isSkillUnavailable && "opacity-45",
            )}
          >
            {renderPathwaySkillIcon(pathway)}
            <span className="absolute -bottom-1 rounded bg-[#0b0c14]/95 px-1 text-[9px] font-bold text-amber-200">
              K
            </span>
          </button>

          {/* Attack (J) — 64x64px */}
          <button
            type="button"
            aria-label="Attack (J)"
            onContextMenu={(event) => event.preventDefault()}
            onPointerDown={(event) => handleActionPointerDown("attack", event)}
            onPointerUp={(event) => handleActionPointerRelease("attack", event)}
            onPointerCancel={(event) => handleActionPointerRelease("attack", event)}
            onLostPointerCapture={(event) =>
              handleActionPointerRelease("attack", event)
            }
            className={cn(
              "touch-game-control relative flex size-16 items-center justify-center rounded-full border-2 border-rose-300/75 bg-[#2a1216]/85 text-rose-100 shadow-[0_6px_18px_rgba(0,0,0,0.6)] backdrop-blur-[2px] transition-transform",
              pressedAction.attack && "scale-95 border-rose-200 bg-rose-900/80",
            )}
          >
            <SwordIcon aria-hidden="true" className="size-7" />
            <span className="absolute -bottom-1 rounded bg-[#0b0c14]/95 px-1.5 text-[9px] font-bold text-rose-200">
              J
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
