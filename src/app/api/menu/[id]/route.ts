// PUT /api/menu/[id] — Update dish (Admin only, called from mobile admin screen)
// DELETE /api/menu/[id] — Soft delete dish (Admin only)

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRestaurant } from "@/lib/requireActiveRestaurant";
import { publishToChannel } from "@/lib/ably";
import { del } from "@vercel/blob";
import { ABLY_MENU_CHANNEL } from "@yht/shared";
import type { ApiResponse } from "@yht/shared";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const dish = await prisma.dish.findUnique({
      where: { id },
      include: { category: true },
    });

    if (!dish) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Dish not found" },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse>({
      success: true,
      data: { ...dish, price: Number(dish.price) },
    });
  } catch (error) {
    console.error("[GET /api/menu/:id]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to fetch dish" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Require ACTIVE restaurant + admin role
  const session = await requireActiveRestaurant(request);
  if (session instanceof NextResponse) return session;
  if (session.user.role !== "ADMIN") {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Admin access required" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const {
      name,
      categoryId,
      price,
      diningAvailable,
      takeawayAvailable,
      imageUrl,
      imagePath,
      active,
      sortOrder,
    } = body;

    const dish = await prisma.dish.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(categoryId !== undefined && { categoryId }),
        ...(price !== undefined && { price }),
        ...(diningAvailable !== undefined && { diningAvailable }),
        ...(takeawayAvailable !== undefined && { takeawayAvailable }),
        ...(imageUrl !== undefined && { imageUrl }),
        ...(imagePath !== undefined && { imagePath }),
        ...(active !== undefined && { active }),
        ...(sortOrder !== undefined && { sortOrder }),
      },
      include: { category: true },
    });

    await publishToChannel(ABLY_MENU_CHANNEL, "menu:updated", { dishId: dish.id });

    return NextResponse.json<ApiResponse>({
      success: true,
      data: { ...dish, price: Number(dish.price) },
    });
  } catch (error) {
    console.error("[PUT /api/menu/:id]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to update dish" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Require ACTIVE restaurant + admin role
  const session = await requireActiveRestaurant(request);
  if (session instanceof NextResponse) return session;
  if (session.user.role !== "ADMIN") {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Admin access required" },
      { status: 403 }
    );
  }

  try {
    const dish = await prisma.dish.findUnique({ where: { id } });

    if (!dish) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Dish not found" },
        { status: 404 }
      );
    }

    // Delete image from Vercel Blob if present
    if (dish.imagePath) {
      try {
        await del(dish.imagePath);
      } catch (blobError) {
        console.warn("Failed to delete blob image:", blobError);
        // Continue with dish deletion even if blob deletion fails
      }
    }

    // Soft delete
    await prisma.dish.update({
      where: { id },
      data: { active: false },
    });

    await publishToChannel(ABLY_MENU_CHANNEL, "menu:updated", { dishId: id });

    return NextResponse.json<ApiResponse>({
      success: true,
      message: "Dish deactivated",
    });
  } catch (error) {
    console.error("[DELETE /api/menu/:id]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to delete dish" },
      { status: 500 }
    );
  }
}
