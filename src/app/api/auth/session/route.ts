// GET /api/auth/session — Validate an existing session token
// Used by the mobile app on every startup to verify the stored JWT is still valid
// and that the restaurant subscription is still active.
//
// Response shapes:
//   200 — { authenticated: true, user: {...}, restaurant: {...} }
//   401 — { error: "unauthorized" }             (missing / expired token)
//   403 — { error: "subscription_inactive" }    (restaurant suspended or trial)

import { NextResponse } from "next/server";
import { requireActiveRestaurant } from "@/lib/requireActiveRestaurant";
import type { ApiResponse } from "@yht/shared";

export async function GET(request: Request) {
  // requireActiveRestaurant handles all token/status checks centrally
  const result = await requireActiveRestaurant(request);

  // If it returned a NextResponse, it's an error (401 or 403) — pass it through
  if (result instanceof NextResponse) {
    return result;
  }

  const { user, restaurant } = result;

  return NextResponse.json<
    ApiResponse<{
      authenticated: true;
      user: { id: string; username: string };
      restaurant: { id: string; name: string; status: string };
    }>
  >({
    success: true,
    data: {
      authenticated: true,
      user: { id: user.id, username: user.username },
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        status: restaurant.status,
      },
    },
  });
}
