// apps/web/src/lib/requireActiveRestaurant.ts
// Reusable server-side guard for all vendor/admin API routes.
//
// Verifies the JWT, loads the user and their restaurant, and checks
// that the restaurant status is ACTIVE. Returns either a structured
// success payload or a NextResponse error (ready to return from a route).
//
// Usage:
//   const result = await requireActiveRestaurant(request);
//   if (result instanceof NextResponse) return result;
//   const { user, restaurant } = result;

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken, extractToken } from "@/lib/auth";
import type { ApiResponse } from "@yht/shared";

interface ActiveSession {
  user: {
    id: string;
    username: string;
    role: string;
    restaurantId: string;
  };
  restaurant: {
    id: string;
    name: string;
    status: string;
  };
}

/**
 * Guard middleware for all protected API routes.
 *
 * @returns ActiveSession on success, or a NextResponse (401/403) on failure.
 *
 * The caller MUST check `instanceof NextResponse` and return early:
 *   const result = await requireActiveRestaurant(request);
 *   if (result instanceof NextResponse) return result;
 */
export async function requireActiveRestaurant(
  request: Request
): Promise<ActiveSession | NextResponse> {
  // ── 1. Extract and verify JWT ──────────────────────────────────────────────
  const authHeader = request.headers.get("authorization");
  const cookieString = request.headers.get("cookie");
  const rawToken = extractToken(authHeader, cookieString);

  if (!rawToken) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "unauthorized" },
      { status: 401 }
    );
  }

  const payload = verifyToken(rawToken);
  if (!payload) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "unauthorized" },
      { status: 401 }
    );
  }

  // ── 2. Load user with restaurant ───────────────────────────────────────────
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: { restaurant: true },
  });

  if (!user || !user.restaurant) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "unauthorized" },
      { status: 401 }
    );
  }

  // ── 3. Check restaurant status ─────────────────────────────────────────────
  if (user.restaurant.status !== "ACTIVE") {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "subscription_inactive" },
      { status: 403 }
    );
  }

  return {
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      restaurantId: user.restaurantId,
    },
    restaurant: {
      id: user.restaurant.id,
      name: user.restaurant.name,
      status: user.restaurant.status,
    },
  };
}

/**
 * Guard middleware that only requires admin role (not restaurant status check).
 * Used for admin endpoints that manage restaurant status itself.
 *
 * Checks the ADMIN_SECRET_KEY environment variable against a Bearer token.
 */
export function requireAdminKey(request: Request): NextResponse | true {
  const adminKey = process.env.ADMIN_SECRET_KEY;
  if (!adminKey) {
    console.error("[requireAdminKey] ADMIN_SECRET_KEY is not set");
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Admin not configured" },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get("authorization");
  let providedKey = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  // Fallback to cookie if Authorization header is not set
  if (!providedKey) {
    const cookieHeader = request.headers.get("cookie") || "";
    providedKey = cookieHeader
      .split("; ")
      .find((c) => c.trim().startsWith("admin_key="))
      ?.split("=")[1] || null;
  }

  if (!providedKey || providedKey !== adminKey) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "unauthorized" },
      { status: 401 }
    );
  }

  return true;
}
