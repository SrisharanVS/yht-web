// GET /api/menu — Public menu (all active dishes with categories)
// POST /api/menu — Create dish (Admin only, called from mobile admin screen)
// On mutation, publishes menu:updated to the Ably "menu" channel so the mobile
// app can refresh its local SQLite menu cache.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRestaurant } from "@/lib/requireActiveRestaurant";
import { publishToChannel } from "@/lib/ably";
import { ABLY_MENU_CHANNEL } from "@yht/shared";
import type { ApiResponse } from "@yht/shared";

export async function GET() {
  try {
    const dishes = await prisma.dish.findMany({
      where: { active: true },
      include: { category: true },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    });

    // Serialize Decimal prices to numbers
    const serialized = dishes.map((d) => ({
      ...d,
      price: Number(d.price),
    }));

    return NextResponse.json<ApiResponse>({ success: true, data: serialized });
  } catch (error) {
    console.error("[GET /api/menu]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to fetch menu" },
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
    const {
      name,
      categoryId,
      price,
      diningAvailable,
      takeawayAvailable,
      imageUrl,
      imagePath,
      sortOrder,
    } = body;

    if (!name?.trim() || !categoryId || price === undefined) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "name, categoryId, and price are required" },
        { status: 400 }
      );
    }

    const dish = await prisma.dish.create({
      data: {
        name: name.trim(),
        categoryId,
        price,
        diningAvailable: diningAvailable ?? true,
        takeawayAvailable: takeawayAvailable ?? true,
        imageUrl: imageUrl ?? null,
        imagePath: imagePath ?? null,
        sortOrder: sortOrder ?? 0,
      },
      include: { category: true },
    });

    // Notify mobile app to refresh its local menu cache
    await publishToChannel(ABLY_MENU_CHANNEL, "menu:updated", { dishId: dish.id });

    return NextResponse.json<ApiResponse>(
      { success: true, data: { ...dish, price: Number(dish.price) } },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/menu]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to create dish" },
      { status: 500 }
    );
  }
}
