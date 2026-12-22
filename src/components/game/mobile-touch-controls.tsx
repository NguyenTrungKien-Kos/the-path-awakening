"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  SwordIcon,
  WindIcon,
} from "lucide-react";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  clearVirtualInputState,
  type VirtualInputState,
} from "@/components/game/game-canvas";
import {
  getPathwayAccentClasses,
  renderPathwaySlotIcon,
} from "@/components/game/pathway-skill-bar";
import {
  DASH_MANA_COST,
  getPathwaySkill,
  isActivePathway,
} from "@/lib/game/mechanics";
import {
  DEFAULT_PATHWAY_CATALOG,
  type PathwayCatalogMap,
  type PathwaySkillSlot,
} from "@/lib/game/pathway-catalog";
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

type ActionButtonKey = "attack" | "skill" | "skill2" | "skill3" | "dash";

interface ArcPositionStyle {
  right: string;
  bottom: string;
}

/**
 * Wild Rift-inspired quarter-circle arc around the bottom-right Attack button (`72px`),
 * ordered from bottom-left to top-right: Dash -> Skill 1 (K) -> Skill 2 (U) -> Skill 3 (I).
 */
const ARC_BUTTON_POSITIONS: Readonly<
  Record<Exclude<ActionButtonKey, "attack">, ArcPositionStyle>
> = {
  dash: { right: "102px", bottom: "8px" },
  skill: { right: "90px", bottom: "58px" },
  skill2: { right: "53px", bottom: "93px" },
  skill3: { right: "2px", bottom: "101px" },
};

const SKILL_SLOT_CONFIGS = [
  {
    slot: 1 as const,
    key: "skill" as const,
    label: "Pathway Skill (K)",
    badge: "K",
  },
  {
    slot: 2 as const,
    key: "skill2" as const,
    label: "Pathway Skill 2 (U)",
    badge: "U",
  },
  {
    slot: 3 as const,
    key: "skill3" as const,
    label: "Pathway Skill 3 (I)",
    badge: "I",
  },
] as const;

