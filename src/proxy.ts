import { type NextRequest, NextResponse } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

/** Pages that need a signed-in user. */
const PROTECTED_PREFIXES = ["/subjects", "/library", "/search"];
/** Pages that only make sense when signed out. */
const AUTH_PAGES = ["/login", "/signup"];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function redirectTo(path: string, request: NextRequest, from: NextResponse) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  // Keep any refreshed session cookies on the redirect.
  for (const cookie of from.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

// This check is an optimistic first gate for navigation only. Every data
// read and mutation re-checks the user server-side, and row-level security
// enforces ownership in the database.
export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (!userId && matches(pathname, PROTECTED_PREFIXES)) {
    return redirectTo("/login", request, response);
  }
  if (userId && matches(pathname, AUTH_PAGES)) {
    return redirectTo("/subjects", request, response);
  }
  return response;
}

export const config = {
  matcher: [
    // Skip static assets and image optimisation.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
