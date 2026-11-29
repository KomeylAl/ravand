import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "atrina_session";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/my-work",
  "/inbox",
  "/projects",
  "/tasks",
  "/calendar",
  "/teams",
  "/clients",
  "/approvals",
  "/files",
  "/reports",
  "/workload",
  "/ai",
  "/search",
  "/settings",
  "/onboarding",
];

/**
 * Optimistic gate only: the cookie's presence is checked here; the session is
 * always re-validated against the database inside layouts, pages and actions.
 * Auth pages are intentionally never redirected from here — a stale cookie
 * must be able to reach /login instead of bouncing into a redirect loop.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (!hasSession && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/dashboard") {
      url.searchParams.set("next", `${pathname}${search}`);
    }
    return NextResponse.redirect(url);
  }

  if (hasSession && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|woff2?)$).*)"],
};
