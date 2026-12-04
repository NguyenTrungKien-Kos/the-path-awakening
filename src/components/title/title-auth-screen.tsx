import { BookOpenIcon } from "lucide-react";
import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { AncientTitleLogo } from "@/components/title/ancient-title-logo";
import { TitleScreenBackdrop } from "@/components/title/title-screen-backdrop";

export interface TitleAuthScreenProps {
  mode?: "login" | "register";
}

/**
 * Shared Pixel Dark Fantasy Title Screen for Phase 1 (Login / Register),
 * placing the aged parchment scroll on the left over the warrior artwork.
 */
export function TitleAuthScreen({ mode = "login" }: TitleAuthScreenProps) {
  return (
    <TitleScreenBackdrop
      topActions={
        <Link
          href="/codex"
          className="inline-flex items-center gap-1.5 rounded border border-[#e5d5b5]/25 bg-black/55 px-2.5 py-1 text-xs font-medium text-[#e5d5b5]/85 backdrop-blur-xs transition-colors hover:border-[#e5a93c]/60 hover:text-white"
        >
          <BookOpenIcon aria-hidden="true" className="size-3.5" />
          <span>Codex</span>
        </Link>
      }
      bottomMeta={
        <>
          <span>The Path Awakening · Shivering Candle</span>
          <span className="hidden sm:inline">2D Pixel Dark Fantasy RPG</span>
        </>
      }
    >
      <div className="flex flex-1 flex-col justify-between px-6 pt-2 pb-6 sm:px-12 lg:px-16">
        <div className="pt-1 sm:pt-3">
          <AncientTitleLogo />
        </div>

        <div className="flex flex-1 items-center justify-center sm:justify-start">
          <AuthForm key={mode} mode={mode} />
        </div>
      </div>
    </TitleScreenBackdrop>
  );
}
