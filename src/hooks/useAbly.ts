"use client";
// useAbly — Ably real-time subscription hook for the web (customer) app
// Handles connection lifecycle, token auth, and channel subscriptions

import { useEffect, useRef, useCallback } from "react";
import Ably from "ably";
import type { AblyEventType } from "@yht/shared";

type MessageHandler<T = unknown> = (data: T) => void;

interface Subscription {
  channel: string;
  event: AblyEventType | AblyEventType[];
  handler: MessageHandler;
}

let sharedClient: Ably.Realtime | null = null;
let clientPromise: Promise<Ably.Realtime> | null = null;

/**
 * Get or create the shared Ably Realtime client.
 * Uses token authentication — never exposes the API key client-side.
 */
async function getAblyClient(clientId: string): Promise<Ably.Realtime> {
  if (sharedClient?.connection.state === "connected") return sharedClient;
  if (clientPromise) return clientPromise;

  clientPromise = new Promise((resolve, reject) => {
    const client = new Ably.Realtime({
      authUrl: `/api/ably-token?clientId=${encodeURIComponent(clientId)}`,
      authMethod: "GET",
      clientId,
    });

    client.connection.once("connected", () => {
      sharedClient = client;
      resolve(client);
    });

    client.connection.once("failed", () => {
      clientPromise = null;
      reject(new Error("Ably connection failed"));
    });
  });

  return clientPromise;
}

/**
 * Hook to subscribe to one or more Ably channel events.
 *
 * @param clientId   Unique identifier for this client session
 * @param subscriptions  List of channel/event/handler tuples
 */
export function useAbly(clientId: string, subscriptions: Subscription[]) {
  const clientRef = useRef<Ably.Realtime | null>(null);
  const channelsRef = useRef<Map<string, Ably.RealtimeChannel>>(new Map());

  const subscribe = useCallback(async () => {
    try {
      const client = await getAblyClient(clientId);
      clientRef.current = client;

      for (const { channel: channelName, event, handler } of subscriptions) {
        const channel = client.channels.get(channelName);
        channelsRef.current.set(channelName, channel);

        const events = Array.isArray(event) ? event : [event];
        for (const evt of events) {
          channel.subscribe(evt, (msg) => handler(msg.data));
        }
      }
    } catch (err) {
      console.error("[useAbly] Subscription error:", err);
    }
  }, [clientId, subscriptions]);

  useEffect(() => {
    subscribe();

    return () => {
      // Unsubscribe on unmount
      for (const channel of channelsRef.current.values()) {
        channel.unsubscribe();
      }
      channelsRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);
}

/**
 * Simpler hook for subscribing to a single channel with multiple events
 */
export function useAblyChannel<T = unknown>(
  clientId: string,
  channelName: string,
  events: AblyEventType | AblyEventType[],
  handler: MessageHandler<T>
) {
  useAbly(clientId, [
    { channel: channelName, event: events, handler: handler as MessageHandler },
  ]);
}
