import { describe, expect, it } from "vitest";
import { normalizePgConnectionString } from "@/lib/prisma";

describe("normalizePgConnectionString", () => {
  it("normalizes sslmode=require/prefer/verify-ca to sslmode=verify-full", () => {
    expect(
      normalizePgConnectionString(
        "postgresql://user:pass@ep-host.neon.tech/neondb?sslmode=require",
      ),
    ).toBe(
      "postgresql://user:pass@ep-host.neon.tech/neondb?sslmode=verify-full",
    );

    expect(
      normalizePgConnectionString(
        "postgresql://user:pass@ep-host.neon.tech/neondb?sslmode=prefer&connect_timeout=10",
      ),
    ).toBe(
      "postgresql://user:pass@ep-host.neon.tech/neondb?sslmode=verify-full&connect_timeout=10",
    );

    expect(
      normalizePgConnectionString(
        "postgresql://user:pass@ep-host.neon.tech/neondb?sslmode=verify-ca",
      ),
    ).toBe(
      "postgresql://user:pass@ep-host.neon.tech/neondb?sslmode=verify-full",
    );
  });

  it("preserves uselibpqcompat=true, explicit verify-full, and local URLs", () => {
    const libpqUrl =
      "postgresql://user:pass@ep-host.neon.tech/neondb?uselibpqcompat=true&sslmode=require";
    expect(normalizePgConnectionString(libpqUrl)).toBe(libpqUrl);

    const verifyFullUrl =
      "postgresql://user:pass@ep-host.neon.tech/neondb?sslmode=verify-full";
    expect(normalizePgConnectionString(verifyFullUrl)).toBe(verifyFullUrl);

    const localUrl = "postgresql://postgres:postgres@localhost:5432/postgres";
    expect(normalizePgConnectionString(localUrl)).toBe(localUrl);
    expect(normalizePgConnectionString(undefined)).toBeUndefined();
  });
});
