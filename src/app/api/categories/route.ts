// GET /api/categories — List all categories
// POST /api/categories — Create category (Admin only, called from mobile admin screen)

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRestaurant } from "@/lib/requireActiveRestaurant";
import { publishToChannel } from "@/lib/ably";
import { ABLY_MENU_CHANNEL } from "@yht/shared";
import type { ApiResponse } from "@yht/shared";

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json<ApiResponse>({ success: true, data: categories });
  } catch (error) {
    console.error("[GET /api/categories]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    // Require ACTIVE restaurant + admin role
    const session = await requireActiveRestaurant(request);
    if (session instanceof NextResponse) return session;

    if (session.user.role !== "ADMIN") {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Admin access required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, sortOrder } = body;

    if (!name?.trim()) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Category name is required" },
        { status: 400 }
      );
    }

    const category = await prisma.category.create({
      data: {
        name: name.trim(),
        sortOrder: sortOrder ?? 0,
      },
    });

    await publishToChannel(ABLY_MENU_CHANNEL, "menu:updated", { categoryId: category.id });

    return NextResponse.json<ApiResponse>(
      { success: true, data: category },
      { status: 201 }
    );
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Category name already exists" },
        { status: 409 }
      );
    }
    console.error("[POST /api/categories]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to create category" },
      { status: 500 }
    );
  }
}