export interface MobileTouchControlsProps {
  virtualInputRef: RefObject<VirtualInputState | null>;
  pathway: PathwayType;
  mana: number;
  skillManaCost?: number;
  skill2ManaCost?: number;
  skill3ManaCost?: number;
  skillCooldowns?: readonly [number, number, number];
  dashManaCost?: number;
  pathwayCatalog?: PathwayCatalogMap;
  visible?: boolean;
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

/**
 * Multi-touch landscape overlay controls (left 8-way virtual joystick + right combat/skill buttons)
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
  pathway,
  mana,
  skillManaCost,
  skill2ManaCost,
  skill3ManaCost,
  skillCooldowns = [0, 0, 0],
  dashManaCost = DASH_MANA_COST,
  pathwayCatalog = DEFAULT_PATHWAY_CATALOG,
  onUnlockAudio,
}: MobileTouchControlsProps) {
  const joystickPointerIdRef = useRef<number | null>(null);
  const actionPointersRef = useRef<Record<ActionButtonKey, number | null>>({
    attack: null,
    skill: null,
    skill2: null,
    skill3: null,
    dash: null,
  });
  const knobRef = useRef<HTMLDivElement | null>(null);

  const [joystickActive, setJoystickActive] = useState(false);
  const [pressedAction, setPressedAction] = useState<
    Record<ActionButtonKey, boolean>
  >({
    attack: false,
    skill: false,
    skill2: false,
    skill3: false,
    dash: false,
  });

  const resolvedSkill1Cost =
    skillManaCost ?? getPathwaySkill(pathway, 1, pathwayCatalog)?.manaCost ?? 0;
  const resolvedSkill2Cost =
    skill2ManaCost ?? getPathwaySkill(pathway, 2, pathwayCatalog)?.manaCost ?? 0;
  const resolvedSkill3Cost =
    skill3ManaCost ?? getPathwaySkill(pathway, 3, pathwayCatalog)?.manaCost ?? 0;

  const isSkillUnavailableBySlot: Record<PathwaySkillSlot, boolean> = {
    1:
      pathway === "NONE" ||
      mana < resolvedSkill1Cost ||
      (skillCooldowns[0] ?? 0) > 0,
    2:
      pathway === "NONE" ||
      mana < resolvedSkill2Cost ||
      (skillCooldowns[1] ?? 0) > 0,
    3:
      pathway === "NONE" ||
      mana < resolvedSkill3Cost ||
      (skillCooldowns[2] ?? 0) > 0,
  };
  const isDashUnavailable = mana < dashManaCost;
  const accent = getPathwayAccentClasses(pathway);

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
      skill2: null,
      skill3: null,
      dash: null,
    };
    setKnobTransform(0, 0);
    setJoystickActive(false);
    setPressedAction({
      attack: false,
      skill: false,
      skill2: false,
      skill3: false,
      dash: false,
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
    } else if (key === "skill" && !isSkillUnavailableBySlot[1] && virtualInput) {
      virtualInput.skillPressed = true;
    } else if (key === "skill2" && !isSkillUnavailableBySlot[2] && virtualInput) {
      virtualInput.skill2Pressed = true;
    } else if (key === "skill3" && !isSkillUnavailableBySlot[3] && virtualInput) {
      virtualInput.skill3Pressed = true;
    } else if (key === "dash" && !isDashUnavailable && virtualInput) {
      virtualInput.dashPressed = true;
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
  };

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

      {/* Right Cluster: Wild Rift-style arc — Dash (SP), Skill 1 (K), 2 (U), 3 (I) curving around Attack (J) */}
      <div
        data-testid="mobile-action-arc"
        style={{
          right: "max(0.75rem, env(safe-area-inset-right, 0px))",
          bottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
        }}
        className="pointer-events-none fixed size-[148px]"
      >
        {/* Arc Slot 1 (bottom-left): Dash (Space) — 44x44px */}
        <button
          type="button"
          aria-label="Dash (Space)"
          aria-disabled={isDashUnavailable}
          style={ARC_BUTTON_POSITIONS.dash}
          onContextMenu={(event) => event.preventDefault()}
          onPointerDown={(event) => handleActionPointerDown("dash", event)}
          onPointerUp={(event) => handleActionPointerRelease("dash", event)}
          onPointerCancel={(event) => handleActionPointerRelease("dash", event)}
          onLostPointerCapture={(event) =>
            handleActionPointerRelease("dash", event)
          }
          className={cn(
            "touch-game-control pointer-events-auto absolute flex size-[44px] items-center justify-center rounded-full border-2 border-sky-300/60 bg-[#0e1726]/80 text-sky-100 shadow-[0_4px_14px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform",
            pressedAction.dash && "scale-95 border-sky-200",
            isDashUnavailable && "opacity-45",
          )}
        >
          <WindIcon aria-hidden="true" className="size-5" />
          <span className="absolute -bottom-1 rounded bg-[#0b0c14]/95 px-1 text-[9px] font-bold text-sky-200">
            SP
          </span>
        </button>

        {/* Arc Slots 2–4: Skill 1 (K), Skill 2 (U), Skill 3 (I) — 44x44px */}
        {SKILL_SLOT_CONFIGS.map((item) => {
          const unavailable = isSkillUnavailableBySlot[item.slot];
          const cdRemaining = skillCooldowns[item.slot - 1] ?? 0;
          const iconNode = isActivePathway(pathway)
            ? renderPathwaySlotIcon(pathway, item.slot, "size-5")
            : renderPathwaySlotIcon("FLAMUS", item.slot, "size-5 text-stone-400");

          return (
            <button
              key={item.key}
              type="button"
              aria-label={item.label}
              aria-disabled={unavailable}
              style={ARC_BUTTON_POSITIONS[item.key]}
              onContextMenu={(event) => event.preventDefault()}
              onPointerDown={(event) => handleActionPointerDown(item.key, event)}
              onPointerUp={(event) => handleActionPointerRelease(item.key, event)}
              onPointerCancel={(event) =>
                handleActionPointerRelease(item.key, event)
              }
              onLostPointerCapture={(event) =>
                handleActionPointerRelease(item.key, event)
              }
              className={cn(
                "touch-game-control pointer-events-auto absolute flex size-[44px] items-center justify-center rounded-full border-2 shadow-[0_4px_14px_rgba(0,0,0,0.55)] backdrop-blur-[2px] transition-transform",
                accent.border,
                accent.bg,
                accent.text,
                pressedAction[item.key] && "scale-95 brightness-125",
                unavailable && "opacity-45",
              )}
            >
              {iconNode}
              {cdRemaining > 0 && (
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60 font-mono text-[11px] font-bold text-white">
                  {cdRemaining.toFixed(1)}
                </span>
              )}
              <span className="absolute -bottom-1 rounded bg-[#0b0c14]/95 px-1 text-[9px] font-bold text-amber-200">
                {item.badge}
              </span>
            </button>
          );
        })}

        {/* Primary Anchor (bottom-right): Attack (J) — 72x72px */}
        <button
          type="button"
          aria-label="Attack (J)"
          style={{ right: "0px", bottom: "0px" }}
          onContextMenu={(event) => event.preventDefault()}
          onPointerDown={(event) => handleActionPointerDown("attack", event)}
          onPointerUp={(event) => handleActionPointerRelease("attack", event)}
          onPointerCancel={(event) =>
            handleActionPointerRelease("attack", event)
          }
          onLostPointerCapture={(event) =>
            handleActionPointerRelease("attack", event)
          }
          className={cn(
            "touch-game-control pointer-events-auto absolute flex size-[72px] items-center justify-center rounded-full border-2 border-rose-300/75 bg-[#2a1216]/85 text-rose-100 shadow-[0_6px_18px_rgba(0,0,0,0.6)] backdrop-blur-[2px] transition-transform",
            pressedAction.attack && "scale-95 border-rose-200 bg-rose-900/80",
          )}
        >
          <SwordIcon aria-hidden="true" className="size-8" />
          <span className="absolute -bottom-1 rounded bg-[#0b0c14]/95 px-1.5 text-[9px] font-bold text-rose-200">
            J
          </span>
        </button>
      </div>
    </div>
  );
}
