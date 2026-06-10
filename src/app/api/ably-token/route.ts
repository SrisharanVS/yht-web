// GET /api/ably-token — Issue Ably auth token for client-side subscriptions
// Keeps ABLY_API_KEY server-side only; clients use short-lived tokens.
//
// Vendor/admin tokens (mobile app) are issued only to ACTIVE restaurants —
// suspended restaurants cannot connect to the real-time order stream.

import { NextResponse } from "next/server";
import { createAblyToken, createVendorAblyToken } from "@/lib/ably";
import { verifyToken, extractToken } from "@/lib/auth";
import { requireActiveRestaurant } from "@/lib/requireActiveRestaurant";
import type { ApiResponse } from "@yht/shared";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId") || "anonymous";

    // Check if requesting user is an authenticated vendor/admin
    const authHeader = request.headers.get("authorization");
    const cookieString = request.headers.get("cookie");
    const token = extractToken(authHeader, cookieString);
    const payload = token ? verifyToken(token) : null;

    const isVendor = payload?.role === "VENDOR" || payload?.role === "ADMIN";

    if (isVendor) {
      // Vendors must belong to an ACTIVE restaurant to receive publish rights.
      // requireActiveRestaurant performs the full subscription check.
      const result = await requireActiveRestaurant(request);
      if (result instanceof NextResponse) {
        // 401 or 403 — propagate the structured error response
        return result;
      }

      const tokenRequest = await createVendorAblyToken(clientId);
      return NextResponse.json(tokenRequest);
    }

    // Anonymous customers get read-only subscribe tokens — no subscription check needed
    const tokenRequest = await createAblyToken(clientId);
    return NextResponse.json(tokenRequest);
  } catch (error) {
    console.error("[/api/ably-token]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to generate Ably token" },
      { status: 500 }
    );
  }
}
