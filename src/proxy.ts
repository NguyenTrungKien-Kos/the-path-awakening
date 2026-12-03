import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Optimistic route guard for authenticated areas (`/saves`, `/play`, `/gm`).
 * Full session validation and RBAC checks run in `src/lib/dal.ts`.
 */
export function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie) {
    const loginUrl = new URL("/login", request.url);
    const returnPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (returnPath && returnPath !== "/") {
      loginUrl.searchParams.set("callbackUrl", returnPath);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/saves/:path*", "/play/:path*", "/gm/:path*"],
};
