import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGmTheme } from "@/components/gm/gm-theme";
import { GM_THEME_STORAGE_KEY } from "@/components/gm/gm-theme-shared";

const { mockRequireGameMaster, mockRedirect, mockCookiesGet } = vi.hoisted(
  () => ({
    mockRequireGameMaster: vi.fn(),
    mockRedirect: vi.fn((target: string) => {
      throw new Error(`NEXT_REDIRECT:${target}`);
    }),
    mockCookiesGet: vi.fn(),
  }),
);

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookiesGet,
  })),
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
  usePathname: () => "/gm",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/dal", () => ({
  requireGameMaster: mockRequireGameMaster,
  getSession: vi.fn(() => new Promise(() => {})),
}));

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () => <header data-testid="gm-site-header">SiteHeader</header>,
}));

vi.mock("@/components/gm/gm-shell", () => ({
  GmThemeViewport: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="gm-viewport">{children}</div>
  ),
  GmConsoleBanner: () => <div data-testid="gm-banner">GmConsoleBanner</div>,
}));

import GmLayout, { GmShellGuard } from "@/app/gm/layout";

function ThemeReadout() {
  const { theme } = useGmTheme();
  return <span data-testid="server-resolved-theme">{theme}</span>;
}

describe("GmLayout & GmShellGuard authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookiesGet.mockReturnValue(undefined);
  });

  it("blocks unauthenticated users before rendering SiteHeader, banner, or children", async () => {
    mockRequireGameMaster.mockImplementation(() => mockRedirect("/login"));

    await expect(
      GmShellGuard({
        children: <div data-testid="gm-secret">Secret GM Content</div>,
      }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");

    expect(mockRequireGameMaster).toHaveBeenCalledWith({
      redirectTo: "/saves",
    });
  });

  it("blocks PLAYER users before rendering SiteHeader, banner, or children", async () => {
    mockRequireGameMaster.mockImplementation(() => mockRedirect("/saves"));

    await expect(
      GmShellGuard({
        children: <div data-testid="gm-secret">Secret GM Content</div>,
      }),
    ).rejects.toThrow("NEXT_REDIRECT:/saves");
  });

  it("renders SiteHeader, GmConsoleBanner, and children for authenticated GAME_MASTER", async () => {
    mockRequireGameMaster.mockResolvedValue({
      id: "gm-1",
      name: "Game Master",
      email: "gm@pathawakening.demo",
      role: "GAME_MASTER",
    });

    const element = await GmShellGuard({
      children: <div data-testid="gm-secret">GM Workspace</div>,
    });
    render(element);

    expect(screen.getByTestId("gm-site-header")).toBeInTheDocument();

    const main = screen.getByRole("main");
    const banner = screen.getByTestId("gm-banner");
    const secret = screen.getByTestId("gm-secret");

    expect(main).not.toContainElement(banner);
    expect(main).toContainElement(secret);
    expect(banner.parentElement?.className).toContain("shrink-0");
    expect(banner.parentElement?.className).toContain("z-30");
    expect(main.className).toContain("overflow-y-auto");
    expect(main.className).toContain("overscroll-y-contain");
    expect(main.className).toContain("px-3");
    expect(main.className).toContain("sm:px-6");
    expect(main.className).toContain("pt-4");
    expect(main.className).not.toContain("pt-3");
    expect(secret).toHaveTextContent("GM Workspace");
  });

  it("does not expose SiteHeader or GM text in GmLayout fallback before auth resolves", () => {
    mockRequireGameMaster.mockReturnValue(new Promise(() => {}));

    render(
      <GmLayout params={Promise.resolve({})}>
        <div>Protected Page</div>
      </GmLayout>,
    );

    expect(screen.queryByTestId("gm-site-header")).not.toBeInTheDocument();
    expect(screen.queryByTestId("gm-banner")).not.toBeInTheDocument();
    expect(screen.queryByText("Protected Page")).not.toBeInTheDocument();
  });

  it("reads the GM theme cookie on the server and passes it to GmThemeProvider", async () => {
    mockRequireGameMaster.mockResolvedValue({
      id: "gm-1",
      name: "Game Master",
      email: "gm@pathawakening.demo",
      role: "GAME_MASTER",
    });
    mockCookiesGet.mockImplementation((name: string) =>
      name === GM_THEME_STORAGE_KEY ? { value: "dark" } : undefined,
    );

    const element = await GmShellGuard({
      children: <ThemeReadout />,
    });
    render(element);

    expect(mockCookiesGet).toHaveBeenCalledWith(GM_THEME_STORAGE_KEY);
    expect(screen.getByTestId("server-resolved-theme")).toHaveTextContent(
      "dark",
    );
  });
});
