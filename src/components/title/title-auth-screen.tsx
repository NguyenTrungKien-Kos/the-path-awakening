import { AuthForm } from "@/components/auth/auth-form";
import { AncientTitleLogo } from "@/components/title/ancient-title-logo";
import { TitleScreenBackdrop } from "@/components/title/title-screen-backdrop";

export interface TitleAuthScreenProps {
  mode?: "login" | "register";
}

/**
 * Shared Pixel Dark Fantasy Title Screen for Phase 1 (Login / Register),
 * placing the aged parchment scroll centered over the warrior artwork.
 */
export function TitleAuthScreen({ mode = "login" }: TitleAuthScreenProps) {
  return (
    <TitleScreenBackdrop allowPortraitScroll>
      <div className="flex flex-1 flex-col justify-between gap-4 px-4 pt-5 pb-8 sm:gap-0 sm:px-12 sm:pt-8 sm:pb-6 lg:px-16">
        <div className="pt-1 sm:pt-2">
          <AncientTitleLogo />
        </div>

        <div className="flex flex-1 items-center justify-center py-2 sm:py-0">
          <AuthForm key={mode} mode={mode} />
        </div>
      </div>
    </TitleScreenBackdrop>
  );
}
