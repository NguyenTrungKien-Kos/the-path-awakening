import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GmNav } from "@/components/gm/gm-nav";
import { GmConsoleBanner, GmThemeViewport } from "@/components/gm/gm-shell";
import * as orientationModule from "@/lib/mobile/orientation";
import {
  GM_THEME_STORAGE_KEY,
  GmThemeProvider,
  GmThemeToggle,
  useGmTheme,
} from "@/components/gm/gm-theme";
import {
  getGmThemeClasses,
  GM_DIALOG_CONTENT_CLASS,
  GM_HEADER_LINK_CLASS,
  GM_LIGHT_TABLE_HEAD_CLASS,
  GM_LIGHT_TABLE_ROW_CLASS,
  GM_LIGHT_TABLE_WRAPPER_CLASS,
  GM_MOBILE_FRAME_CLASS,
  GM_WOOD_INPUT_CLASS,
  GM_WOOD_LABEL_CLASS,
  GM_WOOD_PANEL_STYLE,
  GmActionButton,
  GmPageHeader,
  GmPaginationBar,
} from "@/components/gm/gm-ui";
import { SiteHeaderShell } from "@/components/layout/site-header-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/gm",
}));

function ThemeProbe() {
  const { theme } = useGmTheme();
  return <span data-testid="gm-theme-value">{theme}</span>;
}

