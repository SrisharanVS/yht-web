// Next.js proxy (was middleware) — JWT-based route protection
// Protects /dashboard and /admin routes
// Next.js 16 renamed "middleware" to "proxy"

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken, extractToken } from "@/lib/auth";

// Routes that require authentication
const PROTECTED_ROUTES = ["/dashboard"];

// Routes that require ADMIN role specifically
const ADMIN_ROUTES: string[] = [];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  // Check if this route needs protection
  const isProtected = PROTECTED_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  if (!isProtected) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Extract token from Authorization header or cookie
  const authHeader = request.headers.get("authorization");
  const cookieString = request.headers.get("cookie");
  const token = extractToken(authHeader, cookieString);

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const payload = verifyToken(token);

  if (!payload) {
    // Invalid or expired token — redirect to login
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("auth_token");
    return response;
  }

  // Check admin-only routes
  const isAdminRoute = ADMIN_ROUTES.some((route) => pathname.startsWith(route));
  if (isAdminRoute && payload.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Inject user info into request headers for server components
  requestHeaders.set("x-user-id", payload.userId);
  requestHeaders.set("x-user-role", payload.role);
  requestHeaders.set("x-username", payload.username);

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/dashboard/:path*"],
};

// Also export as middleware for compatibility during transition
export { proxy as middleware };
