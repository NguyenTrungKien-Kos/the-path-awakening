"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DropletsIcon,
  FlameIcon,
  LeafIcon,
  PencilIcon,
  RotateCcwIcon,
  SparklesIcon,
} from "lucide-react";
import {
  resetGmPathwaysAction,
  updateGmPathwayProfileAction,
  updateGmPathwaySkillAction,
} from "@/app/actions/gm-pathway-actions";
import { useGmTheme } from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_BANNER_MODAL_STYLE,
  GM_DIALOG_CONTENT_CLASS,
  GM_MODAL_ERROR_CLASS,
  GM_PARCHMENT_INPUT_CLASS,
  GM_PARCHMENT_INSET_CLASS,
  GM_PARCHMENT_LABEL_CLASS,
  GM_PARCHMENT_TEXTAREA_CLASS,
  GmActionButton,
  GmConfirmDialog,
  GmFeedbackBanner,
  GmModalHeader,
  GmTag,
  type GmTagTone,
} from "@/components/gm/gm-ui";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GamePanel, GameRibbonTitle } from "@/components/ui/tiny-swords";
import {
  type ActivePathway,
  PATHWAY_SKILL_EFFECT_LABELS,
  PATHWAY_SKILL_KEYS,
  PATHWAY_VISUAL_THEMES,
  type PathwayProfileSpec,
  type PathwaySkillSpec,
} from "@/lib/game/pathway-catalog";
import { cn } from "@/lib/utils";

export interface GmPathwaysManagerProps {
  profiles: readonly PathwayProfileSpec[];
  dbReady?: boolean;
}

function PathwayIcon({
  pathway,
  className = "size-4",
}: {
  pathway: ActivePathway;
  className?: string;
}) {
  if (pathway === "FLAMUS") {
    return <FlameIcon aria-hidden="true" className={className} />;
  }
  if (pathway === "AQUAMUS") {
    return <DropletsIcon aria-hidden="true" className={className} />;
  }
  return <LeafIcon aria-hidden="true" className={className} />;
}

function getPathwayTagTone(pathway: ActivePathway): GmTagTone {
  if (pathway === "FLAMUS") return "red";
  if (pathway === "AQUAMUS") return "blue";
  return "green";
}

function buildEffectBadges(skill: PathwaySkillSpec): Array<{ label: string; value: string }> {
  const badges: Array<{ label: string; value: string }> = [];

  if (skill.effectType === "ENERGY_SLASH") {
    badges.push(
      { label: "Range", value: `${skill.rangePx}px` },
      { label: "Speed", value: `${skill.projectileSpeed} px/s` },
      { label: "Knockback", value: `${skill.knockbackPx}px` },
      { label: "Launch", value: `${skill.launchDurationSeconds}s` },
    );
    if (skill.slowDurationSeconds > 0 && skill.slowFactor < 1) {
      badges.push({
        label: "Slow",
        value: `${Math.round((1 - skill.slowFactor) * 100)}% (${skill.slowDurationSeconds}s)`,
      });
    }
  } else if (skill.effectType === "FIREBALL_AOE") {
    badges.push(
      { label: "Range", value: `${skill.rangePx}px` },
      { label: "Speed", value: `${skill.projectileSpeed} px/s` },
      { label: "Blast Radius", value: `${skill.radiusPx}px` },
      { label: "Knockback", value: `${skill.knockbackPx}px` },
    );
    if (skill.burnDurationSeconds > 0 && skill.burnDamageMultiplier > 0) {
      badges.push({
        label: "Burn",
        value: `${skill.burnDamageMultiplier}x (${skill.burnDurationSeconds}s)`,
      });
    }
  } else if (skill.effectType === "WHIRLPOOL_AURA") {
    badges.push(
      { label: "Radius", value: `${skill.radiusPx}px` },
      { label: "Pull", value: `${skill.pullStrength} px/s` },
      { label: "Tick", value: `${skill.tickIntervalSeconds}s` },
    );
    if (skill.slowDurationSeconds > 0 && skill.slowFactor < 1) {
      badges.push({
        label: "Slow",
        value: `${Math.round((1 - skill.slowFactor) * 100)}%`,
      });
    }
  } else if (skill.effectType === "REGEN_AURA") {
    badges.push(
      { label: "HP / tick", value: `+${skill.hpRestorePerTick}` },
      { label: "Mana / tick", value: `+${skill.manaRestorePerTick}` },
      { label: "Tick", value: `${skill.tickIntervalSeconds}s` },
    );
  } else if (skill.effectType === "FLAME_CLOAK") {
    badges.push(
      { label: "Aura Radius", value: `${skill.radiusPx}px` },
      { label: "Tick", value: `${skill.tickIntervalSeconds}s` },
      {
        label: "Skill Boost",
        value: `+${Math.round((skill.skillDamageBoostMultiplier - 1) * 100)}%`,
      },
      {
        label: "Burn DoT",
        value: `${skill.burnDamageMultiplier}x (${skill.burnDurationSeconds}s)`,
      },
    );
  } else if (skill.effectType === "WATER_GLIDE") {
    badges.push(
      { label: "Speed", value: `${skill.speedMultiplier}x` },
      { label: "Damage", value: "None (0)" },
    );
  } else if (skill.effectType === "THORN_BARRAGE") {
    badges.push(
      { label: "Thorns / Volley", value: `${skill.projectileCount}` },
      { label: "Interval", value: `${skill.tickIntervalSeconds}s` },
      { label: "Range", value: `${skill.rangePx}px` },
      { label: "Speed", value: `${skill.projectileSpeed} px/s` },
    );
  }

  return badges;
}

