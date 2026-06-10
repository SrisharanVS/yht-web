// apps/web/src/lib/ably.ts
// Ably real-time messaging utilities for the web app (server-side REST only).

import Ably from "ably";
import type { AblyEventType } from "@yht/shared";
import { ABLY_ORDERS_CHANNEL, ABLY_MENU_CHANNEL, ABLY_ADMIN_CHANNEL } from "@yht/shared";

// Re-export for any code still using the old name
export { ABLY_ORDERS_CHANNEL as ABLY_KITCHEN_CHANNEL };

type CapabilityMap = Record<string, Array<"subscribe" | "publish" | "presence" | "history">>;

// ── Server-side Ably REST client ───────────────────────────────────────────────

let ablyServer: Ably.Rest | null = null;

function getAblyServer(): Ably.Rest {
  if (!ablyServer) {
    const key = process.env.ABLY_API_KEY;
    if (!key) throw new Error("ABLY_API_KEY environment variable is not set");
    ablyServer = new Ably.Rest({ key });
  }
  return ablyServer;
}

/**
 * Publish an event to an Ably channel from the server.
 */
export async function publishToChannel<T>(
  channel: string,
  event: AblyEventType,
  data: T
): Promise<void> {
  const ably = getAblyServer();
  const ch = ably.channels.get(channel);
  await ch.publish(event, data as Ably.Message["data"]);
}

/**
 * Generate a short-lived Ably token request for customer client-side auth.
 * Customers get subscribe-only on the orders + per-order channels.
 */
export async function createAblyToken(
  clientId: string,
  capability?: CapabilityMap
): Promise<Ably.TokenRequest> {
  const ably = getAblyServer();

  const defaultCapability: CapabilityMap = {
    [ABLY_ORDERS_CHANNEL]: ["subscribe"],
    "order:*": ["subscribe"],
    [ABLY_MENU_CHANNEL]: ["subscribe"],
    [ABLY_ADMIN_CHANNEL]: ["subscribe"],
  };

  const cap = capability ?? defaultCapability;

  return ably.auth.createTokenRequest({
    clientId,
    capability: JSON.stringify(cap),
    ttl: 60 * 60 * 1000, // 1 hour token
  });
}

/**
 * Create an Ably token with vendor/admin publish permissions.
 * Used by the mobile app to authenticate — it needs to publish order status events.
 */
export async function createVendorAblyToken(clientId: string): Promise<Ably.TokenRequest> {
  return createAblyToken(clientId, {
    [ABLY_ORDERS_CHANNEL]: ["subscribe", "publish"],
    "order:*": ["subscribe", "publish"],
    [ABLY_MENU_CHANNEL]: ["subscribe", "publish"],
    [ABLY_ADMIN_CHANNEL]: ["subscribe"],
  });
}
