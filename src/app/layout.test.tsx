import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  EB_Garamond: () => ({ variable: "--font-agmena" }),
  Geist_Mono: () => ({ variable: "--font-geist-mono" }),
}));

vi.mock("@/components/theme-provider", () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

import RootLayout, { viewport } from "@/app/layout";

describe("RootLayout viewport & global scroll configuration", () => {
  it("exports mobile-ready viewport metadata without disabling zoom", () => {
    expect(viewport).toEqual({
      width: "device-width",
      initialScale: 1,
      viewportFit: "cover",
      themeColor: "#0b0c14",
    });
    expect(viewport.userScalable).toBeUndefined();
    expect(viewport.maximumScale).toBeUndefined();
  });

  it("unlocks vertical scroll on html and body elements", () => {
    const htmlElement = RootLayout({
      children: <main>Child Content</main>,
      params: Promise.resolve({}),
    }) as ReactElement<{
      className: string;
      children: ReactElement<{ className: string }>;
    }>;

    expect(htmlElement.type).toBe("html");
    const htmlClasses = htmlElement.props.className.split(/\s+/);
    expect(htmlClasses).toContain("min-h-dvh");
    expect(htmlClasses).toContain("w-full");
    expect(htmlClasses).toContain("overflow-x-clip");
    expect(htmlClasses).not.toContain("overflow-y-auto");
    expect(htmlClasses).not.toContain("overflow-hidden");
    expect(htmlClasses).not.toContain("h-dvh");
    expect(htmlClasses).not.toContain("w-screen");

    const bodyElement = htmlElement.props.children;
    expect(bodyElement.type).toBe("body");
    const bodyClasses = bodyElement.props.className.split(/\s+/);
    expect(bodyClasses).toContain("min-h-dvh");
    expect(bodyClasses).toContain("w-full");
    expect(bodyClasses).toContain("overflow-x-clip");
    expect(bodyClasses).not.toContain("overflow-y-auto");
    expect(bodyClasses).not.toContain("overflow-hidden");
    expect(bodyClasses).not.toContain("h-dvh");
    expect(bodyClasses).not.toContain("w-screen");
  });

  it("defines mobile scroll, frame, touch-control, and safe-area helpers in globals.css", () => {
    const css = readFileSync(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );

    expect(css).toContain("min-height: 100dvh;");
    expect(css).toContain("overflow-x: clip;");
    expect(css).not.toContain("overflow-y: auto;");
    expect(css).toContain(".no-scrollbar");
    expect(css).toContain(".ts-mobile-frame");
    expect(css).toContain(".touch-game-control");
    expect(css).toContain("touch-action: none;");
    expect(css).toContain("-webkit-touch-callout: none;");
    expect(css).toContain("env(safe-area-inset-top");
    expect(css).toContain("env(safe-area-inset-right");
    expect(css).toContain("env(safe-area-inset-bottom");
    expect(css).toContain("env(safe-area-inset-left");
  });
});
