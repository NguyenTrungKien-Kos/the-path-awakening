import type { Metadata } from "next";
import { Suspense } from "react";
import { SparklesIcon } from "lucide-react";
import { GmPathwaysManager } from "@/components/gm/gm-pathways-manager";
import {
  GM_SKELETON_PANEL_CLASS,
  GmPageHeader,
} from "@/components/gm/gm-ui";
import { requireGameMaster } from "@/lib/dal";
import { getOrSeedGmPathwayProfiles } from "@/lib/queries/pathway-queries";

export const metadata: Metadata = {
  title: "GM Pathway Manager",
  description:
    "View and tune all 3 elemental Pathways (Flamus, Aquamus, Bloomus) and their 9 combat skills ([K], [U], [I]).",
};

async function GmPathwaysContent() {
  await requireGameMaster({ redirectTo: "/saves" });

  const { profiles, dbReady } = await getOrSeedGmPathwayProfiles();
  return <GmPathwaysManager profiles={profiles} dbReady={dbReady} />;
}

export default function GmPathwaysPage() {
  return (
    <div className="space-y-5">
      <GmPageHeader
        ribbonColor="blue"
        icon={<SparklesIcon className="size-5" />}
        title="Pathway & Skills Manager"
        description="Inspect overall Pathway lore and tune every skill's name, description, damage multiplier, cast time, cooldown, mana cost, duration, and special effects across PC and mobile."
      />

      <Suspense
        fallback={
          <div
            className={`h-96 ${GM_SKELETON_PANEL_CLASS}`}
            aria-busy="true"
          />
        }
      >
        <GmPathwaysContent />
      </Suspense>
    </div>
  );
}
