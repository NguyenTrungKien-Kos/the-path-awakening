import type { MonsterInstance } from "@/lib/game/engine/monster-ai";
import type {
  PlayerSimulationState,
  SkillProjectile,
  VisualEffect,
} from "@/lib/game/engine/world-simulation";
import { PATHWAY_VISUAL_THEMES } from "@/lib/game/pathway-catalog";

/**
 * Draws ground-level active skill auras beneath the player:
 * - Aquamus Skill 2: spinning circular whirlpool vortex (5s)
 * - Bloomus Skill 2: emerald healing sanctuary aura (5s)
 * - Aquamus Skill 3: flowing cyan water glide stream under the player's feet (7s)
 * - Flamus Skill 3: fiery outer scorch circle (7s)
 * - Bloomus Skill 3: subtle rotating emerald thorn ring (7s)
 */
export function drawPlayerSkillGroundAuras(
  ctx: CanvasRenderingContext2D,
  player: PlayerSimulationState,
  elapsedTime: number,
): void {
  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const footY = player.y + player.height;
  const { whirlpool, regen, flameCloak, waterGlide, thornBarrage } =
    player.activeBuffs;

  // Aquamus Skill 2: Spinning circular whirlpool vortex
  if (whirlpool && whirlpool.remaining > 0) {
    const r = whirlpool.radiusPx;
    const pulse = Math.sin(elapsedTime * 8) * 1.8;

    ctx.save();
    ctx.translate(cx, cy);

    // Translucent ocean vortex disc
    ctx.fillStyle = "rgba(14, 165, 233, 0.18)";
    ctx.beginPath();
    ctx.arc(0, 0, r + pulse * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Outer foam border
    ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Spinning spiral water ribbons
    ctx.rotate(whirlpool.angle);
    for (let arm = 0; arm < 3; arm += 1) {
      const baseAngle = (arm / 3) * Math.PI * 2;
      ctx.strokeStyle =
        arm % 2 === 0 ? "rgba(125, 211, 252, 0.85)" : "rgba(2, 132, 199, 0.8)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let step = 0; step <= 14; step += 1) {
        const t = step / 14;
        const spiralR = r * (0.18 + t * 0.78);
        const theta = baseAngle + t * Math.PI * 1.15;
        const px = Math.cos(theta) * spiralR;
        const py = Math.sin(theta) * spiralR;
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // White foam droplet along outer rim
      const tipTheta = baseAngle + Math.PI * 1.15;
      ctx.fillStyle = "rgba(224, 242, 254, 0.9)";
      ctx.beginPath();
      ctx.arc(
        Math.cos(tipTheta) * (r * 0.92),
        Math.sin(tipTheta) * (r * 0.92),
        2.1,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Inner bright vortex eye
    ctx.strokeStyle = "rgba(224, 242, 254, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(8, r * 0.34), 0, Math.PI * 1.5);
    ctx.stroke();

    ctx.restore();
  }

  // Bloomus Skill 2: Rejuvenating botanical healing aura
  if (regen && regen.remaining > 0) {
    const r = regen.radiusPx;
    const pulse = 0.88 + Math.sin(elapsedTime * 5.5) * 0.12;

    ctx.save();
    ctx.fillStyle = "rgba(74, 222, 128, 0.16)";
    ctx.beginPath();
    ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(134, 239, 172, 0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(34, 197, 94, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.62, elapsedTime * 1.5, elapsedTime * 1.5 + Math.PI * 1.65);
    ctx.stroke();

    // Rising healing sparkles
    for (let i = 0; i < 6; i += 1) {
      const phase = (elapsedTime * 1.1 + i * 0.17) % 1;
      const angle = i * ((Math.PI * 2) / 6) + elapsedTime * 0.9;
      const sx = cx + Math.cos(angle) * (r * 0.58);
      const sy = footY - phase * 26;
      ctx.globalAlpha = 1 - phase;
      ctx.fillStyle = i % 2 === 0 ? "#bbf7d0" : "#7dd3fc";
      ctx.fillRect(sx - 1, sy - 1, 2.2, 2.2);
    }
    ctx.restore();
  }

  // Flamus Skill 3: Outer scorch aura ring
  if (flameCloak && flameCloak.remaining > 0) {
    const r = flameCloak.radiusPx;
    const pulse = Math.sin(elapsedTime * 11) * 1.6;

    ctx.save();
    ctx.fillStyle = "rgba(239, 68, 68, 0.14)";
    ctx.beginPath();
    ctx.arc(cx, cy, r + pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(249, 115, 22, 0.72)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r + pulse * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Aquamus Skill 3: Flowing high-speed water stream beneath player's feet
  if (waterGlide && waterGlide.remaining > 0) {
    ctx.save();
    ctx.translate(cx, footY - 1);

    const wave = Math.sin(elapsedTime * 14) * 1.8;
    ctx.fillStyle = "rgba(2, 132, 199, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 17 + wave * 0.4, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(125, 211, 252, 0.92)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 - wave * 0.3, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(240, 249, 255, 0.9)";
    ctx.beginPath();
    ctx.ellipse(-3 + wave * 0.5, -1, 5, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(4 - wave * 0.4, 1.8, 4.5, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Bloomus Skill 3: Spinning emerald thorn aura ring
  if (thornBarrage && thornBarrage.remaining > 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(elapsedTime * 3.5);
    ctx.strokeStyle = "rgba(34, 197, 94, 0.65)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.14) * 18, Math.sin(a - 0.14) * 18);
      ctx.lineTo(Math.cos(a) * 25, Math.sin(a) * 25);
      ctx.lineTo(Math.cos(a + 0.14) * 18, Math.sin(a + 0.14) * 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Draws foreground flame tongues wrapping tightly around the player during
 * Flamus Skill 3 (Inferno Shroud) and a cast progress bar when casting.
 */
export function drawPlayerSkillForegroundEffects(
  ctx: CanvasRenderingContext2D,
  player: PlayerSimulationState,
  elapsedTime: number,
): void {
  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;

  // Orbiting animated flames wrapping around the player
  const flameCloak = player.activeBuffs.flameCloak;
  if (flameCloak && flameCloak.remaining > 0) {
    ctx.save();
    for (let i = 0; i < 6; i += 1) {
      const orbit = elapsedTime * 7.2 + (i / 6) * Math.PI * 2;
      const fx = cx + Math.cos(orbit) * 11;
      const fy = cy + Math.sin(orbit) * 7 - 2;
      const flicker = 4 + Math.sin(elapsedTime * 18 + i * 2.1) * 1.8;

      ctx.fillStyle = i % 2 === 0 ? "rgba(239, 68, 68, 0.88)" : "rgba(249, 115, 22, 0.88)";
      ctx.beginPath();
      ctx.moveTo(fx - 3.5, fy + 2);
      ctx.lineTo(fx, fy - flicker - 3);
      ctx.lineTo(fx + 3.5, fy + 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(254, 240, 138, 0.92)";
      ctx.beginPath();
      ctx.moveTo(fx - 1.6, fy + 1.5);
      ctx.lineTo(fx, fy - flicker * 0.55 - 1);
      ctx.lineTo(fx + 1.6, fy + 1.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Cast time progress indicator beneath player
  if (player.activeCast && player.activeCast.duration > 0) {
    const progress = Math.max(
      0,
      Math.min(1, 1 - player.activeCast.remaining / player.activeCast.duration),
    );
    const theme = PATHWAY_VISUAL_THEMES[player.activeCast.skill.pathway];
    const barW = 24;
    const barH = 3;
    const barX = cx - barW / 2;
    const barY = player.y + player.height + 4;

    ctx.save();
    ctx.fillStyle = "rgba(11, 12, 20, 0.88)";
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = theme.primaryHex;
    ctx.fillRect(barX, barY, Math.round(barW * progress), barH);
    ctx.restore();
  }
}

/**
 * Renders player skill projectiles:
 * - `energy-slash` (Skill 1 K): bright white crescent blade with vibrant red/blue/green glowing border
 * - `fireball` (Flamus Skill 2 U): large glowing molten fireball with flickering corona
 * - `thorn` (Bloomus Skill 3 I): razor-sharp radial emerald spike needle
 */
export function drawSkillProjectile(
  ctx: CanvasRenderingContext2D,
  proj: SkillProjectile,
  elapsedTime: number,
): void {
  const theme = PATHWAY_VISUAL_THEMES[proj.pathway];

  if (proj.kind === "energy-slash") {
    const r = Math.max(12, proj.radiusPx * 0.9);
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(proj.angle);

    // Outer vivid glow aura
    ctx.strokeStyle = theme.glowHex;
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-6, 0, r, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    // Vibrant colored edge border (red / ocean blue / green)
    ctx.strokeStyle = theme.borderHex;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(-6, 0, r, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();

    // Blazing pure white energy core
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(-5, 0, r, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.stroke();

    // Leading razor gleam at center tip
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(r - 4.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  if (proj.kind === "fireball") {
    const pulse = 1 + Math.sin(elapsedTime * 22 + proj.id) * 0.1;
    const coreR = proj.radiusPx * pulse;

    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(proj.angle);

    // Trailing flame tail
    ctx.fillStyle = "rgba(239, 68, 68, 0.7)";
    ctx.beginPath();
    ctx.moveTo(-coreR * 1.9, 0);
    ctx.lineTo(-coreR * 0.3, -coreR * 0.9);
    ctx.lineTo(-coreR * 0.3, coreR * 0.9);
    ctx.closePath();
    ctx.fill();

    // Outer fiery halo
    ctx.fillStyle = "rgba(239, 68, 68, 0.38)";
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Orange flame body
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // Red-gold ring edge
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 1.1, 0, Math.PI * 2);
    ctx.stroke();

    // Bright molten yellow-white core
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(coreR * 0.15, 0, coreR * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(coreR * 0.25, -coreR * 0.1, coreR * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  // Bloomus Skill 3: sharp radial thorn needle
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(proj.angle);

  ctx.fillStyle = "#14532d";
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-3, -4);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-3, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#4ade80";
  ctx.beginPath();
  ctx.moveTo(7.5, 0);
  ctx.lineTo(-2.5, -2.6);
  ctx.lineTo(-4.5, 0);
  ctx.lineTo(-2.5, 2.6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ecfdf5";
  ctx.beginPath();
  ctx.moveTo(6.5, 0);
  ctx.lineTo(1, -1);
  ctx.lineTo(1, 1);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draws special circular fireball explosion & water-wake effects.
 * Returns true if the effect was handled.
 */
export function drawSpecialSkillVisualEffect(
  ctx: CanvasRenderingContext2D,
  effect: VisualEffect,
): boolean {
  const progress = Math.max(0, Math.min(1, effect.ttl / effect.maxTtl));
  const expansion = 1 - progress;

  if (effect.kind === "fireball-explosion") {
    const r = effect.radius;
    ctx.save();
    ctx.globalAlpha = progress;

    // Outer circular fiery blast fill
    ctx.fillStyle = "rgba(239, 68, 68, 0.36)";
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, r * (0.45 + expansion * 0.6), 0, Math.PI * 2);
    ctx.fill();

    // Inner bright orange core
    ctx.fillStyle = "rgba(249, 115, 22, 0.55)";
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, r * (0.28 + expansion * 0.45), 0, Math.PI * 2);
    ctx.fill();

    // Molten white-yellow center flash
    if (progress > 0.35) {
      ctx.fillStyle = "rgba(254, 240, 138, 0.78)";
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, r * 0.32 * progress, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp outer shockwave ring matching full AoE radius
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 3 * progress + 1;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, r * (0.55 + expansion * 0.45), 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    return true;
  }

  if (effect.kind === "water-wake") {
    ctx.save();
    ctx.globalAlpha = progress * 0.85;
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(
      effect.x,
      effect.y,
      effect.radius * (0.5 + expansion * 0.8),
      effect.radius * (0.25 + expansion * 0.32),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.restore();
    return true;
  }

  return false;
}

/** Computes airborne vertical lift offset (px) for launched ("hất tung") monsters. */
export function computeMonsterLaunchOffsetPx(monster: MonsterInstance): number {
  if (monster.launchTimer <= 0 || monster.launchDuration <= 0) {
    return 0;
  }
  const progress = Math.max(
    0,
    Math.min(1, 1 - monster.launchTimer / monster.launchDuration),
  );
  const peakPx = monster.isBoss ? 7 : 15;
  return Math.sin(progress * Math.PI) * peakPx;
}

/** Draws ground shadow beneath airborne launched monster and flickering burn flames if burning. */
export function drawMonsterBurnIndicator(
  ctx: CanvasRenderingContext2D,
  monster: MonsterInstance,
  elapsedTime: number,
  liftOffsetPx: number,
): void {
  if (monster.burnTimer <= 0) return;

  const cx = monster.x + monster.width / 2;
  const topY = monster.y - liftOffsetPx;
  const flicker = 3 + Math.sin(elapsedTime * 20 + monster.id) * 1.5;

  ctx.save();
  ctx.fillStyle = "rgba(249, 115, 22, 0.9)";
  ctx.beginPath();
  ctx.moveTo(cx - 4, topY + 2);
  ctx.lineTo(cx, topY - flicker - 3);
  ctx.lineTo(cx + 4, topY + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.moveTo(cx - 2, topY + 1.5);
  ctx.lineTo(cx, topY - flicker * 0.55 - 1);
  ctx.lineTo(cx + 2, topY + 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the giant green slime falling from the sky onto a `slam-warning` telegraph circle,
 * using the animated slime sprite sheet with a procedural pixel-art fallback.
 */
export function drawGiantSlimeMeteorFall(
  ctx: CanvasRenderingContext2D,
  targetX: number,
  targetY: number,
  radius: number,
  progress: number,
  elapsedTime: number,
  drawSpriteSlime?: (
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    destSize: number,
    progress: number,
    elapsedTime: number,
  ) => boolean,
): void {
  const clamped = Math.max(0, Math.min(1, progress));
  const fallEase = Math.pow(clamped, 1.85);
  const startY = targetY - 165;
  const slimeY = startY + (targetY - startY) * fallEase;
  const giantSize = Math.max(66, radius * 1.48);

  // Vertical wind & slime trail streaks above the falling giant slime
  ctx.save();
  for (let i = -2; i <= 2; i += 1) {
    const streakX = targetX + i * (giantSize * 0.14);
    const streakLen = 18 + Math.abs(i % 2) * 10 + fallEase * 14;
    ctx.strokeStyle =
      i % 2 === 0 ? "rgba(134, 239, 172, 0.55)" : "rgba(74, 222, 128, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(streakX, slimeY - giantSize * 0.35);
    ctx.lineTo(streakX, slimeY - giantSize * 0.35 - streakLen);
    ctx.stroke();
  }
  ctx.restore();

  const drewSprite = drawSpriteSlime?.(
    ctx,
    targetX,
    slimeY,
    giantSize,
    clamped,
    elapsedTime,
  );
  if (drewSprite) {
    return;
  }

  // Procedural giant slime fallback
  const bodyRx = giantSize * 0.38 * (0.9 + fallEase * 0.18);
  const bodyRy = giantSize * 0.32 * (1.12 - fallEase * 0.16);
  ctx.save();
  ctx.fillStyle = "#14532d";
  ctx.beginPath();
  ctx.ellipse(targetX, slimeY - bodyRy * 0.3, bodyRx + 2, bodyRy + 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#22c55e";
  ctx.beginPath();
  ctx.ellipse(targetX, slimeY - bodyRy * 0.3, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#86efac";
  ctx.beginPath();
  ctx.ellipse(
    targetX - bodyRx * 0.25,
    slimeY - bodyRy * 0.58,
    bodyRx * 0.38,
    bodyRy * 0.22,
    -0.2,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.fillStyle = "#ef4444";
  ctx.fillRect(targetX - 7, slimeY - bodyRy * 0.25, 4, 4);
  ctx.fillRect(targetX + 3, slimeY - bodyRy * 0.25, 4, 4);
  ctx.restore();
}

/**
 * Draws the giant slime impact explosion for The Big Wrecker's circular telegraph slam:
 * combines the animated explosion clip with a toxic slime shockwave & radial splatter droplets.
 */
export function drawSlimeSlamExplosionEffect(
  ctx: CanvasRenderingContext2D,
  effect: VisualEffect,
  drawBossExplosion?: (
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    destSize: number,
    progress: number,
  ) => boolean,
): void {
  const progress = Math.max(0, Math.min(1, effect.ttl / effect.maxTtl));
  const expansion = 1 - progress;

  ctx.save();
  // Toxic slime blast ground splash & expanding shockwave
  ctx.globalAlpha = progress * 0.85;
  ctx.fillStyle = "rgba(74, 222, 128, 0.32)";
  ctx.beginPath();
  ctx.arc(effect.x, effect.y, effect.radius * (0.45 + expansion * 0.65), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#22c55e";
  ctx.lineWidth = 3 * progress + 1;
  ctx.beginPath();
  ctx.arc(effect.x, effect.y, effect.radius * (0.5 + expansion * 0.6), 0, Math.PI * 2);
  ctx.stroke();

  if (progress > 0.65) {
    ctx.fillStyle = "rgba(254, 240, 138, 0.72)";
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, effect.radius * 0.45 * progress, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const drewExplosion = drawBossExplosion?.(
    ctx,
    effect.x,
    effect.y,
    effect.radius * 2.1,
    expansion,
  );
  if (!drewExplosion) {
    ctx.save();
    ctx.globalAlpha = progress;
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(
      effect.x,
      effect.y,
      effect.radius * (0.35 + expansion * 0.85),
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.restore();
  }

  // Radial green slime splatter droplets bursting outward on impact
  ctx.save();
  ctx.globalAlpha = progress;
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + 0.25;
    const radialDist = effect.radius * (0.2 + expansion * (0.85 + (i % 3) * 0.14));
    const arcLift = Math.sin(expansion * Math.PI) * (10 + (i % 2) * 6);
    const dropX = effect.x + Math.cos(angle) * radialDist;
    const dropY = effect.y + Math.sin(angle) * radialDist - arcLift;
    const dropR = (3.4 - expansion * 1.8) * (i % 2 === 0 ? 1.15 : 0.85);
    ctx.fillStyle = i % 2 === 0 ? "#4ade80" : "#bbf7d0";
    ctx.beginPath();
    ctx.arc(dropX, dropY, Math.max(1.2, dropR), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
