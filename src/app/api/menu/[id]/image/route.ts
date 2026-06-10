// POST /api/menu/[id]/image — Upload dish image to Vercel Blob
// Admin only. Called from mobile admin screen. Returns blob URL stored in dish record.

import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { verifyToken, extractToken } from "@/lib/auth";
import { publishToChannel } from "@/lib/ably";
import { ABLY_MENU_CHANNEL } from "@yht/shared";
import type { ApiResponse } from "@yht/shared";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const token = extractToken(
    request.headers.get("authorization"),
    request.headers.get("cookie")
  );
  const payload = token ? verifyToken(token) : null;

  if (!payload || payload.role !== "ADMIN") {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Admin access required" },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("image") as File | null;

    if (!file) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "No image file provided" },
        { status: 400 }
      );
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "File must be an image" },
        { status: 400 }
      );
    }

    // Max 5MB
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Image must be under 5MB" },
        { status: 400 }
      );
    }

    // Upload to Vercel Blob
    const ext = file.type.split("/")[1] || "jpg";
    const filename = `dishes/${id}-${Date.now()}.${ext}`;

    const blob = await put(filename, file, {
      access: "public",
      contentType: file.type,
    });

    // Update dish with blob URL and path
    const dish = await prisma.dish.update({
      where: { id },
      data: {
        imageUrl: blob.url,
        imagePath: blob.pathname,
      },
    });

    await publishToChannel(ABLY_MENU_CHANNEL, "menu:updated", { dishId: id });

    return NextResponse.json<ApiResponse>({
      success: true,
      data: { imageUrl: blob.url, imagePath: blob.pathname, dish },
    });
  } catch (error) {
    console.error("[POST /api/menu/:id/image]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Image upload failed" },
      { status: 500 }
    );
  }
}
