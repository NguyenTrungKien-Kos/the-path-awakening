"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3Icon,
  BookOpenIcon,
  FilmIcon,
  MessageSquareTextIcon,
  PackageIcon,
  ScrollTextIcon,
  SkullIcon,
  UsersIcon,
} from "lucide-react";
import {
  GM_WOOD_BOARD_ACTIVE_CLASS,
  GM_WOOD_BOARD_LINK_CLASS,
} from "@/components/gm/gm-ui";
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
  {
    href: "/codex",
    label: "Codex",
    icon: BookOpenIcon,
    exact: false,
  },
] as const;

export function GmNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Game Master navigation" className="flex flex-wrap gap-2">
      {GM_NAV_ITEMS.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              GM_WOOD_BOARD_LINK_CLASS,
              "min-h-7 px-2.5 py-1",
              isActive && GM_WOOD_BOARD_ACTIVE_CLASS,
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn(
                "size-3.5",
                isActive ? "text-[#ffe69c]" : "text-[#f6d88b]",
              )}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
