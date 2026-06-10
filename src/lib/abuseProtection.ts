// Anti-abuse protection system
// Tracks device fingerprints, enforces order limits, and bans repeat offenders

import { prisma } from "@/lib/prisma";
import {
  DEVICE_BAN_DURATION_MS,
  MAX_ACTIVE_ORDERS_PER_DEVICE,
  ABUSE_THRESHOLD,
} from "@yht/shared";
import type { AbuseCheckResult } from "@yht/shared";

/**
 * Run all abuse checks for a device before allowing a new order.
 * Returns { allowed: false, reason } if any check fails.
 */
export async function checkAbuseStatus(
  deviceId: string
): Promise<AbuseCheckResult> {
  // 1. Check for active ban
  const ban = await getActiveBan(deviceId);
  if (ban) {
    return {
      allowed: false,
      reason: "BANNED",
      banExpiresAt: ban.expiresAt.toISOString(),
    };
  }

  // 2. Check active order count
  const activeCount = await countActiveOrders(deviceId);
  if (activeCount >= MAX_ACTIVE_ORDERS_PER_DEVICE) {
    return {
      allowed: false,
      reason: "TOO_MANY_ACTIVE",
    };
  }

  return { allowed: true };
}

/**
 * Get the current active ban for a device, if any.
 */
export async function getActiveBan(deviceId: string) {
  return prisma.deviceBan.findFirst({
    where: {
      deviceId,
      expiresAt: { gt: new Date() },
    },
    orderBy: { expiresAt: "desc" },
  });
}

/**
 * Count active (non-expired, non-completed) orders for a device.
 * Filters to orders placed in the last 2 hours as a fallback for stale/stuck records.
 */
export async function countActiveOrders(deviceId: string): Promise<number> {
  const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 hours
  return prisma.order.count({
    where: {
      deviceId,
      status: {
        in: ["PENDING_ACCEPTANCE", "ACTIVE", "PARTIALLY_COMPLETED"],
      },
      createdAt: {
        gt: cutoff,
      },
    },
  });
}

/**
 * Record an expired/unaccepted order for a device.
 * If the device reaches the abuse threshold, bans it for 1 hour.
 *
 * Note: We only count CONSECUTIVE failures. A successful order acceptance
 * resets the counter.
 */
export async function recordExpiredOrder(deviceId: string): Promise<void> {
  const record = await prisma.abuseRecord.upsert({
    where: { deviceId },
    update: {
      expiredCount: { increment: 1 },
      lastExpiredAt: new Date(),
    },
    create: {
      deviceId,
      expiredCount: 1,
      lastExpiredAt: new Date(),
    },
  });

  if (record.expiredCount >= ABUSE_THRESHOLD) {
    await banDevice(deviceId, "3 consecutive unaccepted orders");
    // Reset counter after banning
    await prisma.abuseRecord.update({
      where: { deviceId },
      data: { expiredCount: 0 },
    });
  }
}

/**
 * Reset the consecutive-failure counter when an order is accepted.
 * Called when vendor successfully accepts a pending order.
 */
export async function resetAbuseRecord(deviceId: string): Promise<void> {
  await prisma.abuseRecord.upsert({
    where: { deviceId },
    update: { expiredCount: 0 },
    create: { deviceId, expiredCount: 0 },
  });
}

/**
 * Ban a device for the configured duration.
 */
export async function banDevice(deviceId: string, reason: string): Promise<void> {
  const bannedAt = new Date();
  const expiresAt = new Date(bannedAt.getTime() + DEVICE_BAN_DURATION_MS);

  await prisma.deviceBan.create({
    data: { deviceId, reason, bannedAt, expiresAt },
  });
}

/**
 * Expire all PENDING_ACCEPTANCE orders that have passed their TTL.
 * Called by a background route or cron-compatible endpoint.
 * Returns the count of expired orders and affected device IDs.
 */
export async function expireStaleOrders(): Promise<{
  expiredCount: number;
  affectedDevices: string[];
}> {
  const staleOrders = await prisma.order.findMany({
    where: {
      status: "PENDING_ACCEPTANCE",
      expiresAt: { lt: new Date() },
    },
    select: { id: true, deviceId: true },
  });

  if (staleOrders.length === 0) {
    return { expiredCount: 0, affectedDevices: [] };
  }

  const ids = staleOrders.map((o) => o.id);
  const deviceIds = [...new Set(staleOrders.map((o) => o.deviceId))];

  await prisma.order.updateMany({
    where: { id: { in: ids } },
    data: { status: "EXPIRED" },
  });

  // Record expired orders for each affected device
  for (const deviceId of deviceIds) {
    const count = staleOrders.filter((o) => o.deviceId === deviceId).length;
    for (let i = 0; i < count; i++) {
      await recordExpiredOrder(deviceId);
    }
  }

  return { expiredCount: staleOrders.length, affectedDevices: deviceIds };
}
