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
              "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              isActive
                ? "border-primary/60 bg-primary/15 text-primary"
                : "border-border bg-card/70 text-muted-foreground hover:border-primary/35 hover:text-foreground",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
