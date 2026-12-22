"use client";

import {
  DropletsIcon,
  FlameIcon,
  HeartPulseIcon,
  LeafIcon,
  SparklesIcon,
  SwordsIcon,
  WavesIcon,
  WindIcon,
} from "lucide-react";
import type { PathwayType } from "@/generated/prisma/enums";
import {
  GamePanel,
  type GameSmallSquareColor,
  getSmallSquareButtonSprite,
} from "@/components/ui/tiny-swords";
import {
  type ActivePathway,
  DEFAULT_PATHWAY_CATALOG,
  isActivePathway,
  PATHWAY_SKILL_KEYS,
  type PathwayCatalogMap,
  type PathwaySkillSlot,
} from "@/lib/game/pathway-catalog";
import { cn } from "@/lib/utils";

export interface ActiveBuffSnapshot {
  whirlpool: number;
  regen: number;
  flameCloak: number;
  waterGlide: number;
  thornBarrage: number;
}

export interface PathwaySkillBarProps {
  pathway: PathwayType;
  mana: number;
  skillCooldowns: readonly [number, number, number];
  skillMaxCooldowns: readonly [number, number, number];
  activeBuffs: ActiveBuffSnapshot;
  pathwayCatalog?: PathwayCatalogMap;
  visible?: boolean;
}

export function renderPathwaySlotIcon(
  pathway: ActivePathway,
  slot: PathwaySkillSlot,
  className = "size-5",
) {
  if (slot === 1) {
    return <SwordsIcon aria-hidden="true" className={className} />;
  }

  if (pathway === "FLAMUS") {
    return <FlameIcon aria-hidden="true" className={className} />;
  }

  if (pathway === "AQUAMUS") {
    if (slot === 2) {
      return <WavesIcon aria-hidden="true" className={className} />;
    }
    return <WindIcon aria-hidden="true" className={className} />;
  }

  // BLOOMUS
  if (slot === 2) {
    return <HeartPulseIcon aria-hidden="true" className={className} />;
  }
  return <SparklesIcon aria-hidden="true" className={className} />;
}

export function getPathwayAccentClasses(pathway: PathwayType): {
  border: string;
  bg: string;
  text: string;
  badge: string;
} {
  if (pathway === "FLAMUS") {
    return {
      border: "border-red-400/80",
      bg: "bg-[#2a1210]/88",
      text: "text-red-200",
      badge: "bg-red-600/90 text-[#fff8ea]",
    };
  }
  if (pathway === "AQUAMUS") {
    return {
      border: "border-sky-400/80",
      bg: "bg-[#0e1f2e]/88",
      text: "text-sky-200",
      badge: "bg-sky-600/90 text-[#fff8ea]",
    };
  }
  if (pathway === "BLOOMUS") {
    return {
      border: "border-emerald-400/80",
      bg: "bg-[#102618]/88",
      text: "text-emerald-200",
      badge: "bg-emerald-600/90 text-[#fff8ea]",
    };
  }
  return {
    border: "border-stone-500/50",
    bg: "bg-[#18161a]/75",
    text: "text-stone-400",
    badge: "bg-stone-700 text-stone-200",
  };
}

/**
 * Maps each awakened Pathway to its Tiny Swords square button sprite color
 * (`FLAMUS` -> red, `BLOOMUS` -> green, `AQUAMUS` -> blue).
 */
export function getPathwaySkillButtonColor(
  pathway: ActivePathway,
): GameSmallSquareColor {
  if (pathway === "FLAMUS") return "red";
  if (pathway === "BLOOMUS") return "green";
  return "blue";
}

/**
 * Compact desktop bottom-center skill dock displaying the awakened Pathway's
 * 3 skills mapped to `[K]`, `[U]`, `[I]` inside a Tiny Swords `WoodTable`
 * frame with Pathway-colored square buttons (`red`, `green`, `blue`), live
 * cooldown overlays, mana cost, and active buff timers.
 */
