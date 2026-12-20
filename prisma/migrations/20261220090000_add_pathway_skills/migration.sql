-- CreateTable
CREATE TABLE "pathway_profile" (
    "id" TEXT NOT NULL,
    "pathway" "PathwayType" NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "lore" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pathway_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pathway_skill" (
    "id" TEXT NOT NULL,
    "pathwayProfileId" TEXT NOT NULL,
    "pathway" "PathwayType" NOT NULL,
    "slotNumber" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "effectType" TEXT NOT NULL,
    "effectSummary" TEXT NOT NULL,
    "manaCost" INTEGER NOT NULL DEFAULT 16,
    "damageMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "castTimeSeconds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cooldownSeconds" DOUBLE PRECISION NOT NULL DEFAULT 1.5,
    "durationSeconds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tickIntervalSeconds" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "projectileSpeed" DOUBLE PRECISION NOT NULL DEFAULT 220,
    "rangePx" DOUBLE PRECISION NOT NULL DEFAULT 180,
    "radiusPx" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "knockbackPx" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "launchDurationSeconds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pullStrength" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "slowFactor" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "slowDurationSeconds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hpRestorePerTick" INTEGER NOT NULL DEFAULT 0,
    "manaRestorePerTick" INTEGER NOT NULL DEFAULT 0,
    "speedMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "skillDamageBoostMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "burnDamageMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "burnDurationSeconds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "projectileCount" INTEGER NOT NULL DEFAULT 1,
    "spriteKey" TEXT NOT NULL DEFAULT 'skill-first-flame',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pathway_skill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pathway_profile_pathway_key" ON "pathway_profile"("pathway");

-- CreateIndex
CREATE UNIQUE INDEX "pathway_skill_pathway_slotNumber_key" ON "pathway_skill"("pathway", "slotNumber");

-- CreateIndex
CREATE INDEX "pathway_skill_pathway_idx" ON "pathway_skill"("pathway");

-- AddForeignKey
ALTER TABLE "pathway_skill" ADD CONSTRAINT "pathway_skill_pathwayProfileId_fkey" FOREIGN KEY ("pathwayProfileId") REFERENCES "pathway_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
