import { redirect } from "next/navigation";
import { getSession } from "@/lib/dal";
import { resolvePostAuthRedirect } from "@/lib/validations/auth";

/**
 * Redirects already-authenticated users away from `/login` and `/register`.
 * Rendered inside a `<Suspense>` boundary so `cacheComponents` keeps the outer route fast.
 */
export async function RedirectIfAuthenticated() {
  let session: Awaited<ReturnType<typeof getSession>> = null;
  try {
    session = await getSession();
  } catch {
    return null;
  }

  if (session?.user) {
    redirect(resolvePostAuthRedirect(session.user.role));
  }

  return null;
}
