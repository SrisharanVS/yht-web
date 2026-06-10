// POST /api/orders — Customer places a new order
// Runs abuse checks, generates 3-digit order number, creates thin reservation in DB,
// then publishes full order event to Ably "orders" channel for the mobile app.
// The mobile app is the operational source of truth; PostgreSQL holds a thin
// reservation record for order-number uniqueness and abuse protection.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateOrderNumber } from "@/lib/orderNumber";
import { checkAbuseStatus, expireStaleOrders } from "@/lib/abuseProtection";
import { publishToChannel } from "@/lib/ably";
import { ORDER_ACCEPTANCE_TTL_MS, ABLY_ORDERS_CHANNEL } from "@yht/shared";
import type { ApiResponse } from "@yht/shared";

export async function POST(request: Request) {
  try {
    // Run stale order expiration cleanup before checking active order counts
    await expireStaleOrders().catch((err) => console.error("expireStaleOrders failed:", err));

    const body = await request.json();
    const { deviceId, type, items, notes } = body;

    // Validate required fields
    if (!deviceId || !type || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "deviceId, type, and items are required" },
        { status: 400 }
      );
    }

    if (!["DINING", "TAKEAWAY"].includes(type)) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "type must be DINING or TAKEAWAY" },
        { status: 400 }
      );
    }

    // Get IP address for tracking
    const forwarded = request.headers.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0].trim() : null;

    // ── Abuse checks ──────────────────────────────────────────────────────────
    const abuseCheck = await checkAbuseStatus(deviceId);
    if (!abuseCheck.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          error:
            abuseCheck.reason === "BANNED"
              ? `Your device is temporarily banned. Try again after ${new Date(abuseCheck.banExpiresAt!).toLocaleTimeString()}`
              : abuseCheck.reason === "TOO_MANY_ACTIVE"
              ? "You have too many active orders. Please wait for your current orders to be served."
              : "Order rate limit exceeded. Please wait a moment.",
          data: { reason: abuseCheck.reason, banExpiresAt: abuseCheck.banExpiresAt },
        },
        { status: 429 }
      );
    }

    // ── Validate dishes ───────────────────────────────────────────────────────
    const dishIds = items.map((item: { dishId: string }) => item.dishId);
    const dishes = await prisma.dish.findMany({
      where: { id: { in: dishIds }, active: true },
    });

    const dishMap = new Map(dishes.map((d) => [d.id, d]));

    for (const item of items) {
      const dish = dishMap.get(item.dishId);
      if (!dish) {
        return NextResponse.json<ApiResponse>(
          { success: false, error: `Dish ${item.dishId} not found or unavailable` },
          { status: 400 }
        );
      }

      // Check dining/takeaway availability
      if (type === "DINING" && !dish.diningAvailable) {
        return NextResponse.json<ApiResponse>(
          { success: false, error: `${dish.name} is not available for dining` },
          { status: 400 }
        );
      }

      if (type === "TAKEAWAY" && !dish.takeawayAvailable) {
        return NextResponse.json<ApiResponse>(
          { success: false, error: `${dish.name} is not available for takeaway` },
          { status: 400 }
        );
      }
    }

    // ── Generate 3-digit order number ─────────────────────────────────────────
    const orderNumber = await generateOrderNumber();

    // ── Create order in DB ────────────────────────────────────────────────────
    const expiresAt = new Date(Date.now() + ORDER_ACCEPTANCE_TTL_MS);

    const order = await prisma.order.create({
      data: {
        orderNumber,
        deviceId,
        ipAddress,
        type,
        notes: notes?.trim() || null,
        expiresAt,
        items: {
          create: items.map((item: { dishId: string; quantity: number }) => ({
            dishId: item.dishId,
            quantity: item.quantity ?? 1,
          })),
        },
      },
      include: {
        items: {
          include: { dish: { include: { category: true } } },
        },
      },
    });

    // ── Serialize for JSON ────────────────────────────────────────────────────
    const serialized = {
      ...order,
      items: order.items.map((item) => ({
        ...item,
        dish: { ...item.dish, price: Number(item.dish.price) },
      })),
    };

    // ── Real-time: notify mobile app (vendor device) ───────────────────────────
    await publishToChannel(ABLY_ORDERS_CHANNEL, "order:new", serialized);

    return NextResponse.json<ApiResponse>(
      { success: true, data: serialized },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/orders]", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: "Failed to place order" },
      { status: 500 }
    );
  }
}
