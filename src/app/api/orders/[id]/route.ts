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
      // Lock the order row to serialize concurrent updates to the same order
      await tx.$executeRaw`SELECT 1 FROM "Order" WHERE id = ${id} FOR UPDATE`;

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

      // 2. Determine and update order status
      const updateData: any = {};

      if (items && Array.isArray(items)) {
        // Recalculate status based on the database state of all items of this order
        const allItems = await tx.orderItem.findMany({
          where: { orderId: id },
        });
        const allCompleted = allItems.every((i) => i.completed);
        const anyCompleted = allItems.some((i) => i.completed);

        // Fetch current status to check if it's in a modifiable state
        const currentOrder = await tx.order.findUnique({
          where: { id },
          select: { status: true },
        });

        if (currentOrder && ["PENDING_ACCEPTANCE", "ACTIVE", "PARTIALLY_COMPLETED", "COMPLETED"].includes(currentOrder.status)) {
          let computedStatus: OrderStatus = "ACTIVE";
          if (allItems.length > 0) {
            if (allCompleted) {
              computedStatus = "COMPLETED";
            } else if (anyCompleted) {
              computedStatus = "PARTIALLY_COMPLETED";
            }
          }
          
          updateData.status = computedStatus;
          if (computedStatus === "COMPLETED") {
            updateData.completedAt = new Date();
          }
        }
      } else if (status) {
        // Direct status update if no items were provided (e.g. for accept/reject/expire)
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
