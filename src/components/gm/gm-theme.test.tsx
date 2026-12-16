import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GmNav } from "@/components/gm/gm-nav";
import { GmConsoleBanner } from "@/components/gm/gm-shell";
import {
  GM_THEME_STORAGE_KEY,
  GmThemeProvider,
  GmThemeToggle,
  useGmTheme,
} from "@/components/gm/gm-theme";
import { GM_HEADER_LINK_CLASS } from "@/components/gm/gm-ui";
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

  it("renders Open Save Slots to Test Game on the same row as GmNav inside GmConsoleBanner", () => {
    render(
      <GmThemeProvider>
        <GmConsoleBanner managerLabel="Game Master" />
      </GmThemeProvider>,
    );

    const nav = screen.getByRole("navigation", {
      name: "Game Master navigation",
    });
    const saveSlotsLink = screen.getByRole("link", {
      name: /Open Save Slots to Test Game/i,
    });

    expect(saveSlotsLink).toHaveAttribute("href", "/saves");
    expect(nav.parentElement).toContainElement(saveSlotsLink);
  });
});
