import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "@/proxy";

describe("proxy route protection", () => {
  it("protects /saves, /play, and /gm routes in matcher config", () => {
    expect(config.matcher).toEqual(["/saves/:path*", "/play/:path*", "/gm/:path*"]);
  });

  it("redirects unauthenticated requests to /login with callbackUrl", () => {
    const paths = [
      "/saves",
      "/play/slot-1",
      "/gm",
      "/gm/cutscene",
      "/gm/dialogues",
      "/gm/items?page=2",
      "/gm/monsters",
      "/gm/players",
      "/gm/quests",
    ];

    for (const path of paths) {
      const request = new NextRequest(`http://localhost:3000${path}`);
      const response = proxy(request);

      expect(response.status).toBe(307);
      const location = response.headers.get("location");
      expect(location).not.toBeNull();
      const redirectUrl = new URL(location!);
      expect(redirectUrl.pathname).toBe("/login");
      expect(redirectUrl.searchParams.get("callbackUrl")).toBe(path);
    }
  });

  it("allows requests that include a standard Better Auth session cookie", () => {
    const request = new NextRequest("http://localhost:3000/saves", {
      headers: {
        cookie: "better-auth.session_token=test-token-value",
      },
    });

    const response = proxy(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("allows requests that include a __Secure- Better Auth session cookie", () => {
    const request = new NextRequest("https://example.com/gm", {
      headers: {
        cookie: "__Secure-better-auth.session_token=secure-token-value",
      },
    });

    const response = proxy(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
