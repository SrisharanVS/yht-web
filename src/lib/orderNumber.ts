// apps/web/src/lib/orderNumber.ts
// Thin wrapper that uses the shared pure generator + Prisma for the active number set.
// The web API is the only place that needs DB-backed order number generation.

import { prisma } from "@/lib/prisma";
import { generateOrderNumberFromSet } from "@yht/shared";
import { ORDER_NUMBER_WINDOW_MS } from "@yht/shared";

/**
 * Generate a unique 3-digit order number (100–999).
 * Queries PostgreSQL for active numbers in the last 15-minute window,
 * then delegates to the shared pure generator.
 *
 * Note: In the new architecture, the PostgreSQL Order table acts as a thin
 * reservation record for uniqueness + abuse protection. Full order state
 * lives in the mobile app's SQLite database.
 */
export async function generateOrderNumber(): Promise<number> {
  const windowStart = new Date(Date.now() - ORDER_NUMBER_WINDOW_MS);

  const activeOrders = await prisma.order.findMany({
    where: {
      createdAt: { gte: windowStart },
      status: {
        notIn: ["EXPIRED", "REJECTED", "COMPLETED"],
      },
    },
    select: { orderNumber: true },
  });

  const usedNumbers = new Set(activeOrders.map((o) => o.orderNumber));
  return generateOrderNumberFromSet(usedNumbers);
}
