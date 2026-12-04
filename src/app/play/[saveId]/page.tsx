import type { Metadata } from "next";
import { Suspense } from "react";
import { GameCanvas } from "@/components/game/game-canvas";
import { IntroCutscene } from "@/components/game/intro-cutscene";
import { SiteHeader } from "@/components/layout/site-header";
import { requireOwnedSaveSlot, requireUser } from "@/lib/dal";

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

  return (
    <GameCanvas
      initialPlayer={{
        characterName: saveSlot.characterName,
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
        isWorldPurified: saveSlot.isWorldPurified,
        currentMap: saveSlot.currentMap,
        posX: saveSlot.posX,
        posY: saveSlot.posY,
      }}
    />
  );
}

export default function PlaySavePage({ params }: PageProps<"/play/[saveId]">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div
              className="mx-auto h-96 max-w-4xl animate-pulse rounded-xl border border-border bg-card/60"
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
