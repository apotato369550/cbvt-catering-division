import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./lib/session-token";

export async function proxy(request: NextRequest) {
  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );
  const isLogin = request.nextUrl.pathname === "/login";

  if (!session && !isLogin) {
    return NextResponse.redirect(new URL("/login", request.url), 303);
  }

  if (session && isLogin) {
    return NextResponse.redirect(new URL("/", request.url), 303);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static/|_next/image(?:/|$)|_next/webpack-hmr(?:/|$)|(?:favicon\\.ico|icon(?:\\.[^/]+)?|apple-icon\\.png|icon-dark-32x32\\.png|icon-light-32x32\\.png|placeholder(?:-logo|-user)?\\.(?:png|svg|jpg))$).*)",
  ],
};
