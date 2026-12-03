import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Error thrown when a server-side caller requires an authenticated user. */
export class UnauthorizedError extends Error {
  readonly status = 401;

  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** Error thrown when an authenticated user lacks permission for a resource or action. */
export class ForbiddenError extends Error {
  readonly status = 403;

  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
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

/**
 * Ensures the authenticated user holds the `GAME_MASTER` role.
 * Pass `redirectTo` to redirect non-GM users instead of throwing `ForbiddenError`.
 */
export async function requireGameMaster(options?: {
  redirectTo?: string;
  unauthenticatedRedirectTo?: string;
}) {
  const user = await requireUser(
    options?.redirectTo
      ? { redirectTo: options.unauthenticatedRedirectTo ?? "/login" }
      : undefined,
  );

  if (user.role !== "GAME_MASTER") {
    if (options?.redirectTo) {
      redirect(options.redirectTo);
    }
    throw new ForbiddenError("Game Master access required");
  }

  return user;
}

/**
 * Ensures the specified `SaveSlot` exists and belongs to the given `userId`.
 * Filters directly by `{ id: saveSlotId, userId }` to prevent IDOR access.
 */
export async function requireOwnedSaveSlot(
  saveSlotId: string,
  userId: string,
  options?: { redirectTo?: string },
) {
  const normalizedSaveId = saveSlotId.trim();
  const normalizedUserId = userId.trim();

  if (!normalizedSaveId || !normalizedUserId) {
    if (options?.redirectTo) {
      redirect(options.redirectTo);
    }
    throw new ForbiddenError("Save slot not found or access denied");
  }

  const saveSlot = await prisma.saveSlot.findFirst({
    where: {
      id: normalizedSaveId,
      userId: normalizedUserId,
    },
  });

  if (!saveSlot) {
    if (options?.redirectTo) {
      redirect(options.redirectTo);
    }
    throw new ForbiddenError("Save slot not found or access denied");
  }

  return saveSlot;
}
