import { describe, expect, it } from "vitest";
import { normalizePgConnectionString } from "@/lib/prisma";
import { resolveVercelBuildSteps } from "../../scripts/vercel-build.mjs";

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

describe("resolveVercelBuildSteps", () => {
  it("skips prisma migrate deploy on Vercel preview deployments", () => {
    const steps = resolveVercelBuildSteps({ VERCEL_ENV: "preview" });
    expect(
      steps.map((s: { command: string; args: string[] }) => `${s.command} ${s.args.join(" ")}`),
    ).toEqual(["npx prisma generate", "npm run build"]);
  });

  it("runs prisma migrate deploy with PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1 on production", () => {
    const steps = resolveVercelBuildSteps({ VERCEL_ENV: "production" });
    expect(
      steps.map((s: { command: string; args: string[] }) => `${s.command} ${s.args.join(" ")}`),
    ).toEqual([
      "npx prisma generate",
      "npx prisma migrate deploy",
      "npm run build",
    ]);
    expect(steps[1]?.envOverrides).toEqual({
      PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "1",
    });

    const overridden = resolveVercelBuildSteps({
      VERCEL_ENV: "production",
      PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "0",
    });
    expect(overridden[1]?.envOverrides).toEqual({
      PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "0",
    });
  });
});
