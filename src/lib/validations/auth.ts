import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: "Please enter a valid email address." })),
  password: z
    .string()
    .min(8, { error: "Password must be at least 8 characters." })
    .max(128, { error: "Password must be at most 128 characters." }),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .max(40, { error: "Display name must be at most 40 characters." })
    .optional(),
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: "Please enter a valid email address." })),
  password: z
    .string()
    .min(8, { error: "Password must be at least 8 characters." })
    .max(128, { error: "Password must be at most 128 characters." }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;

export interface AuthValidationResult {
  fieldErrors: Record<string, string[] | undefined>;
  formErrors: string[];
}

/** Formats Zod 4 validation issues using `z.flattenError()`. */
export function formatAuthValidationErrors(
  error: z.ZodError,
): AuthValidationResult {
  const flattened = z.flattenError(error);
  return {
    fieldErrors: flattened.fieldErrors,
    formErrors: flattened.formErrors,
  };
}

/** Derives a non-empty display name from user input or the email prefix. */
export function deriveDisplayName(email: string, name?: string): string {
  const trimmedName = name?.trim();
  if (trimmedName) {
    return trimmedName;
  }

  const localPart = email.trim().split("@")[0]?.trim();
  return localPart ? localPart.slice(0, 40) : "Adventurer";
}

function isSafeRelativePath(path: string | null | undefined): path is string {
  if (!path) return false;
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");
}

/**
 * Resolves post-authentication route by role:
 * - `GAME_MASTER` defaults to `/gm` (and can also access `/saves` or `/play` callbackUrls)
 * - `PLAYER` defaults to `/saves` (and cannot be redirected to `/gm`)
 */
export function resolvePostAuthRedirect(
  role?: string | null,
  callbackUrl?: string | null,
): string {
  const isGm = role === "GAME_MASTER";
  const defaultRoute = isGm ? "/gm" : "/saves";

  if (!isSafeRelativePath(callbackUrl)) {
    return defaultRoute;
  }

  if (callbackUrl === "/login" || callbackUrl === "/register") {
    return defaultRoute;
  }

  if (!isGm && (callbackUrl === "/gm" || callbackUrl.startsWith("/gm/"))) {
    return "/saves";
  }

  return callbackUrl;
}