export function PathwaySkillBar({
  pathway,
  mana,
  skillCooldowns,
  skillMaxCooldowns,
  activeBuffs,
  pathwayCatalog = DEFAULT_PATHWAY_CATALOG,
  visible = true,
}: PathwaySkillBarProps) {
  if (!visible || !isActivePathway(pathway)) {
    return null;
  }

  const profile = pathwayCatalog[pathway];
  const buttonColor = getPathwaySkillButtonColor(pathway);
  const activeBadges: Array<{ label: string; remaining: number; icon: React.ReactNode }> = [];
  if (activeBuffs.flameCloak > 0) {
    activeBadges.push({
      label: "Flame Cloak",
      remaining: activeBuffs.flameCloak,
      icon: <FlameIcon aria-hidden="true" className="size-3 text-orange-300" />,
    });
  }
  if (activeBuffs.whirlpool > 0) {
    activeBadges.push({
      label: "Whirlpool",
      remaining: activeBuffs.whirlpool,
      icon: <DropletsIcon aria-hidden="true" className="size-3 text-sky-300" />,
    });
  }
  if (activeBuffs.regen > 0) {
    activeBadges.push({
      label: "Regen",
      remaining: activeBuffs.regen,
      icon: <LeafIcon aria-hidden="true" className="size-3 text-emerald-300" />,
    });
  }
  if (activeBuffs.waterGlide > 0) {
    activeBadges.push({
      label: "Water Glide",
      remaining: activeBuffs.waterGlide,
      icon: <WindIcon aria-hidden="true" className="size-3 text-cyan-200" />,
    });
  }
  if (activeBuffs.thornBarrage > 0) {
    activeBadges.push({
      label: "Thorn Tempest",
      remaining: activeBuffs.thornBarrage,
      icon: <SparklesIcon aria-hidden="true" className="size-3 text-lime-300" />,
    });
  }

  return (
    <div
      role="region"
      aria-label="Pathway Skills Bar"
      className="pointer-events-none flex flex-col items-center gap-1.5"
    >
      {activeBadges.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {activeBadges.map((buff) => (
            <span
              key={buff.label}
              className="inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-[#1b1109]/90 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#fff8ea] shadow-[0_4px_10px_rgba(0,0,0,0.75)]"
            >
              {buff.icon}
              <span>
                {buff.label} {buff.remaining.toFixed(1)}s
              </span>
            </span>
          ))}
        </div>
      )}

      <GamePanel
        variant="wood-table"
        scale="sm"
        className="drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-center gap-2">
          {([1, 2, 3] as const).map((slot) => {
            const skill = profile.skills[slot - 1];
            const keyLabel = PATHWAY_SKILL_KEYS[slot];
            const cdRemaining = skillCooldowns[slot - 1] ?? 0;
            const cdMax = Math.max(
              0.01,
              skillMaxCooldowns[slot - 1] || skill.cooldownSeconds,
            );
            const cdPct = Math.max(0, Math.min(100, (cdRemaining / cdMax) * 100));
            const notEnoughMana = mana < skill.manaCost;
            const isPressed = cdRemaining > 0;
            const spriteSrc = getSmallSquareButtonSprite(buttonColor, isPressed);

            return (
              <div
                key={slot}
                data-testid={`pathway-skill-slot-${slot}`}
                data-color={buttonColor}
                data-state={isPressed ? "pressed" : "regular"}
                title={`${skill.name} [${keyLabel}] — ${skill.manaCost} MN · CD ${skill.cooldownSeconds}s`}
                className={cn(
                  "ts-pixelated ts-text-shadow relative flex h-12 w-[50px] shrink-0 flex-col items-center justify-center bg-contain bg-center bg-no-repeat text-[#fff8ea] select-none transition-opacity",
                  notEnoughMana && !isPressed && "opacity-60",
                )}
                style={{
                  backgroundImage: `url(${spriteSrc})`,
                }}
              >
                <span
                  className={cn(
                    "inline-flex items-center justify-center",
                    isPressed ? "translate-y-[1px]" : "-translate-y-[2px]",
                  )}
                >
                  {renderPathwaySlotIcon(
                    pathway,
                    slot,
                    "size-5 text-[#fff8ea] drop-shadow-[0_1px_2px_rgba(16,12,22,0.9)]",
                  )}
                </span>

                {cdRemaining > 0 && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-[4px] bottom-[5px] overflow-hidden rounded-sm bg-black/60"
                      style={{ height: `${(cdPct * 0.82).toFixed(0)}%` }}
                    />
                    <span className="ts-text-shadow pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-[#fff8ea]">
                      {cdRemaining.toFixed(1)}
                    </span>
                  </>
                )}

                <span
                  className={cn(
                    "pointer-events-none absolute left-1.5 rounded bg-black/60 px-1 font-mono text-[9px] leading-tight font-bold text-[#fff8ea]",
                    isPressed ? "top-2" : "top-1",
                  )}
                >
                  {keyLabel}
                </span>
                <span className="pointer-events-none absolute right-1.5 bottom-1.5 font-mono text-[9px] leading-none font-bold text-sky-200 drop-shadow-[0_1px_1px_#000]">
                  {skill.manaCost}
                </span>
              </div>
            );
          })}
        </div>
      </GamePanel>
    </div>
  );
}
