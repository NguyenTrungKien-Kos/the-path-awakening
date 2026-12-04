import type { Metadata } from "next";
import { Suspense } from "react";
import { GameShell } from "@/components/game/game-shell";
import { IntroCutscene } from "@/components/game/intro-cutscene";
import { SiteHeader } from "@/components/layout/site-header";
import { requireOwnedSaveSlot, requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Chơi Game",
  description:
    "Xem Intro Cutscene 12 Vị Thần và khám phá thế giới Shivering Candle.",
};

async function PlaySaveLoader({
  params,
}: {
  params: Promise<{ saveId: string }>;
}) {
  const { saveId } = await params;
  const user = await requireUser({ redirectTo: "/login" });
  const saveSlot = await requireOwnedSaveSlot(saveId, user.id, {
    redirectTo: "/saves",
  });

  if (!saveSlot.hasCompletedIntro) {
    return (
      <IntroCutscene
        saveSlotId={saveSlot.id}
        slotNumber={saveSlot.slotNumber}
      />
    );
  }

  const [saveInventories, saveQuests, shopItems, monsters, dialogues] =
    await Promise.all([
      prisma.saveInventory.findMany({
        where: { saveSlotId: saveSlot.id },
        include: { item: true },
        orderBy: [{ isEquipped: "desc" }, { createdAt: "asc" }],
      }),
      prisma.saveQuest.findMany({
        where: { saveSlotId: saveSlot.id },
        include: { quest: true },
        orderBy: { quest: { sortOrder: "asc" } },
      }),
      prisma.item.findMany({
        where: { isShopAvailable: true },
        orderBy: { buyPrice: "asc" },
      }),
      prisma.monster.findMany({
        orderBy: [{ isBoss: "asc" }, { level: "asc" }],
      }),
      prisma.npcDialogue.findMany({
        orderBy: [{ npcCode: "asc" }, { contextKey: "asc" }, { stepOrder: "asc" }],
      }),
    ]);

  return (
    <GameShell
      initialSave={{
        id: saveSlot.id,
        slotNumber: saveSlot.slotNumber,
        characterName: saveSlot.characterName,
        title: saveSlot.title,
        pathway: saveSlot.pathway,
        level: saveSlot.level,
        exp: saveSlot.exp,
        hp: saveSlot.hp,
        maxHp: saveSlot.maxHp,
        mana: saveSlot.mana,
        maxMana: saveSlot.maxMana,
        baseAtk: saveSlot.baseAtk,
        baseDef: saveSlot.baseDef,
        coin: saveSlot.coin,
        currentMap: saveSlot.currentMap,
        posX: saveSlot.posX,
        posY: saveSlot.posY,
        isWorldPurified: saveSlot.isWorldPurified,
      }}
      initialInventory={saveInventories.map((entry) => ({
        saveInventoryId: entry.id,
        itemId: entry.item.id,
        slug: entry.item.slug,
        name: entry.item.name,
        type: entry.item.type,
        lore: entry.item.lore,
        iconKey: entry.item.iconKey,
        quantity: entry.quantity,
        isEquipped: entry.isEquipped,
        infusedPathway: entry.infusedPathway,
        atkBonus: entry.item.atkBonus,
        defBonus: entry.item.defBonus,
        hpRestore: entry.item.hpRestore,
        manaRestore: entry.item.manaRestore,
      }))}
      initialQuests={saveQuests.map((entry) => ({
        saveQuestId: entry.id,
        code: entry.quest.code,
        sortOrder: entry.quest.sortOrder,
        type: entry.quest.type,
        title: entry.quest.title,
        summary: entry.quest.summary,
        description: entry.quest.description,
        giverNpcCode: entry.quest.giverNpcCode,
        turnInNpcCode: entry.quest.turnInNpcCode,
        minLevel: entry.quest.minLevel,
        targetCount: entry.quest.targetCount,
        targetMap: entry.quest.targetMap,
        rewardCoin: entry.quest.rewardCoin,
        rewardExp: entry.quest.rewardExp,
        rewardTitle: entry.quest.rewardTitle,
        status: entry.status,
        progress: entry.progress,
      }))}
      shopItems={shopItems.map((item) => ({
        id: item.id,
        slug: item.slug,
        name: item.name,
        type: item.type,
        lore: item.lore,
        iconKey: item.iconKey,
        buyPrice: item.buyPrice,
        atkBonus: item.atkBonus,
        defBonus: item.defBonus,
        hpRestore: item.hpRestore,
        manaRestore: item.manaRestore,
        shopNpcCode: item.shopNpcCode,
      }))}
      monsters={monsters.map((monster) => ({
        id: monster.id,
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
        isBoss: monster.isBoss,
      }))}
      dialogues={dialogues.map((row) => ({
        id: row.id,
        npcCode: row.npcCode,
        npcName: row.npcName,
        contextKey: row.contextKey,
        stepOrder: row.stepOrder,
        speaker: row.speaker,
        portraitKey: row.portraitKey,
        text: row.text,
      }))}
      isGameMaster={user.role === "GAME_MASTER"}
    />
  );
}

export default function PlaySavePage({ params }: PageProps<"/play/[saveId]">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <h1 className="sr-only">Chơi Game — The Path Awakening</h1>
        <Suspense
          fallback={
            <div
              className="mx-auto h-96 max-w-5xl animate-pulse rounded-xl border border-border bg-card/60"
              aria-busy="true"
            />
          }
        >
          <PlaySaveLoader params={params} />
        </Suspense>
      </main>
    </div>
  );
}
