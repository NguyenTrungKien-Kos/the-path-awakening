import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { INTRO_CUTSCENE_SLIDES } from "../src/lib/game/cutscene-slides";
import { getDefaultPathwayProfilesList } from "../src/lib/game/pathway-catalog";
import {
  SEED_ITEMS,
  SEED_MONSTERS,
  SEED_QUESTS,
} from "../src/lib/game/seed-catalog";
import { SEED_DIALOGUES } from "../src/lib/game/seed-dialogues";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const DEMO_ACCOUNTS = [
  {
    id: "demo-game-master",
    email: "gm@pathawakening.demo",
    name: "Game Master",
    password: process.env.DEMO_GM_PASSWORD ?? "Master1234!",
    role: "GAME_MASTER",
  },
  {
    id: "demo-player",
    email: "player@pathawakening.demo",
    name: "Demo Adventurer",
    password: process.env.DEMO_PLAYER_PASSWORD ?? "Player1234!",
    role: "PLAYER",
  },
] as const;

async function seedDemoUsers() {
  for (const account of DEMO_ACCOUNTS) {
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: {
        name: account.name,
        role: account.role,
        emailVerified: true,
      },
      create: {
        id: account.id,
        email: account.email,
        name: account.name,
        role: account.role,
        emailVerified: true,
      },
    });

    const passwordHash = await hashPassword(account.password);
    const existingCredential = await prisma.account.findFirst({
      where: {
        userId: user.id,
        providerId: "credential",
      },
    });

    if (existingCredential) {
      await prisma.account.update({
        where: { id: existingCredential.id },
        data: {
          accountId: user.id,
          password: passwordHash,
        },
      });
    } else {
      await prisma.account.create({
        data: {
          id: `acc-${user.id}`,
          userId: user.id,
          accountId: user.id,
          providerId: "credential",
          password: passwordHash,
        },
      });
    }
  }
}

async function seedItems() {
  for (const item of SEED_ITEMS) {
    await prisma.item.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        type: item.type,
        lore: item.lore,
        iconKey: item.iconKey,
        buyPrice: item.buyPrice,
        sellPrice: item.sellPrice,
        atkBonus: item.atkBonus,
        defBonus: item.defBonus,
        hpRestore: item.hpRestore,
        manaRestore: item.manaRestore,
        isShopAvailable: item.isShopAvailable,
        shopNpcCode: item.shopNpcCode,
        isStoryProtected: item.isStoryProtected,
      },
      create: {
        slug: item.slug,
        name: item.name,
        type: item.type,
        lore: item.lore,
        iconKey: item.iconKey,
        buyPrice: item.buyPrice,
        sellPrice: item.sellPrice,
        atkBonus: item.atkBonus,
        defBonus: item.defBonus,
        hpRestore: item.hpRestore,
        manaRestore: item.manaRestore,
        isShopAvailable: item.isShopAvailable,
        shopNpcCode: item.shopNpcCode,
        isStoryProtected: item.isStoryProtected,
      },
    });
  }
}

async function seedMonsters() {
  await prisma.monster.deleteMany({
    where: {
      slug: {
        in: ["shadow-wolf", "moss-boar"],
      },
    },
  });

  for (const monster of SEED_MONSTERS) {
    await prisma.monster.upsert({
      where: { slug: monster.slug },
      update: {
        name: monster.name,
        category: monster.category,
        lore: monster.lore,
        spriteKey: monster.spriteKey,
        habitatMap: monster.habitatMap,
        level: monster.level,
        maxHp: monster.maxHp,
        atk: monster.atk,
        def: monster.def,
        speed: monster.speed,
        expReward: monster.expReward,
        coinMin: monster.coinMin,
        coinMax: monster.coinMax,
        dropItemSlug: monster.dropItemSlug,
        dropChance: monster.dropChance,
        isBoss: monster.isBoss,
      },
      create: {
        slug: monster.slug,
        name: monster.name,
        category: monster.category,
        lore: monster.lore,
        spriteKey: monster.spriteKey,
        habitatMap: monster.habitatMap,
        level: monster.level,
        maxHp: monster.maxHp,
        atk: monster.atk,
        def: monster.def,
        speed: monster.speed,
        expReward: monster.expReward,
        coinMin: monster.coinMin,
        coinMax: monster.coinMax,
        dropItemSlug: monster.dropItemSlug,
        dropChance: monster.dropChance,
        isBoss: monster.isBoss,
      },
    });
  }
}

async function seedQuests() {
  for (const quest of SEED_QUESTS) {
    const rewardItemsJson = quest.rewardItemsJson
      ? (quest.rewardItemsJson as unknown as Prisma.InputJsonValue)
      : Prisma.JsonNull;

    await prisma.quest.upsert({
      where: { code: quest.code },
      update: {
        sortOrder: quest.sortOrder,
        type: quest.type,
        title: quest.title,
        summary: quest.summary,
        description: quest.description,
        giverNpcCode: quest.giverNpcCode,
        turnInNpcCode: quest.turnInNpcCode,
        minLevel: quest.minLevel,
        prerequisiteQuestCode: quest.prerequisiteQuestCode,
        objectiveType: quest.objectiveType,
        targetSlug: quest.targetSlug,
        targetCount: quest.targetCount,
        targetMap: quest.targetMap,
        rewardCoin: quest.rewardCoin,
        rewardExp: quest.rewardExp,
        rewardTitle: quest.rewardTitle,
        rewardItemsJson,
      },
      create: {
        code: quest.code,
        sortOrder: quest.sortOrder,
        type: quest.type,
        title: quest.title,
        summary: quest.summary,
        description: quest.description,
        giverNpcCode: quest.giverNpcCode,
        turnInNpcCode: quest.turnInNpcCode,
        minLevel: quest.minLevel,
        prerequisiteQuestCode: quest.prerequisiteQuestCode,
        objectiveType: quest.objectiveType,
        targetSlug: quest.targetSlug,
        targetCount: quest.targetCount,
        targetMap: quest.targetMap,
        rewardCoin: quest.rewardCoin,
        rewardExp: quest.rewardExp,
        rewardTitle: quest.rewardTitle,
        rewardItemsJson,
      },
    });

    if (quest.code === "MQ2" || quest.code === "MQ3" || quest.code === "MQ4") {
      await prisma.saveQuest.updateMany({
        where: {
          quest: { code: quest.code },
          status: "READY_TO_TURN_IN",
          progress: { lt: quest.targetCount },
        },
        data: { status: "IN_PROGRESS" },
      });
      await prisma.saveQuest.updateMany({
        where: {
          quest: { code: quest.code },
          status: "COMPLETED",
          progress: { lt: quest.targetCount },
        },
        data: { progress: quest.targetCount },
      });
    }
  }
}

