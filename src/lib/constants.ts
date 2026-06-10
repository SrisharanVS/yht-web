// apps/web/src/lib/constants.ts
// Re-exports from @yht/shared for backward compat within the web app.
// Prefer importing directly from @yht/shared in new code.

export {
  APP_NAME,
  SHOP_SLUG,
  ORDER_ACCEPTANCE_TTL_MS,
  DEVICE_BAN_DURATION_MS,
  MAX_ACTIVE_ORDERS_PER_DEVICE,
  ABUSE_THRESHOLD,
  ORDER_NUMBER_MIN,
  ORDER_NUMBER_MAX,
  ORDER_NUMBER_WINDOW_MS,
  ORDER_NUMBER_MAX_RETRIES,
  ABLY_ORDERS_CHANNEL,
  ABLY_MENU_CHANNEL,
  ABLY_ADMIN_CHANNEL,
  ABLY_ORDER_CHANNEL_PREFIX,
  COMPLETED_ORDER_FADE_MS,
  EXPIRY_CHECK_INTERVAL_MS,
} from "@yht/shared";

// Legacy alias — keep for any code still using ABLY_KITCHEN_CHANNEL
export { ABLY_ORDERS_CHANNEL as ABLY_KITCHEN_CHANNEL } from "@yht/shared";