function NumberField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = "any",
}: {
  id: string;
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: string | number;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className={GM_PARCHMENT_LABEL_CLASS}>
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => {
          const parsed = Number(event.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        className={GM_PARCHMENT_INPUT_CLASS}
      />
    </div>
  );
}

function PathwayProfileEditorDialog({
  profile,
  open,
  onOpenChange,
  onSaved,
}: {
  profile: PathwayProfileSpec | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = React.useState(profile?.title ?? "");
  const [subtitle, setSubtitle] = React.useState(profile?.subtitle ?? "");
  const [lore, setLore] = React.useState(profile?.lore ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  if (!profile) return null;
  const visual = PATHWAY_VISUAL_THEMES[profile.pathway];

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await updateGmPathwayProfileAction({
        pathway: profile.pathway,
        title,
        subtitle,
        lore,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSaved(res.message);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor={visual.ribbonColor}
              icon={<PathwayIcon pathway={profile.pathway} className="size-4" />}
              title={`Edit ${profile.pathway} Overview`}
              description="Customize the Pathway display title, subtitle, and lore shown to players when awakening."
            />

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {error && (
                <div role="alert" className={GM_MODAL_ERROR_CLASS}>
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label
                    htmlFor="gm-pathway-title"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Pathway Title
                  </Label>
                  <Input
                    id="gm-pathway-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={48}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor="gm-pathway-subtitle"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Subtitle
                  </Label>
                  <Input
                    id="gm-pathway-subtitle"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    maxLength={80}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="gm-pathway-lore"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Overview Lore
                </Label>
                <Textarea
                  id="gm-pathway-lore"
                  rows={4}
                  value={lore}
                  onChange={(e) => setLore(e.target.value)}
                  maxLength={800}
                  required
                  className={GM_PARCHMENT_TEXTAREA_CLASS}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t-2 border-[#8a6030]/35 pt-3">
                <GmActionButton
                  type="button"
                  variant="red"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </GmActionButton>
                <GmActionButton
                  type="submit"
                  variant="blue"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Saving..." : "Save Pathway"}
                </GmActionButton>
              </div>
            </form>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}

function PathwaySkillEditorDialog({
  skill,
  open,
  onOpenChange,
  onSaved,
}: {
  skill: PathwaySkillSpec | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = React.useState<PathwaySkillSpec | null>(skill);
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  if (!skill || !form) return null;

  const visual = PATHWAY_VISUAL_THEMES[skill.pathway];
  const keyLabel = PATHWAY_SKILL_KEYS[skill.slotNumber];

  const updateField = <K extends keyof PathwaySkillSpec>(
    key: K,
    value: PathwaySkillSpec[K],
  ) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await updateGmPathwaySkillAction({
        id: form.id,
        name: form.name,
        description: form.description,
        effectSummary: form.effectSummary,
        manaCost: form.manaCost,
        damageMultiplier: form.damageMultiplier,
        castTimeSeconds: form.castTimeSeconds,
        cooldownSeconds: form.cooldownSeconds,
        durationSeconds: form.durationSeconds,
        tickIntervalSeconds: form.tickIntervalSeconds,
        projectileSpeed: form.projectileSpeed,
        rangePx: form.rangePx,
        radiusPx: form.radiusPx,
        knockbackPx: form.knockbackPx,
        launchDurationSeconds: form.launchDurationSeconds,
        pullStrength: form.pullStrength,
        slowFactor: form.slowFactor,
        slowDurationSeconds: form.slowDurationSeconds,
        hpRestorePerTick: form.hpRestorePerTick,
        manaRestorePerTick: form.manaRestorePerTick,
        speedMultiplier: form.speedMultiplier,
        skillDamageBoostMultiplier: form.skillDamageBoostMultiplier,
        burnDamageMultiplier: form.burnDamageMultiplier,
        burnDurationSeconds: form.burnDurationSeconds,
        projectileCount: form.projectileCount,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSaved(res.message);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(GM_DIALOG_CONTENT_CLASS, "sm:max-w-2xl")}
      >
        <GamePanel
          variant="banner"
          scale="sm"
          className="ts-mobile-frame w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.9)]"
          style={GM_BANNER_MODAL_STYLE}
        >
          <div className="space-y-4">
            <GmModalHeader
              ribbonColor={visual.ribbonColor}
              icon={<PathwayIcon pathway={skill.pathway} className="size-4" />}
              title={`Edit Skill ${skill.slotNumber} [${keyLabel}] — ${skill.name}`}
              description={`${PATHWAY_SKILL_EFFECT_LABELS[skill.effectType]} · Changes apply immediately to players after reload/next session.`}
            />

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className={GM_MODAL_ERROR_CLASS}>
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label
                    htmlFor="gm-skill-name"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Skill Name
                  </Label>
                  <Input
                    id="gm-skill-name"
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    maxLength={64}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor="gm-skill-effect-summary"
                    className={GM_PARCHMENT_LABEL_CLASS}
                  >
                    Effect Summary Badge
                  </Label>
                  <Input
                    id="gm-skill-effect-summary"
                    value={form.effectSummary}
                    onChange={(e) =>
                      updateField("effectSummary", e.target.value)
                    }
                    maxLength={80}
                    required
                    className={GM_PARCHMENT_INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="gm-skill-description"
                  className={GM_PARCHMENT_LABEL_CLASS}
                >
                  Skill Description
                </Label>
                <Textarea
                  id="gm-skill-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  maxLength={500}
                  required
                  className={GM_PARCHMENT_TEXTAREA_CLASS}
                />
              </div>

              <fieldset className={cn(GM_PARCHMENT_INSET_CLASS, "space-y-2.5 p-3")}>
                <legend className="px-1 text-xs font-bold tracking-wide text-[#3a230c] uppercase">
                  Core Combat Parameters
                </legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <NumberField
                    id="gm-skill-mana"
                    label="Mana Cost"
                    value={form.manaCost}
                    min={0}
                    max={500}
                    step={1}
                    onChange={(v) => updateField("manaCost", v)}
                  />
                  <NumberField
                    id="gm-skill-damage"
                    label="Damage (x ATK)"
                    value={form.damageMultiplier}
                    min={0}
                    max={20}
                    step={0.05}
                    onChange={(v) => updateField("damageMultiplier", v)}
                  />
                  <NumberField
                    id="gm-skill-cast-time"
                    label="Cast Time (s)"
                    value={form.castTimeSeconds}
                    min={0}
                    max={10}
                    step={0.05}
                    onChange={(v) => updateField("castTimeSeconds", v)}
                  />
                  <NumberField
                    id="gm-skill-cooldown"
                    label="Cooldown (s)"
                    value={form.cooldownSeconds}
                    min={0.1}
                    max={120}
                    step={0.1}
                    onChange={(v) => updateField("cooldownSeconds", v)}
                  />
                  <NumberField
                    id="gm-skill-duration"
                    label="Duration (s)"
                    value={form.durationSeconds}
                    min={0}
                    max={60}
                    step={0.1}
                    onChange={(v) => updateField("durationSeconds", v)}
                  />
                  <NumberField
                    id="gm-skill-tick"
                    label="Tick Interval (s)"
                    value={form.tickIntervalSeconds}
                    min={0}
                    max={10}
                    step={0.05}
                    onChange={(v) => updateField("tickIntervalSeconds", v)}
                  />
                </div>
              </fieldset>

              <fieldset className={cn(GM_PARCHMENT_INSET_CLASS, "space-y-2.5 p-3")}>
                <legend className="px-1 text-xs font-bold tracking-wide text-[#3a230c] uppercase">
                  Effect Tuning
                </legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(form.effectType === "ENERGY_SLASH" ||
                    form.effectType === "FIREBALL_AOE" ||
                    form.effectType === "THORN_BARRAGE") && (
                    <>
                      <NumberField
                        id="gm-skill-range"
                        label="Range (px)"
                        value={form.rangePx}
                        min={0}
                        max={640}
                        step={5}
                        onChange={(v) => updateField("rangePx", v)}
                      />
                      <NumberField
                        id="gm-skill-speed"
                        label="Projectile Speed (px/s)"
                        value={form.projectileSpeed}
                        min={0}
                        max={900}
                        step={10}
                        onChange={(v) => updateField("projectileSpeed", v)}
                      />
                    </>
                  )}

                  <NumberField
                    id="gm-skill-radius"
                    label="Radius (px)"
                    value={form.radiusPx}
                    min={0}
                    max={240}
                    step={2}
                    onChange={(v) => updateField("radiusPx", v)}
                  />

                  {(form.effectType === "ENERGY_SLASH" ||
                    form.effectType === "FIREBALL_AOE" ||
                    form.effectType === "FLAME_CLOAK" ||
                    form.effectType === "THORN_BARRAGE") && (
                    <NumberField
                      id="gm-skill-knockback"
                      label="Knockback (px)"
                      value={form.knockbackPx}
                      min={0}
                      max={200}
                      step={2}
                      onChange={(v) => updateField("knockbackPx", v)}
                    />
                  )}

                  {(form.effectType === "ENERGY_SLASH" ||
                    form.effectType === "FIREBALL_AOE") && (
                    <NumberField
                      id="gm-skill-launch"
                      label="Launch Duration (s)"
                      value={form.launchDurationSeconds}
                      min={0}
                      max={5}
                      step={0.05}
                      onChange={(v) => updateField("launchDurationSeconds", v)}
                    />
                  )}

                  {form.effectType === "WHIRLPOOL_AURA" && (
                    <NumberField
                      id="gm-skill-pull"
                      label="Pull Strength (px/s)"
                      value={form.pullStrength}
                      min={0}
                      max={300}
                      step={5}
                      onChange={(v) => updateField("pullStrength", v)}
                    />
                  )}

                  {(form.effectType === "ENERGY_SLASH" ||
                    form.effectType === "WHIRLPOOL_AURA" ||
                    form.effectType === "THORN_BARRAGE") && (
                    <>
                      <NumberField
                        id="gm-skill-slow-factor"
                        label="Slow Factor (0.1–1)"
                        value={form.slowFactor}
                        min={0.1}
                        max={1}
                        step={0.05}
                        onChange={(v) => updateField("slowFactor", v)}
                      />
                      <NumberField
                        id="gm-skill-slow-duration"
                        label="Slow Duration (s)"
                        value={form.slowDurationSeconds}
                        min={0}
                        max={15}
                        step={0.1}
                        onChange={(v) => updateField("slowDurationSeconds", v)}
                      />
                    </>
                  )}

                  {form.effectType === "REGEN_AURA" && (
                    <>
                      <NumberField
                        id="gm-skill-hp-restore"
                        label="HP Restore / tick"
                        value={form.hpRestorePerTick}
                        min={0}
                        max={999}
                        step={1}
                        onChange={(v) => updateField("hpRestorePerTick", v)}
                      />
                      <NumberField
                        id="gm-skill-mana-restore"
                        label="Mana Restore / tick"
                        value={form.manaRestorePerTick}
                        min={0}
                        max={999}
                        step={1}
                        onChange={(v) => updateField("manaRestorePerTick", v)}
                      />
                    </>
                  )}

                  {form.effectType === "FLAME_CLOAK" && (
                    <>
                      <NumberField
                        id="gm-skill-dmg-boost"
                        label="Skill DMG Boost (x)"
                        value={form.skillDamageBoostMultiplier}
                        min={1}
                        max={5}
                        step={0.05}
                        onChange={(v) =>
                          updateField("skillDamageBoostMultiplier", v)
                        }
                      />
                      <NumberField
                        id="gm-skill-burn-mult"
                        label="Burn DMG (x ATK)"
                        value={form.burnDamageMultiplier}
                        min={0}
                        max={5}
                        step={0.05}
                        onChange={(v) => updateField("burnDamageMultiplier", v)}
                      />
                      <NumberField
                        id="gm-skill-burn-dur"
                        label="Burn Duration (s)"
                        value={form.burnDurationSeconds}
                        min={0}
                        max={20}
                        step={0.2}
                        onChange={(v) => updateField("burnDurationSeconds", v)}
                      />
                    </>
                  )}

                  {form.effectType === "FIREBALL_AOE" && (
                    <>
                      <NumberField
                        id="gm-skill-burn-mult"
                        label="Burn DMG (x ATK)"
                        value={form.burnDamageMultiplier}
                        min={0}
                        max={5}
                        step={0.05}
                        onChange={(v) => updateField("burnDamageMultiplier", v)}
                      />
                      <NumberField
                        id="gm-skill-burn-dur"
                        label="Burn Duration (s)"
                        value={form.burnDurationSeconds}
                        min={0}
                        max={20}
                        step={0.2}
                        onChange={(v) => updateField("burnDurationSeconds", v)}
                      />
                    </>
                  )}

                  {form.effectType === "WATER_GLIDE" && (
                    <NumberField
                      id="gm-skill-move-speed"
                      label="Move Speed (x)"
                      value={form.speedMultiplier}
                      min={1}
                      max={4}
                      step={0.05}
                      onChange={(v) => updateField("speedMultiplier", v)}
                    />
                  )}

                  {form.effectType === "THORN_BARRAGE" && (
                    <NumberField
                      id="gm-skill-proj-count"
                      label="Thorns per Volley"
                      value={form.projectileCount}
                      min={1}
                      max={24}
                      step={1}
                      onChange={(v) => updateField("projectileCount", v)}
                    />
                  )}
                </div>
              </fieldset>

              <div className="flex flex-wrap justify-end gap-2 border-t-2 border-[#8a6030]/35 pt-3">
                <GmActionButton
                  type="button"
                  variant="red"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </GmActionButton>
                <GmActionButton
                  type="submit"
                  variant="blue"
                  size="sm"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Saving..." : "Save Skill"}
                </GmActionButton>
              </div>
            </form>
          </div>
        </GamePanel>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Game Master console manager for viewing and tuning all 3 Pathways (`Flamus`,
 * `Aquamus`, `Bloomus`) and their 9 skills (`[K]`, `[U]`, `[I]`).
 */
export function GmPathwaysManager({
  profiles,
  dbReady = true,
}: GmPathwaysManagerProps) {
  const router = useRouter();
  const { isLight } = useGmTheme();
  const t = getGmThemeClasses(isLight);

  const [editingProfile, setEditingProfile] =
    React.useState<PathwayProfileSpec | null>(null);
  const [editingSkill, setEditingSkill] =
    React.useState<PathwaySkillSpec | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = React.useState(false);
  const [isResetting, setIsResetting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const totalSkills = profiles.reduce(
    (sum, profile) => sum + profile.skills.length,
    0,
  );

  const handleSaved = (message: string) => {
    setFeedback({ kind: "success", text: message });
    router.refresh();
  };

  const handleConfirmReset = async () => {
    setIsResetting(true);
    setFeedback(null);
    try {
      const res = await resetGmPathwaysAction();
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setFeedback({ kind: "success", text: res.message });
      router.refresh();
    } finally {
      setIsResetting(false);
      setConfirmResetOpen(false);
    }
  };

  return (
    <div className="space-y-5">
      {!dbReady && (
        <GmFeedbackBanner
          kind="error"
          text="Pathway database tables are not initialized yet (read-only fallback active). Run `npx prisma migrate deploy` to enable saving edits."
        />
      )}

      {feedback && (
        <GmFeedbackBanner kind={feedback.kind} text={feedback.text} />
      )}

      {/* Top Toolbar */}
      <GamePanel
        variant={t.toolbarVariant}
        scale="sm"
        className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
        style={t.toolbarStyle}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <p className={t.toolbarMetaMonoClass}>
            {profiles.length} Pathways · {totalSkills} Skills ([K] · [U] · [I])
          </p>

          <GmActionButton
            type="button"
            variant="red"
            size="sm"
            disabled={!dbReady || isResetting}
            icon={<RotateCcwIcon aria-hidden="true" className="size-3.5" />}
            onClick={() => setConfirmResetOpen(true)}
          >
            {isResetting ? "Restoring..." : "Restore Defaults"}
          </GmActionButton>
        </div>
      </GamePanel>

      {/* Pathway Sections */}
      <div className="space-y-5">
        {profiles.map((profile) => {
          const visual = PATHWAY_VISUAL_THEMES[profile.pathway];
          const tone = getPathwayTagTone(profile.pathway);

          return (
            <GamePanel
              key={profile.pathway}
              variant={t.surfaceVariant}
              scale="sm"
              className="ts-mobile-frame drop-shadow-[0_10px_22px_rgba(0,0,0,0.32)]"
              style={t.surfaceStyle}
            >
              <div className="space-y-4">
                {/* Pathway Header & Overview */}
                <div
                  className={cn(
                    "flex flex-wrap items-start justify-between gap-3 border-b pb-3",
                    t.dividerClass,
                  )}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <GameRibbonTitle
                        color={visual.ribbonColor}
                        size="small"
                        as="h2"
                        className="gap-1.5"
                      >
                        <PathwayIcon
                          pathway={profile.pathway}
                          className="size-4"
                        />
                        <span>{profile.title}</span>
                      </GameRibbonTitle>
                      <GmTag tone={tone} className="font-mono">
                        {profile.pathway}
                      </GmTag>
                    </div>
                    <p className={cn("text-sm font-semibold", t.accentTextClass)}>
                      {profile.subtitle}
                    </p>
                    <p
                      className={cn(
                        "max-w-3xl text-sm leading-relaxed",
                        t.bodyTextClass,
                      )}
                    >
                      {profile.lore}
                    </p>
                  </div>

                  <GmActionButton
                    type="button"
                    variant="blue"
                    size="xs"
                    disabled={!dbReady}
                    icon={<PencilIcon aria-hidden="true" className="size-3" />}
                    onClick={() => setEditingProfile(profile)}
                  >
                    Edit Pathway
                  </GmActionButton>
                </div>

                {/* 3 Skills Grid */}
                <div className="grid gap-3 md:grid-cols-3">
                  {profile.skills.map((skill) => {
                    const keyLabel = PATHWAY_SKILL_KEYS[skill.slotNumber];
                    const effectBadges = buildEffectBadges(skill);

                    return (
                      <div
                        key={skill.id}
                        className={cn(
                          t.insetClass,
                          "flex flex-col justify-between gap-3 p-3.5",
                        )}
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <GmTag tone="gold" className="font-mono">
                                Skill {skill.slotNumber} [{keyLabel}]
                              </GmTag>
                              <GmTag tone={tone}>{skill.effectSummary}</GmTag>
                            </div>
                          </div>

                          <h3
                            className={cn(
                              "flex items-center gap-1.5 text-base font-bold",
                              t.headingTextClass,
                            )}
                          >
                            <SparklesIcon
                              aria-hidden="true"
                              className="size-3.5 shrink-0 opacity-80"
                            />
                            <span>{skill.name}</span>
                          </h3>

                          <p
                            className={cn(
                              "text-xs leading-relaxed",
                              t.bodyTextClass,
                            )}
                          >
                            {skill.description}
                          </p>

                          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                            <div className="rounded border border-current/15 px-2 py-1">
                              <span className={cn("block opacity-75", t.mutedTextClass)}>
                                Damage
                              </span>
                              <span className="font-mono font-bold">
                                {skill.damageMultiplier > 0
                                  ? `${skill.damageMultiplier}x ATK`
                                  : "0 (Utility)"}
                              </span>
                            </div>
                            <div className="rounded border border-current/15 px-2 py-1">
                              <span className={cn("block opacity-75", t.mutedTextClass)}>
                                Cast Time
                              </span>
                              <span className="font-mono font-bold">
                                {skill.castTimeSeconds}s
                              </span>
                            </div>
                            <div className="rounded border border-current/15 px-2 py-1">
                              <span className={cn("block opacity-75", t.mutedTextClass)}>
                                Cooldown
                              </span>
                              <span className="font-mono font-bold">
                                {skill.cooldownSeconds}s
                              </span>
                            </div>
                            <div className="rounded border border-current/15 px-2 py-1">
                              <span className={cn("block opacity-75", t.mutedTextClass)}>
                                Mana Cost
                              </span>
                              <span className="font-mono font-bold">
                                {skill.manaCost} MN
                              </span>
                            </div>
                            {skill.durationSeconds > 0 && (
                              <div className="col-span-2 rounded border border-current/15 px-2 py-1">
                                <span className={cn("block opacity-75", t.mutedTextClass)}>
                                  Duration
                                </span>
                                <span className="font-mono font-bold">
                                  {skill.durationSeconds}s
                                </span>
                              </div>
                            )}
                          </div>

                          {effectBadges.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {effectBadges.map((badge) => (
                                <span
                                  key={badge.label}
                                  className="rounded border border-current/20 px-1.5 py-0.5 font-mono text-[10px]"
                                >
                                  {badge.label}: <strong>{badge.value}</strong>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div
                          className={cn(
                            "flex justify-end border-t pt-2.5",
                            t.dividerClass,
                          )}
                        >
                          <GmActionButton
                            type="button"
                            variant="blue"
                            size="xs"
                            disabled={!dbReady}
                            aria-label={`Edit ${profile.title} Skill ${skill.slotNumber} ${skill.name}`}
                            icon={
                              <PencilIcon aria-hidden="true" className="size-3" />
                            }
                            onClick={() => setEditingSkill(skill)}
                          >
                            Edit Skill
                          </GmActionButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </GamePanel>
          );
        })}
      </div>

      <PathwayProfileEditorDialog
        key={`profile-${editingProfile?.pathway ?? "none"}-${editingProfile ? "open" : "closed"}`}
        profile={editingProfile}
        open={Boolean(editingProfile)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setEditingProfile(null);
        }}
        onSaved={handleSaved}
      />

      <PathwaySkillEditorDialog
        key={`skill-${editingSkill?.id ?? "none"}-${editingSkill ? "open" : "closed"}`}
        skill={editingSkill}
        open={Boolean(editingSkill)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setEditingSkill(null);
        }}
        onSaved={handleSaved}
      />

      <GmConfirmDialog
        open={confirmResetOpen}
        onOpenChange={(nextOpen) => {
          if (!isResetting) setConfirmResetOpen(nextOpen);
        }}
        title="Restore Default Pathways"
        description="Reset all 3 Pathways (Flamus, Aquamus, Bloomus) and all 9 skills back to their default stats, descriptions, cast times, cooldowns, and effects?"
        confirmLabel="Restore Defaults"
        pendingLabel="Restoring..."
        isPending={isResetting}
        onConfirm={handleConfirmReset}
      />
    </div>
  );
}
