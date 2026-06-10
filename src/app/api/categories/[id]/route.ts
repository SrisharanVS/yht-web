// PUT /api/categories/[id] — Update category (Admin only)
// DELETE /api/categories/[id] — Soft delete (Admin only)
// Publishes menu:updated to Ably so mobile refreshes its local cache.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken, extractToken } from "@/lib/auth";
import { publishToChannel } from "@/lib/ably";
import { ABLY_MENU_CHANNEL } from "@yht/shared";
import type { ApiResponse } from "@yht/shared";

function requireAdmin(request: Request) {
  const token = extractToken(
    request.headers.get("authorization"),
    request.headers.get("cookie")
  );
  const payload = token ? verifyToken(token) : null;
  return payload?.role === "ADMIN" ? payload : null;
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!requireAdmin(request)) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Admin access required" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { name, sortOrder, active } = body;

    const category = await prisma.category.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(active !== undefined && { active }),
      },
    });

    await publishToChannel(ABLY_MENU_CHANNEL, "menu:updated", { categoryId: id });
    return NextResponse.json<ApiResponse>({ success: true, data: category });
  } catch (error) {
    console.error("[PUT /api/categories/:id]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to update category" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!requireAdmin(request)) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Admin access required" },
      { status: 403 }
    );
  }

  try {
    // Soft delete — mark inactive rather than hard delete
    await prisma.category.update({
      where: { id },
      data: { active: false },
    });

    await publishToChannel(ABLY_MENU_CHANNEL, "menu:updated", { categoryId: id });
    return NextResponse.json<ApiResponse>({
      success: true,
      message: "Category deactivated",
    });
  } catch (error) {
    console.error("[DELETE /api/categories/:id]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to delete category" },
      { status: 500 }
    );
  }
}
