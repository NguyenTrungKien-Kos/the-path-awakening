import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";

/** Error thrown when a server-side caller requires an authenticated user. */
export class UnauthorizedError extends Error {
  readonly status = 401;

  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** Per-request cached Better Auth session lookup. */
export const getSession = cache(async () => {
  return auth.api.getSession({
    headers: await headers(),
  });
});

/**
 * Ensures an authenticated user exists for the current request.
 * Pass `redirectTo` in Server Components/Actions to redirect instead of throwing.
 */
export async function requireUser(options?: { redirectTo?: string }) {
  const session = await getSession();
  if (!session?.user) {
    if (options?.redirectTo) {
      redirect(options.redirectTo);
    }
    throw new UnauthorizedError();
  }
  return session.user;
}