describe("GmThemeProvider & GmThemeToggle", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = `${GM_THEME_STORAGE_KEY}=; Path=/; Max-Age=0`;
  });

  it("does not render GmThemeToggle outside GmThemeProvider (e.g. on /codex)", () => {
    render(
      <SiteHeaderShell>
        <GmThemeToggle />
      </SiteHeaderShell>,
    );

    expect(
      screen.queryByRole("group", { name: /Game Master theme mode/i }),
    ).not.toBeInTheDocument();
    expect(document.querySelector("header")).toHaveAttribute(
      "data-gm-theme",
      "dark",
    );
  });

  it("defaults to light mode on first visit and persists light/dark selection across pages", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <GmThemeProvider>
        <SiteHeaderShell>
          <GmThemeToggle />
        </SiteHeaderShell>
        <GmNav />
        <ThemeProbe />
      </GmThemeProvider>,
    );

    const lightBtn = screen.getByRole("button", { name: /^Light$/i });
    const darkBtn = screen.getByRole("button", { name: /^Dark$/i });

    expect(lightBtn).toHaveAttribute("aria-pressed", "true");
    expect(darkBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("gm-theme-value")).toHaveTextContent("light");
    expect(document.querySelector("header")).toHaveAttribute(
      "data-gm-theme",
      "light",
    );

    await user.click(darkBtn);

    expect(lightBtn).toHaveAttribute("aria-pressed", "false");
    expect(darkBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("gm-theme-value")).toHaveTextContent("dark");
    expect(document.querySelector("header")).toHaveAttribute(
      "data-gm-theme",
      "dark",
    );
    expect(window.localStorage.getItem(GM_THEME_STORAGE_KEY)).toBe("dark");
    expect(document.cookie).toContain(`${GM_THEME_STORAGE_KEY}=dark`);

    // Simulate navigating to another /gm subpage (remounting provider)
    unmount();
    render(
      <GmThemeProvider>
        <SiteHeaderShell>
          <GmThemeToggle />
        </SiteHeaderShell>
        <ThemeProbe />
      </GmThemeProvider>,
    );

    expect(screen.getByTestId("gm-theme-value")).toHaveTextContent("dark");
    expect(
      screen.getByRole("button", { name: /^Dark$/i }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("clears dark text-shadow on header links in GM Light mode", () => {
    expect(GM_HEADER_LINK_CLASS).not.toContain("ts-text-shadow");
    expect(GM_HEADER_LINK_CLASS).toContain(
      "group-data-[gm-theme=light]/header:[text-shadow:none]",
    );
  });

  it("removes Game Master Console ribbon and Managing as label, and renders wood-board GmNav tabs with Codex and Open Save Slots links", () => {
    render(
      <GmThemeProvider>
        <GmConsoleBanner />
      </GmThemeProvider>,
    );

    expect(screen.queryByText(/Game Master Console/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Managing as/i)).not.toBeInTheDocument();

    const nav = screen.getByRole("navigation", {
      name: "Game Master navigation",
    });
    expect(nav.className).toContain("no-scrollbar");
    expect(nav.className).toContain("flex-nowrap");
    expect(nav.className).toContain("overflow-x-auto");
    expect(nav.className).toContain("md:flex-wrap");
    expect(nav.className).toContain("md:gap-2");

    const navLinks = nav.querySelectorAll("a");
    expect(navLinks).toHaveLength(9);
    for (const link of navLinks) {
      expect(link.className).toContain("shrink-0");
      expect(link.className).toContain("whitespace-nowrap");
      expect(link.className).toContain("min-h-9");
      expect(link.className).toContain("md:min-h-7");
      if (link.getAttribute("aria-current") === "page") {
        expect(link.className).toContain("text-[#fffdf7]");
        expect(link.className).toContain("border-[#f3c866]");
      } else {
        expect(link.className).toContain("text-[#fff8ea]");
        expect(link.className).toContain("border-[#b5874c]");
      }
    }
    expect(
      screen.getByRole("link", { name: "Overview" }),
    ).toHaveAttribute("aria-current", "page");
    expect(navLinks[6]).toHaveTextContent("Pathway");
    expect(navLinks[6]).toHaveAttribute("href", "/gm/pathways");
    expect(navLinks[7]).toHaveTextContent("Players & Logs");
    expect(navLinks[8]).toHaveTextContent("Codex");
    expect(navLinks[8]).toHaveAttribute("href", "/codex");

    const saveSlotsLink = screen.getByRole("link", {
      name: /^Open Save Slots$/i,
    });

    expect(saveSlotsLink).toHaveAttribute("href", "/saves");
    expect(saveSlotsLink.className).toContain("w-full");
    expect(saveSlotsLink.className).toContain("md:w-auto");
    expect(
      screen.queryByRole("link", { name: /Open Save Slots to Test Game/i }),
    ).not.toBeInTheDocument();
    expect(nav.parentElement).toContainElement(saveSlotsLink);
    expect(nav.parentElement?.className).toContain("flex-col");
    expect(nav.parentElement?.className).toContain("md:flex-row");

    const panel = document.querySelector("[data-slot='game-panel']");
    expect(panel?.parentElement?.className).toContain("sticky");
    expect(panel?.parentElement?.className).toContain("top-0");
    expect(panel?.parentElement?.className).not.toContain("md:sticky");
    expect(panel?.parentElement?.className).not.toContain("md:top-0");
    expect(panel?.parentElement?.className).toContain("z-30");
    expect(panel?.parentElement?.className).not.toContain("pb-2");
    expect(panel?.parentElement?.className).not.toContain("shrink-0");
  });

  it("uses bright parchment table overrides and full-width page descriptions in GM Light mode", () => {
    expect(GM_LIGHT_TABLE_WRAPPER_CLASS).toContain("bg-[#fbf2dc]");
    expect(GM_LIGHT_TABLE_WRAPPER_CLASS).toContain(
      "[&_[data-slot=table-container]]:bg-transparent",
    );
    expect(GM_LIGHT_TABLE_WRAPPER_CLASS).toContain(
      "[&_[data-slot=table-header]]:bg-transparent",
    );
    expect(GM_LIGHT_TABLE_HEAD_CLASS).toContain("bg-[#ebd7ab]");
    expect(GM_LIGHT_TABLE_ROW_CLASS).toContain("bg-[#fff9eb]");

    render(
      <GmThemeProvider>
        <GmPageHeader
          ribbonColor="purple"
          icon={<span />}
          title="Game Master Control Center"
          description="Monitor Pathway distribution directly from PostgreSQL."
        />
      </GmThemeProvider>,
    );

    const desc = screen.getByText(/directly from PostgreSQL/i);
    expect(desc.className).toContain("max-w-none");
    expect(desc.className).not.toContain("max-w-3xl");
  });

  it("renders wood-table panels in GM Light mode for console banner, toolbars, and pagination", () => {
    const lightClasses = getGmThemeClasses(true);
    expect(lightClasses.toolbarVariant).toBe("wood-table");
    expect(lightClasses.toolbarStyle).toEqual(GM_WOOD_PANEL_STYLE);
    expect(lightClasses.inputClass).toBe(GM_WOOD_INPUT_CLASS);
    expect(lightClasses.labelClass).toBe(GM_WOOD_LABEL_CLASS);
    expect(lightClasses.toolbarMetaMonoClass).toContain("text-[#f9e7be]");
    expect(lightClasses.surfaceVariant).toBe("regular-paper");
    expect(lightClasses.metaMonoClass).toContain("text-[#4a3118]");

    render(
      <GmThemeProvider initialTheme="light">
        <GmConsoleBanner />
        <GmPaginationBar
          ariaLabel="GM test pagination"
          page={1}
          totalPages={3}
          pageNumbers={[1, 2, 3]}
          hrefForPage={(p) => `/gm/items?page=${p}`}
        />
      </GmThemeProvider>,
    );

    const panels = document.querySelectorAll("[data-slot='game-panel']");
    expect(panels).toHaveLength(2);
    for (const panel of panels) {
      expect(panel).toHaveAttribute("data-variant", "wood-table");
    }

    const pageSummary = screen.getByText("Page 1 / 3");
    expect(pageSummary.className).toContain("text-[#f9e7be]");

    const pageTwoLink = screen.getByRole("link", { name: "2" });
    expect(pageTwoLink.className).toContain("text-[#f5e7ca]");
  });

  it("hydrates Dark mode from serverTheme without React hydration mismatch", async () => {
    window.localStorage.setItem(GM_THEME_STORAGE_KEY, "dark");
    document.cookie = `${GM_THEME_STORAGE_KEY}=dark; Path=/`;

    const tree = (
      <GmThemeProvider serverTheme="dark">
        <SiteHeaderShell>
          <GmThemeToggle />
        </SiteHeaderShell>
        <ThemeProbe />
      </GmThemeProvider>
    );

    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.appendChild(container);

    const recoverableErrors: unknown[] = [];
    let root: ReturnType<typeof hydrateRoot> | null = null;

    await act(async () => {
      root = hydrateRoot(container, tree, {
        onRecoverableError: (error) => {
          recoverableErrors.push(error);
        },
      });
    });

    expect(recoverableErrors).toHaveLength(0);
    expect(container.querySelector("header")).toHaveAttribute(
      "data-gm-theme",
      "dark",
    );
    expect(
      container.querySelector("[data-testid='gm-theme-value']"),
    ).toHaveTextContent("dark");

    await act(async () => {
      root?.unmount();
    });
    container.remove();
  });

  it("hydrates safely when legacy localStorage has dark before cookie exists, then migrates cookie", async () => {
    window.localStorage.setItem(GM_THEME_STORAGE_KEY, "dark");

    const tree = (
      <GmThemeProvider serverTheme="light">
        <SiteHeaderShell>
          <GmThemeToggle />
        </SiteHeaderShell>
        <ThemeProbe />
      </GmThemeProvider>
    );

    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.appendChild(container);

    const recoverableErrors: unknown[] = [];
    let root: ReturnType<typeof hydrateRoot> | null = null;

    await act(async () => {
      root = hydrateRoot(container, tree, {
        onRecoverableError: (error) => {
          recoverableErrors.push(error);
        },
      });
    });

    expect(recoverableErrors).toHaveLength(0);
    expect(document.cookie).toContain(`${GM_THEME_STORAGE_KEY}=dark`);
    expect(container.querySelector("header")).toHaveAttribute(
      "data-gm-theme",
      "dark",
    );

    await act(async () => {
      root?.unmount();
    });
    container.remove();
  });

  it("unlocks orientation on GmThemeViewport mount, renders responsive non-16:9 viewport, and tries landscape lock when clicking Open Save Slots", async () => {
    const user = userEvent.setup();
    const unlockSpy = vi
      .spyOn(orientationModule, "tryUnlockOrientation")
      .mockResolvedValue();
    const lockSpy = vi
      .spyOn(orientationModule, "tryLockLandscape")
      .mockResolvedValue({ locked: false, fullscreen: false });

    const { container } = render(
      <GmThemeProvider>
        <GmThemeViewport>
          <GmConsoleBanner />
        </GmThemeViewport>
      </GmThemeProvider>,
    );

    expect(unlockSpy).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByTestId("game-viewport-stage"),
    ).not.toBeInTheDocument();

    const viewport = container.querySelector("[data-gm-theme='light']");
    expect(viewport).toBeInTheDocument();
    expect(viewport?.className).toContain("h-dvh");
    expect(viewport?.className).toContain("w-full");
    expect(viewport?.className).toContain("overflow-hidden");
    expect(viewport?.className).toContain("lg:w-screen");
    expect(viewport?.className).not.toContain("min-h-dvh");

    const saveSlotsLink = screen.getByRole("link", {
      name: /^Open Save Slots$/i,
    });
    await user.click(saveSlotsLink);

    expect(lockSpy).toHaveBeenCalledTimes(1);

    unlockSpy.mockRestore();
    lockSpy.mockRestore();
  });

  it("scrolls the active GmNav tab into horizontal center view on mount", () => {
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    const scrollIntoViewSpy = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoViewSpy;

    try {
      render(
        <GmThemeProvider>
          <GmNav />
        </GmThemeProvider>,
      );

      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1);
      expect(scrollIntoViewSpy).toHaveBeenCalledWith({
        inline: "center",
        block: "nearest",
      });
    } finally {
      HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    }
  });

  it("applies mobile frame, dialog scroll bounds, xs touch target height, and responsive pagination layout", () => {
    const dialogClasses = GM_DIALOG_CONTENT_CLASS.split(/\s+/);
    expect(dialogClasses).toEqual(
      expect.arrayContaining([
        "w-[calc(100vw-1rem)]",
        "max-h-[90dvh]",
        "overflow-y-auto",
        "overscroll-contain",
      ]),
    );
    expect(GM_MOBILE_FRAME_CLASS).toBe("ts-mobile-frame");

    render(
      <GmThemeProvider>
        <GmActionButton type="button" size="xs">
          Tiny Action
        </GmActionButton>
        <GmPaginationBar
          ariaLabel="Mobile pagination check"
          page={2}
          totalPages={5}
          pageNumbers={[1, 2, 3, 4, 5]}
          hrefForPage={(p) => `/gm/items?page=${p}`}
        />
      </GmThemeProvider>,
    );

    const xsBtn = screen.getByRole("button", { name: "Tiny Action" });
    expect(xsBtn.className).toContain("max-md:min-h-8");

    const paginationPanel = document.querySelector("[data-slot='game-panel']");
    expect(paginationPanel).toHaveClass("ts-mobile-frame");

    const nav = screen.getByRole("navigation", {
      name: "Mobile pagination check",
    });
    expect(nav.className).toContain("flex-col");
    expect(nav.className).toContain("sm:flex-row");

    const prevLink = screen.getByRole("link", { name: /Prev/i });
    expect(prevLink.className).toContain("max-md:min-h-8");

    const inactivePageLink = screen.getByRole("link", { name: "1" });
    expect(inactivePageLink.className).toContain("max-md:min-h-8");
  });
});
