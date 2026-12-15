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
              "ts-cursor-pointer ts-text-shadow inline-flex min-h-7 items-center gap-1.5 rounded-md border-2 border-[#d4aa5d]/45 bg-[#26170f]/82 px-2.5 py-1 text-xs font-semibold text-[#f3e4c5] transition-colors hover:border-[#f0c766] hover:bg-[#3a2417] hover:text-[#fff8ea] focus-visible:ring-2 focus-visible:ring-amber-300/80 focus-visible:outline-none",
            )}
          >
            <Icon aria-hidden="true" className="size-3.5 text-[#f0d28b]" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
