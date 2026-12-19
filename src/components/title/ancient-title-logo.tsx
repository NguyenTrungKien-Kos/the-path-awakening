import { cn } from "@/lib/utils";

export interface AncientTitleLogoProps {
  className?: string;
  as?: "h1" | "div";
}

/**
 * Ancient readable fantasy title `THE PATH AWAKENING` rendered in deep black
 * surrounded by a bright white outer glow emanating from the letterforms.
 */
export function AncientTitleLogo({
  className,
  as = "h1",
}: AncientTitleLogoProps) {
  const Tag = as;
  return (
    <Tag
      className={cn(
        "title-ancient-glow text-center text-2xl font-black tracking-[0.14em] uppercase select-none sm:text-4xl lg:text-[2.85rem] xl:text-[3.4rem] [@media(max-height:500px)]:text-xl [@media(max-height:500px)]:leading-none",
        className,
      )}
    >
      THE PATH AWAKENING
    </Tag>
  );
}
