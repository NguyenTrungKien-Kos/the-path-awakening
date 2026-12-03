-- CreateEnum
CREATE TYPE "PathwayType" AS ENUM ('NONE', 'FLAMUS', 'AQUAMUS', 'BLOOMUS');

-- CreateEnum
CREATE TYPE "ItemType" AS ENUM ('WEAPON', 'ARMOR', 'POTION', 'MATERIAL', 'QUEST_ITEM', 'CRYSTAL');

-- CreateEnum
CREATE TYPE "QuestType" AS ENUM ('MAIN', 'SIDE');

-- CreateEnum
CREATE TYPE "QuestStatus" AS ENUM ('LOCKED', 'AVAILABLE', 'IN_PROGRESS', 'READY_TO_TURN_IN', 'COMPLETED');

-- CreateEnum
CREATE TYPE "MonsterCategory" AS ENUM ('WILD_BEAST', 'SLIME', 'GOBLIN', 'BOSS');

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "role" TEXT NOT NULL DEFAULT 'PLAYER';

-- CreateTable
CREATE TABLE "save_slot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slotNumber" INTEGER NOT NULL,
    "characterName" TEXT NOT NULL DEFAULT '',
    "pathway" "PathwayType" NOT NULL DEFAULT 'NONE',
    "level" INTEGER NOT NULL DEFAULT 1,
    "exp" INTEGER NOT NULL DEFAULT 0,
    "hp" INTEGER NOT NULL DEFAULT 100,
    "maxHp" INTEGER NOT NULL DEFAULT 100,
    "mana" INTEGER NOT NULL DEFAULT 60,
    "maxMana" INTEGER NOT NULL DEFAULT 60,
    "baseAtk" INTEGER NOT NULL DEFAULT 10,
    "baseDef" INTEGER NOT NULL DEFAULT 5,
    "coin" INTEGER NOT NULL DEFAULT 0,
    "currentMap" TEXT NOT NULL DEFAULT 'shivering_candle',
    "posX" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "posY" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hasCompletedIntro" BOOLEAN NOT NULL DEFAULT false,
    "isWorldPurified" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT,
    "playTimeSeconds" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "save_slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "save_deletion_log" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slotNumber" INTEGER NOT NULL,
    "characterName" TEXT NOT NULL,
    "pathway" "PathwayType" NOT NULL DEFAULT 'NONE',
    "level" INTEGER NOT NULL,
    "coin" INTEGER NOT NULL,
    "title" TEXT,
    "snapshotJson" JSONB NOT NULL,
    "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "save_deletion_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "ItemType" NOT NULL,
    "lore" TEXT NOT NULL,
    "iconKey" TEXT NOT NULL,
    "buyPrice" INTEGER NOT NULL DEFAULT 0,
    "sellPrice" INTEGER NOT NULL DEFAULT 0,
    "atkBonus" INTEGER NOT NULL DEFAULT 0,
    "defBonus" INTEGER NOT NULL DEFAULT 0,
    "hpRestore" INTEGER NOT NULL DEFAULT 0,
    "manaRestore" INTEGER NOT NULL DEFAULT 0,
    "isShopAvailable" BOOLEAN NOT NULL DEFAULT false,
    "shopNpcCode" TEXT,
    "isStoryProtected" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "save_inventory" (
    "id" TEXT NOT NULL,
    "saveSlotId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "isEquipped" BOOLEAN NOT NULL DEFAULT false,
    "slotIndex" INTEGER,
    "infusedPathway" "PathwayType" NOT NULL DEFAULT 'NONE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "save_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quest" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "type" "QuestType" NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "giverNpcCode" TEXT NOT NULL,
    "turnInNpcCode" TEXT NOT NULL,
    "minLevel" INTEGER NOT NULL DEFAULT 1,
    "prerequisiteQuestCode" TEXT,
    "objectiveType" TEXT NOT NULL,
    "targetSlug" TEXT,
    "targetCount" INTEGER NOT NULL DEFAULT 1,
    "targetMap" TEXT,
    "rewardCoin" INTEGER NOT NULL DEFAULT 0,
    "rewardExp" INTEGER NOT NULL DEFAULT 0,
    "rewardTitle" TEXT,
    "rewardItemsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "save_quest" (
    "id" TEXT NOT NULL,
    "saveSlotId" TEXT NOT NULL,
    "questId" TEXT NOT NULL,
    "status" "QuestStatus" NOT NULL DEFAULT 'LOCKED',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "save_quest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monster" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "MonsterCategory" NOT NULL,
    "lore" TEXT NOT NULL,
    "spriteKey" TEXT NOT NULL,
    "habitatMap" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "maxHp" INTEGER NOT NULL,
    "atk" INTEGER NOT NULL,
    "def" INTEGER NOT NULL DEFAULT 0,
    "speed" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "expReward" INTEGER NOT NULL DEFAULT 0,
    "coinMin" INTEGER NOT NULL DEFAULT 0,
    "coinMax" INTEGER NOT NULL DEFAULT 0,
    "dropItemSlug" TEXT,
    "dropChance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isBoss" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "npc_dialogue" (
    "id" TEXT NOT NULL,
    "npcCode" TEXT NOT NULL,
    "npcName" TEXT NOT NULL,
    "contextKey" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "speaker" TEXT NOT NULL,
    "portraitKey" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "npc_dialogue_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "save_slot_userId_idx" ON "save_slot"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "save_slot_userId_slotNumber_key" ON "save_slot"("userId", "slotNumber");

-- CreateIndex
CREATE INDEX "save_deletion_log_userId_idx" ON "save_deletion_log"("userId");

-- CreateIndex
CREATE INDEX "save_deletion_log_deletedAt_idx" ON "save_deletion_log"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "item_slug_key" ON "item"("slug");

-- CreateIndex
CREATE INDEX "item_type_idx" ON "item"("type");

-- CreateIndex
CREATE INDEX "item_isShopAvailable_shopNpcCode_idx" ON "item"("isShopAvailable", "shopNpcCode");

-- CreateIndex
CREATE INDEX "save_inventory_saveSlotId_idx" ON "save_inventory"("saveSlotId");

-- CreateIndex
CREATE INDEX "save_inventory_itemId_idx" ON "save_inventory"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "save_inventory_saveSlotId_itemId_infusedPathway_key" ON "save_inventory"("saveSlotId", "itemId", "infusedPathway");

-- CreateIndex
CREATE UNIQUE INDEX "quest_code_key" ON "quest"("code");

-- CreateIndex
CREATE INDEX "quest_type_sortOrder_idx" ON "quest"("type", "sortOrder");

-- CreateIndex
CREATE INDEX "save_quest_saveSlotId_idx" ON "save_quest"("saveSlotId");

-- CreateIndex
CREATE INDEX "save_quest_questId_idx" ON "save_quest"("questId");

-- CreateIndex
CREATE UNIQUE INDEX "save_quest_saveSlotId_questId_key" ON "save_quest"("saveSlotId", "questId");

-- CreateIndex
CREATE UNIQUE INDEX "monster_slug_key" ON "monster"("slug");

-- CreateIndex
CREATE INDEX "monster_category_idx" ON "monster"("category");

-- CreateIndex
CREATE INDEX "monster_habitatMap_idx" ON "monster"("habitatMap");

-- CreateIndex
CREATE INDEX "npc_dialogue_npcCode_contextKey_idx" ON "npc_dialogue"("npcCode", "contextKey");

-- CreateIndex
CREATE UNIQUE INDEX "npc_dialogue_npcCode_contextKey_stepOrder_key" ON "npc_dialogue"("npcCode", "contextKey", "stepOrder");

-- AddForeignKey
ALTER TABLE "save_slot" ADD CONSTRAINT "save_slot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "save_deletion_log" ADD CONSTRAINT "save_deletion_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "save_inventory" ADD CONSTRAINT "save_inventory_saveSlotId_fkey" FOREIGN KEY ("saveSlotId") REFERENCES "save_slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "save_inventory" ADD CONSTRAINT "save_inventory_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "save_quest" ADD CONSTRAINT "save_quest_saveSlotId_fkey" FOREIGN KEY ("saveSlotId") REFERENCES "save_slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "save_quest" ADD CONSTRAINT "save_quest_questId_fkey" FOREIGN KEY ("questId") REFERENCES "quest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
