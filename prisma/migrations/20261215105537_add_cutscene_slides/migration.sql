-- CreateTable
CREATE TABLE "cutscene_slide" (
    "id" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "artworkKey" TEXT NOT NULL DEFAULT 'pantheon-dawn',
    "externalImagePath" TEXT NOT NULL DEFAULT '',
    "useExternalImage" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT NOT NULL,
    "narration" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cutscene_slide_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cutscene_slide_stepOrder_key" ON "cutscene_slide"("stepOrder");

-- CreateIndex
CREATE INDEX "cutscene_slide_stepOrder_idx" ON "cutscene_slide"("stepOrder");
