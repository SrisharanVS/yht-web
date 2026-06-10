// POST /api/auth — Login endpoint for vendor/admin
// Used by: mobile app (stores JWT in SecureStore for API calls)
// Returns JWT token + user info + restaurant info
//
// Login flow:
//   1. Verify username + password
//   2. Load the restaurant linked to the user
//   3. Check restaurant.status — reject with 403 if not ACTIVE
//   4. Sign JWT (includes restaurantId) and return

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { signToken, comparePassword } from "@/lib/auth";
import type { ApiResponse, AuthResponse } from "@yht/shared";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, password } = body;

    if (!username || !password) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Username and password are required" },
        { status: 400 }
      );
    }

    // ── 1. Find user with their restaurant ────────────────────────────────────
    const user = await prisma.user.findUnique({
      where: { username },
      include: { restaurant: true },
    });

    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // ── 2. Verify password ────────────────────────────────────────────────────
    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // ── 3. Check restaurant subscription status ───────────────────────────────
    // The server is the sole source of truth — never trust the client.
    if (user.restaurant.status !== "ACTIVE") {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "subscription_inactive" },
        { status: 403 }
      );
    }

    // ── 4. Sign JWT (includes restaurantId for downstream guards) ─────────────
    const token = signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
      restaurantId: user.restaurantId,
    });

    const response = NextResponse.json<ApiResponse<AuthResponse>>({
      success: true,
      data: {
        token,
        user: { id: user.id, username: user.username, role: user.role },
        restaurant: {
          id: user.restaurant.id,
          name: user.restaurant.name,
          status: user.restaurant.status,
        },
      },
    });

    // Set HTTP-only cookie for middleware to read (web app)
    response.cookies.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 8, // 8 hours
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[POST /api/auth]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/auth — Logout (clear cookie)
export async function DELETE() {
  const response = NextResponse.json<ApiResponse>({ success: true, message: "Logged out" });
  response.cookies.delete("auth_token");
  return response;
}
