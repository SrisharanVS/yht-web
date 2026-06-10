// POST /api/admin/auth — Validate admin key and set a session cookie.
// This is only used by the web admin login form.

import { NextResponse } from "next/server";
import type { ApiResponse } from "@yht/shared";

export async function POST(request: Request) {
  try {
    const { key } = await request.json();
    const expectedKey = process.env.ADMIN_SECRET_KEY;

    if (!expectedKey) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Admin not configured" },
        { status: 500 }
      );
    }

    if (!key || key !== expectedKey) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Invalid admin key" },
        { status: 401 }
      );
    }

    const response = NextResponse.json<ApiResponse>({ success: true });

    // Set the admin_key cookie for the browser session
    response.cookies.set("admin_key", key, {
      httpOnly: true,
      secure: false, // Set to false to support local testing/development over HTTP
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 hours
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[POST /api/admin/auth]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/auth — Clear admin session cookie (logout)
export async function DELETE() {
  const response = NextResponse.json<ApiResponse>({ success: true, message: "Logged out" });
  response.cookies.delete("admin_key");
  return response;
}
