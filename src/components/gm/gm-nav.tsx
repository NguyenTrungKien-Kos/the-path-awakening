"use client";

import * as React from "react";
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
  SparklesIcon,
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
    href: "/gm/pathways",
    label: "Pathway",
    icon: SparklesIcon,
    exact: false,
  },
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
  const activeLinkRef = React.useRef<HTMLAnchorElement | null>(null);

  React.useEffect(() => {
    const activeEl = activeLinkRef.current;
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ inline: "center", block: "nearest" });
    }
  }, [pathname]);

  return (
    <nav
      aria-label="Game Master navigation"
      className="no-scrollbar flex w-full min-w-0 flex-nowrap gap-1.5 overflow-x-auto pb-0.5 md:w-auto md:flex-wrap md:gap-2 md:overflow-visible md:pb-0"
    >
      {GM_NAV_ITEMS.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            ref={isActive ? activeLinkRef : undefined}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              GM_WOOD_BOARD_LINK_CLASS,
              "min-h-9 shrink-0 whitespace-nowrap px-2.5 py-1 md:min-h-7",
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
