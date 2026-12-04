import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const ALIASED_SSL_MODES = new Set(["prefer", "require", "verify-ca"]);

/**
 * Normalizes `pg` SSL mode aliases (`prefer`, `require`, `verify-ca`) to explicit
 * `verify-full` when `uselibpqcompat=true` is not set, preserving current security
 * semantics and preventing `pg-connection-string` deprecation warnings in Next.js dev.
 */
export function normalizePgConnectionString(
  connectionString: string | undefined,
): string | undefined {
  if (!connectionString) {
    return connectionString;
  }

  try {
    const url = new URL(connectionString);
    const useLibpqCompat = url.searchParams.get("uselibpqcompat") === "true";
    const sslMode = url.searchParams.get("sslmode")?.toLowerCase();

    if (!useLibpqCompat && sslMode && ALIASED_SSL_MODES.has(sslMode)) {
      url.searchParams.set("sslmode", "verify-full");
      return url.toString();
    }

    return connectionString;
  } catch {
    return connectionString;
  }
}

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: normalizePgConnectionString(process.env.DATABASE_URL),
  });
  return new PrismaClient({ adapter });
}

/** Shared PrismaClient singleton using the PostgreSQL driver adapter. */
export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
