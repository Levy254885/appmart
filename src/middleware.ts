import { NextResponse, type NextRequest } from "next/server";

// Fast gate only: checks that a session cookie exists. The cookie itself is verified
// (signature, expiry, revocation, role) in server code via getSession()/requireAdmin().
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isAuthPage = pathname === "/account/login" || pathname === "/account/register";
  if (!isAuthPage && !req.cookies.get("session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/account/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/account/:path*", "/admin/:path*", "/wishlist", "/checkout/:path*", "/order-tracking"] };
