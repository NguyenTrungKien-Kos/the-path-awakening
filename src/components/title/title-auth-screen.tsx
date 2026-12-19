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
      <div className="flex flex-1 flex-col justify-center gap-4 px-4 py-6 sm:justify-between sm:gap-0 sm:px-12 sm:pt-8 sm:pb-6 lg:px-16 [@media(max-height:500px)]:justify-center [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:py-3">
        <div className="pt-0 sm:pt-2 [@media(max-height:500px)]:pt-0">
          <AncientTitleLogo />
        </div>

        <div className="flex items-center justify-center sm:flex-1 [@media(max-height:500px)]:flex-none">
          <AuthForm key={mode} mode={mode} />
        </div>
      </div>
    </TitleScreenBackdrop>
  );
}
