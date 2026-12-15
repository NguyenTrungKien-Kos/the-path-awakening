import type { Metadata } from "next";
import { Suspense } from "react";
import { FilmIcon } from "lucide-react";
import { GmCutsceneManager } from "@/components/gm/gm-cutscene-manager";
import {
  GM_SKELETON_PANEL_CLASS,
  GmPageHeader,
} from "@/components/gm/gm-ui";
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
    <div className="space-y-5">
      <GmPageHeader
        ribbonColor="yellow"
        icon={<FilmIcon className="size-5" />}
        title="Intro Cutscene Slides Manager"
        description="Add, delete, reorder, upload images from your computer, and edit the title and narration shown when new players start their journey."
      />

      <Suspense
        fallback={
          <div
            className={`h-96 ${GM_SKELETON_PANEL_CLASS}`}
            aria-busy="true"
          />
        }
      >
        <GmCutsceneContent />
      </Suspense>
    </div>
  );
}