async function seedDialogues() {
  for (const dialogue of SEED_DIALOGUES) {
    await prisma.npcDialogue.upsert({
      where: {
        npcCode_contextKey_stepOrder: {
          npcCode: dialogue.npcCode,
          contextKey: dialogue.contextKey,
          stepOrder: dialogue.stepOrder,
        },
      },
      update: {
        npcName: dialogue.npcName,
        speaker: dialogue.speaker,
        portraitKey: dialogue.portraitKey,
        text: dialogue.text,
      },
      create: {
        npcCode: dialogue.npcCode,
        npcName: dialogue.npcName,
        contextKey: dialogue.contextKey,
        stepOrder: dialogue.stepOrder,
        speaker: dialogue.speaker,
        portraitKey: dialogue.portraitKey,
        text: dialogue.text,
      },
    });
  }
}

async function seedCutsceneSlides() {
  const existingSlides = await prisma.cutsceneSlide.findMany({
    select: { id: true, artworkKey: true, stepOrder: true },
  });

  if (existingSlides.length === 0) {
    await prisma.cutsceneSlide.createMany({
      data: INTRO_CUTSCENE_SLIDES.map((slide) => ({
        stepOrder: slide.stepNumber,
        artworkKey: slide.artworkKey,
        externalImagePath: slide.externalImagePath,
        useExternalImage: slide.useExternalImage,
        title: slide.title,
        narration: slide.narration,
        caption: slide.caption,
      })),
      skipDuplicates: true,
    });
    return;
  }

  for (const slide of INTRO_CUTSCENE_SLIDES) {
    const match = existingSlides.find(
      (row) => row.artworkKey === slide.artworkKey && row.stepOrder === slide.stepNumber,
    );
    if (match) {
      await prisma.cutsceneSlide.update({
        where: { id: match.id },
        data: {
          title: slide.title,
          narration: slide.narration,
          caption: slide.caption,
        },
      });
    }
  }
}

async function seedPathwayProfiles() {
  const defaultProfiles = getDefaultPathwayProfilesList();
  for (const profile of defaultProfiles) {
    const record = await prisma.pathwayProfile.upsert({
      where: { pathway: profile.pathway },
      update: {
        subtitle: profile.subtitle,
        lore: profile.lore,
      },
      create: {
        pathway: profile.pathway,
        title: profile.title,
        subtitle: profile.subtitle,
        lore: profile.lore,
      },
      select: { id: true },
    });

    for (const skill of profile.skills) {
      await prisma.pathwaySkill.upsert({
        where: {
          pathway_slotNumber: {
            pathway: skill.pathway,
            slotNumber: skill.slotNumber,
          },
        },
        update: {
          description: skill.description,
        },
        create: {
          pathwayProfileId: record.id,
          pathway: skill.pathway,
          slotNumber: skill.slotNumber,
          name: skill.name,
          description: skill.description,
          effectType: skill.effectType,
          effectSummary: skill.effectSummary,
          manaCost: skill.manaCost,
          damageMultiplier: skill.damageMultiplier,
          castTimeSeconds: skill.castTimeSeconds,
          cooldownSeconds: skill.cooldownSeconds,
          durationSeconds: skill.durationSeconds,
          tickIntervalSeconds: skill.tickIntervalSeconds,
          projectileSpeed: skill.projectileSpeed,
          rangePx: skill.rangePx,
          radiusPx: skill.radiusPx,
          knockbackPx: skill.knockbackPx,
          launchDurationSeconds: skill.launchDurationSeconds,
          pullStrength: skill.pullStrength,
          slowFactor: skill.slowFactor,
          slowDurationSeconds: skill.slowDurationSeconds,
          hpRestorePerTick: skill.hpRestorePerTick,
          manaRestorePerTick: skill.manaRestorePerTick,
          speedMultiplier: skill.speedMultiplier,
          skillDamageBoostMultiplier: skill.skillDamageBoostMultiplier,
          burnDamageMultiplier: skill.burnDamageMultiplier,
          burnDurationSeconds: skill.burnDurationSeconds,
          projectileCount: skill.projectileCount,
          spriteKey: skill.spriteKey,
        },
      });
    }
  }
}

async function main() {
  await seedDemoUsers();
  await seedItems();
  await seedMonsters();
  await seedQuests();
  await seedDialogues();
  await seedCutsceneSlides();
  await seedPathwayProfiles();

  console.log(
    `Seeded ${DEMO_ACCOUNTS.length} demo accounts, ${SEED_ITEMS.length} items, ${SEED_MONSTERS.length} monsters, ${SEED_QUESTS.length} quests, ${SEED_DIALOGUES.length} dialogue steps, ${INTRO_CUTSCENE_SLIDES.length} intro cutscene slides, and 3 pathways (9 skills).`,
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
