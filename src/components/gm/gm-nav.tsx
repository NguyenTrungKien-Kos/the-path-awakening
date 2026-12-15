"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3Icon,
  FilmIcon,
  MessageSquareTextIcon,
  PackageIcon,
  ScrollTextIcon,
  SkullIcon,
  UsersIcon,
} from "lucide-react";
import { useGmTheme } from "@/components/gm/gm-theme";
import { GmActionButton } from "@/components/gm/gm-ui";
import { cn } from "@/lib/utils";

const GM_NAV_ITEMS = [
  { href: "/gm", label: "Overview", icon: BarChart3Icon, exact: true },
  { href: "/gm/items", label: "Items", icon: PackageIcon, exact: false },
  { href: "/gm/quests", label: "Quests", icon: ScrollTextIcon, exact: false },
  {
    href: "/gm/dialogues",
    label: "NPC Dialogues",
    icon: MessageSquareTextIcon,
    exact: false,
  },
  {
    href: "/gm/cutscene",
    label: "Intro Cutscene",
    icon: FilmIcon,
    exact: false,
  },
  { href: "/gm/monsters", label: "Monsters", icon: SkullIcon, exact: false },
  {
    href: "/gm/players",
    label: "Players & Logs",
    icon: UsersIcon,
    exact: false,
  },
] as const;

export function GmNav() {
  const pathname = usePathname();
  const { isLight } = useGmTheme();

  return (
    <nav aria-label="Game Master navigation" className="flex flex-wrap gap-1.5">
      {GM_NAV_ITEMS.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);
        const Icon = item.icon;

        if (isActive) {
          return (
            <GmActionButton
              key={item.href}
              asChild
              variant="blue"
              size="xs"
              pressed
              className="ring-1 ring-[#ffe299]/80"
            >
              <Link href={item.href} aria-current="page">
                <Icon aria-hidden="true" className="size-3.5" />
                <span>{item.label}</span>
              </Link>
            </GmActionButton>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "ts-cursor-pointer inline-flex min-h-7 items-center gap-1.5 rounded-md border-2 px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none",
              isLight
                ? "border-[#8a6030]/55 bg-[#fff8e6]/85 text-[#3a230c] hover:border-[#5e3a16] hover:bg-[#f6e6c2] hover:text-[#241409]"
                : "ts-text-shadow border-[#d4aa5d]/45 bg-[#26170f]/82 text-[#f3e4c5] hover:border-[#f0c766] hover:bg-[#3a2417] hover:text-[#fff8ea]",
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn(
                "size-3.5",
                isLight ? "text-[#7a4f1d]" : "text-[#f0d28b]",
              )}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
