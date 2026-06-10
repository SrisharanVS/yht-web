// GET /api/admin/restaurants — List all restaurants
// Protected by ADMIN_SECRET_KEY environment variable (Bearer token).
//
// This endpoint is for the web admin dashboard, not the mobile app.
// It intentionally uses a separate admin key rather than a JWT because
// there is no web-based login — the operator accesses the dashboard directly.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminKey } from "@/lib/requireActiveRestaurant";
import type { ApiResponse } from "@yht/shared";

export async function GET(request: Request) {
  const guard = requireAdminKey(request);
  if (guard instanceof NextResponse) return guard;

  try {
    const restaurants = await prisma.restaurant.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { users: true } },
      },
    });

    return NextResponse.json<ApiResponse>({
      success: true,
      data: restaurants.map((r) => ({
        id: r.id,
        name: r.name,
        status: r.status,
        userCount: r._count.users,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      })),
    });
  } catch (error) {
    console.error("[GET /api/admin/restaurants]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to fetch restaurants" },
      { status: 500 }
    );
  }
}
