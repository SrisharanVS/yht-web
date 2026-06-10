// GET /api/orders/[id] — Customer polls their order status
// Reads from the PostgreSQL thin reservation record.
// Real-time updates come via Ably "order:{id}" channel subscription on the client.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRestaurant } from "@/lib/requireActiveRestaurant";
import type { ApiResponse, OrderStatus } from "@yht/shared";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!id) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Order ID is required" },
      { status: 400 }
    );
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            dish: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }

    const serialized = {
      ...order,
      items: order.items.map((item) => ({
        ...item,
        dish: { ...item.dish, price: Number(item.dish.price) },
      })),
    };

    return NextResponse.json<ApiResponse>({
      success: true,
      data: serialized as any,
    });
  } catch (error) {
    console.error("[GET /api/orders/:id]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to fetch order status" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!id) {
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Order ID is required" },
      { status: 400 }
    );
  }

  // Guard: Only active vendors can update order status
  const guardResult = await requireActiveRestaurant(request);
  if (guardResult instanceof NextResponse) {
    return guardResult;
  }

  try {
    const body = await request.json();
    const { status, items } = body;

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Update items if provided
      if (items && Array.isArray(items)) {
        for (const item of items) {
          await tx.orderItem.update({
            where: { id: item.id },
            data: {
              completed: item.completed,
              completedAt: item.completed ? new Date() : null,
            },
          });
        }
      }

      // 2. Update order status if provided
      const updateData: any = {};
      if (status) {
        updateData.status = status;
        if (status === "ACTIVE") {
          updateData.acceptedAt = new Date();
        } else if (status === "COMPLETED") {
          updateData.completedAt = new Date();
        }
      }

      if (Object.keys(updateData).length > 0) {
        return tx.order.update({
          where: { id },
          data: updateData,
          include: {
            items: {
              include: { dish: true },
            },
          },
        });
      }

      return tx.order.findUnique({
        where: { id },
        include: {
          items: {
            include: { dish: true },
          },
        },
      });
    });

    if (!updated) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }

    const serialized = {
      ...updated,
      items: updated.items.map((item) => ({
        ...item,
        dish: { ...item.dish, price: Number(item.dish.price) },
      })),
    };

    return NextResponse.json<ApiResponse>({
      success: true,
      data: serialized as any,
    });
  } catch (error) {
    console.error("[PATCH /api/orders/:id]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to update order" },
      { status: 500 }
    );
  }
}
