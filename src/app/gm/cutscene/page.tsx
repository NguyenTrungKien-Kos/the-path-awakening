import type { Metadata } from "next";
import { Suspense } from "react";
import { FilmIcon } from "lucide-react";
import { GmCutsceneManager } from "@/components/gm/gm-cutscene-manager";
import { requireGameMaster } from "@/lib/dal";
import { getOrSeedGmCutsceneSlides } from "@/lib/queries/cutscene-queries";

export const metadata: Metadata = {
  title: "GM Intro Cutscene Manager",
  description:
    "Add, reorder, delete, and edit images and narration for the Intro Cutscene slides.",
};

async function GmCutsceneContent() {
  await requireGameMaster({ redirectTo: "/saves" });

  const slides = await getOrSeedGmCutsceneSlides();
  return <GmCutsceneManager slides={slides} />;
}

export default function GmCutscenePage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <FilmIcon aria-hidden="true" className="size-6 text-primary" />
          <span>Intro Cutscene Slides Manager</span>
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Add, delete, reorder, upload images from your computer, and edit the
          title and narration shown when new players start their journey.
        </p>
      </div>

      <Suspense
        fallback={
          <div
            className="h-96 animate-pulse rounded-xl border border-border bg-card/60"
            aria-busy="true"
          />
        }
      >
        <GmCutsceneContent />
      </Suspense>
    </div>
  );
}
