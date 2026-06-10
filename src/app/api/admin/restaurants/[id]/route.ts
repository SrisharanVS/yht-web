// PATCH /api/admin/restaurants/[id] — Update restaurant status
// Protected by ADMIN_SECRET_KEY environment variable (Bearer token).
//
// Request body: { "status": "active" | "suspended" | "trial" }
// Immediately takes effect — the next API call from that restaurant will be rejected.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminKey } from "@/lib/requireActiveRestaurant";
import type { ApiResponse } from "@yht/shared";

const VALID_STATUSES = ["ACTIVE", "SUSPENDED", "TRIAL"] as const;
type ValidStatus = (typeof VALID_STATUSES)[number];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = requireAdminKey(request);
  if (guard instanceof NextResponse) return guard;

  const { id } = await params;

  try {
    const body = await request.json();
    // Accept both lowercase ("active") and uppercase ("ACTIVE") from the UI
    const rawStatus = String(body.status ?? "").toUpperCase() as ValidStatus;

    if (!VALID_STATUSES.includes(rawStatus)) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          error: `Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`,
        },
        { status: 400 }
      );
    }

    const restaurant = await prisma.restaurant.update({
      where: { id },
      data: { status: rawStatus },
    });

    return NextResponse.json<ApiResponse>({
      success: true,
      data: {
        id: restaurant.id,
        name: restaurant.name,
        status: restaurant.status,
        updatedAt: restaurant.updatedAt,
      },
    });
  } catch (error: unknown) {
    // Prisma record-not-found
    if ((error as { code?: string }).code === "P2025") {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Restaurant not found" },
        { status: 404 }
      );
    }
    console.error("[PATCH /api/admin/restaurants/:id]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to update restaurant status" },
      { status: 500 }
    );
  }
}
