"use client";

// Customer Shop Page — /shop/[shop]
// QR → land here → browse menu → add to cart → place order → see 3-digit number

import { useEffect, useState, use, useRef } from "react";
import Image from "next/image";
import { useCartStore } from "@/store/cartStore";
import { useDeviceId } from "@/hooks/useDeviceId";
import { useAblyChannel } from "@/hooks/useAbly";
import type { Dish, Category, Order, OrderType } from "@/types";
import { APP_NAME } from "@/lib/constants";
import { useOrderHistoryStore } from "@/store/orderHistoryStore";


// ── Order Type Toggle ─────────────────────────────────────────────────────────

function OrderTypeToggle({ value, onChange }: { value: OrderType; onChange: (t: OrderType) => void }) {
  return (
    <div className="flex p-1 rounded-2xl" style={{ background: "var(--bg-card)" }}>
      {(["DINING", "TAKEAWAY"] as OrderType[]).map((type) => (
        <button
          key={type}
          id={`order-type-${type.toLowerCase()}`}
          onClick={() => onChange(type)}
          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all"
          style={{
            background: value === type ? "linear-gradient(135deg, #f59e0b, #ea580c)" : "transparent",
            color: value === type ? "white" : "var(--text-secondary)",
          }}>
          <span>{type === "DINING" ? "🍽️" : "📦"}</span>
          <span>{type === "DINING" ? "Dine In" : "Takeaway"}</span>
        </button>
      ))}
    </div>
  );
}

// ── Dish Card ─────────────────────────────────────────────────────────────────

function DishCard({
  dish,
  quantity,
  onAdd,
  onRemove,
  orderType,
}: {
  dish: Dish;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  orderType: OrderType;
}) {
  const unavailable =
    (orderType === "DINING" && !dish.diningAvailable) ||
    (orderType === "TAKEAWAY" && !dish.takeawayAvailable);

  return (
    <div
      className="card relative overflow-hidden transition-all"
      style={{ opacity: unavailable ? 0.4 : 1 }}>

      {/* Image or placeholder */}
      <div className="relative h-36 overflow-hidden rounded-t-[14px]"
        style={{ background: "var(--bg-elevated)" }}>
        {dish.imageUrl ? (
          <Image
            src={dish.imageUrl}
            alt={dish.name}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 50vw, 33vw"
          />
        ) : (
          <div className="h-full flex items-center justify-center text-5xl">🍛</div>
        )}

        {unavailable && (
          <div className="absolute inset-0 flex items-center justify-center"
            style={{ background: "rgba(0,0,0,0.6)" }}>
            <span className="text-sm font-bold text-white bg-red-500 px-3 py-1 rounded-full">
              Not available
            </span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3">
        <h3 className="font-bold text-sm leading-tight mb-1" style={{ color: "var(--text-primary)" }}>
          {dish.name}
        </h3>
        <div className="flex items-center gap-2 mb-3">
          <span className="font-black text-base" style={{ color: "var(--brand-amber)" }}>
            ₹{dish.price}
          </span>
          <div className="flex gap-1">
            {dish.diningAvailable && <span className="text-xs" title="Dining available">🍽️</span>}
            {dish.takeawayAvailable && <span className="text-xs" title="Takeaway available">📦</span>}
          </div>
        </div>

        {/* Add/Remove controls */}
        {!unavailable && (
          quantity === 0 ? (
            <button
              id={`add-${dish.id}`}
              onClick={onAdd}
              className="w-full py-2.5 rounded-xl font-bold text-sm transition-all touch-target"
              style={{ background: "linear-gradient(135deg, #f59e0b, #ea580c)", color: "white" }}>
              Add +
            </button>
          ) : (
            <div className="flex items-center justify-between">
              <button
                id={`remove-${dish.id}`}
                onClick={onRemove}
                className="w-10 h-10 rounded-xl font-bold text-xl flex items-center justify-center"
                style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--bg-border)" }}>
                −
              </button>
              <span className="text-xl font-black" style={{ color: "var(--brand-amber)" }}>
                {quantity}
              </span>
              <button
                id={`add-more-${dish.id}`}
                onClick={onAdd}
                className="w-10 h-10 rounded-xl font-bold text-xl flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, #f59e0b, #ea580c)", color: "white" }}>
                +
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}

// ── Cart Drawer ───────────────────────────────────────────────────────────────

function CartDrawer({
  open,
  onClose,
  onOrderPlaced,
  deviceId,
}: {
  open: boolean;
  onClose: () => void;
  onOrderPlaced: (order: Order) => void;
  deviceId: string;
}) {
  const { items, orderType, notes, setNotes, updateQuantity, removeItem, clearCart, totalItems, totalPrice } = useCartStore();
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function placeOrder() {
    if (items.length === 0 || !deviceId) return;
    setPlacing(true);
    setError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId,
          type: orderType,
          notes,
          items: items.map((i) => ({ dishId: i.dishId, quantity: i.quantity })),
        }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error || "Failed to place order");
        return;
      }

      clearCart();
      onClose();
      onOrderPlaced(data.data as Order);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPlacing(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" onClick={(e) => e.target === e.currentTarget && onClose()}>
      {/* Backdrop */}
      <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.6)" }} onClick={onClose} />

      {/* Drawer */}
      <div className="absolute bottom-0 left-0 right-0 rounded-t-3xl animate-slide-up"
        style={{ background: "var(--bg-elevated)", maxHeight: "85vh", overflow: "hidden" }}>

        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: "var(--bg-border)" }} />
        </div>

        <div className="overflow-y-auto" style={{ maxHeight: "calc(85vh - 80px)" }}>
          <div className="px-4 pb-4">
            <h2 className="text-xl font-black mb-4" style={{ color: "var(--text-primary)" }}>
              Your Order ({totalItems()} items)
            </h2>

            {/* Items */}
            <div className="space-y-3 mb-4">
              {items.map((item) => (
                <div key={item.dishId} className="flex items-center gap-3 p-3 rounded-xl"
                  style={{ background: "var(--bg-card)" }}>
                  <div className="flex-1">
                    <span className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                      {item.name}
                    </span>
                    <div className="text-xs mt-0.5" style={{ color: "var(--brand-amber)" }}>
                      ₹{(item.price * item.quantity).toFixed(0)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => updateQuantity(item.dishId, item.quantity - 1)}
                      className="w-8 h-8 rounded-lg font-bold flex items-center justify-center"
                      style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", border: "1px solid var(--bg-border)" }}>
                      −
                    </button>
                    <span className="font-black w-4 text-center" style={{ color: "var(--text-primary)" }}>
                      {item.quantity}
                    </span>
                    <button onClick={() => updateQuantity(item.dishId, item.quantity + 1)}
                      className="w-8 h-8 rounded-lg font-bold flex items-center justify-center"
                      style={{ background: "var(--brand-amber)", color: "white" }}>
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Notes */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Special instructions (optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any special requests..."
                rows={2}
                className="w-full px-3 py-2 rounded-xl text-sm resize-none"
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--bg-border)",
                  color: "var(--text-primary)",
                  outline: "none",
                }}
              />
            </div>

            {error && (
              <div className="badge-expired px-3 py-2 rounded-xl text-sm mb-3">{error}</div>
            )}

            {/* Total + Place order */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>Total</span>
              <span className="text-xl font-black" style={{ color: "var(--brand-amber)" }}>
                ₹{totalPrice().toFixed(0)}
              </span>
            </div>

            <button
              id="place-order"
              onClick={placeOrder}
              disabled={placing || items.length === 0}
              className="w-full py-4 rounded-2xl font-black text-lg text-white touch-target"
              style={{
                background: placing || items.length === 0
                  ? "var(--bg-border)"
                  : "linear-gradient(135deg, #f59e0b, #ea580c)",
              }}>
              {placing ? "Placing order..." : "Place Order →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Order Status Display ──────────────────────────────────────────────────────

function OrderStatusDisplay({
  order,
  deviceId,
  onDismiss,
}: {
  order: Order;
  deviceId: string;
  onDismiss: () => void;
}) {
  const [status, setStatus] = useState(order.status);
  const [items, setItems] = useState(order.items);
  const fetchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Clear timeout on unmount
  useEffect(() => {
    return () => {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, []);

  // Subscribe to this order's real-time updates
  useAblyChannel(deviceId, `order:${order.id}`,
    ["order:accepted", "order:item_completed", "order:completed", "order:expired"],
    (data: unknown) => {
      const d = data as { status?: string; newStatus?: string; itemId?: string; completed?: boolean };
      const newStatus = d.newStatus || d.status;
      
      // Update status immediately from Ably event
      if (newStatus) {
        setStatus(newStatus as typeof status);
      }

      // Update specific item immediately from Ably event
      if (d.itemId) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === d.itemId ? { ...item, completed: !!d.completed } : item
          )
        );
      } else if (newStatus === "COMPLETED") {
        // Mark all items completed
        setItems((prev) => prev.map((item) => ({ ...item, completed: true })));
      }

      // Clear any pending timeout to debounce overlapping fetches
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }

      // Fetch from database with a 500ms delay to allow server sync to complete first (preventing race condition)
      fetchTimeoutRef.current = setTimeout(() => {
        fetch(`/api/orders/${order.id}`)
          .then((r) => r.json())
          .then((res) => {
            if (res.success) {
              setStatus((currentStatus) => {
                // Prevent downgrade if UI already transitioned to COMPLETED
                if (currentStatus === "COMPLETED" && res.data.status !== "COMPLETED") {
                  return currentStatus;
                }
                return res.data.status;
              });

              setItems((currentItems) => {
                // Prevent overwriting completed items if the UI is already in COMPLETED status
                const allCompletedInUI = currentItems.every((item) => item.completed);
                if (allCompletedInUI) {
                  return currentItems;
                }
                return res.data.items;
              });
            }
          });
      }, 500);
    }
  );

  const statusConfig = {
    PENDING_ACCEPTANCE: { label: "Waiting for vendor...", color: "var(--brand-amber)", emoji: "⏳", desc: "Tell your order number to the vendor" },
    ACTIVE: { label: "Order accepted! Preparing...", color: "#22c55e", emoji: "👨‍🍳", desc: "Your food is being prepared" },
    PARTIALLY_COMPLETED: { label: "Partially ready", color: "#3b82f6", emoji: "🎯", desc: "Some items are ready" },
    COMPLETED: { label: "Order complete! Enjoy!", color: "#22c55e", emoji: "🎉", desc: "All items served" },
    EXPIRED: { label: "Order expired", color: "#ef4444", emoji: "⚠️", desc: "Vendor did not accept in time. Please reorder." },
    REJECTED: { label: "Order rejected", color: "#ef4444", emoji: "✕", desc: "Please speak with the vendor" },
  };

  const cfg = statusConfig[status] || statusConfig.PENDING_ACCEPTANCE;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4"
      style={{ background: "rgba(0,0,0,0.85)" }}>
      <div className="w-full max-w-sm animate-slide-up">
        <div className="card p-6 text-center">
          {/* Order number — huge, memorable */}
          <div className="mb-4">
            <div className="text-sm font-semibold mb-2" style={{ color: "var(--text-secondary)" }}>
              YOUR ORDER NUMBER
            </div>
            <div
              className="order-number-display text-8xl mb-2 animate-pulse-ring inline-block px-6 py-3 rounded-2xl"
              style={{
                color: "var(--brand-amber)",
                background: "rgba(245,158,11,0.1)",
                border: "2px solid rgba(245,158,11,0.3)",
              }}>
              {order.orderNumber}
            </div>
            <p className="text-sm font-bold mt-2" style={{ color: "var(--text-secondary)" }}>
              Tell this number to the vendor
            </p>
          </div>

          {/* Status */}
          <div className="mb-5">
            <span className="text-3xl">{cfg.emoji}</span>
            <div className="text-base font-bold mt-2" style={{ color: cfg.color }}>{cfg.label}</div>
            <div className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>{cfg.desc}</div>
          </div>

          {/* Item progress */}
          <div className="text-left space-y-2 mb-5">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-1">
                <div className={`item-checkbox flex-shrink-0 ${item.completed ? "checked" : ""}`}>
                  {item.completed && (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
                <span className="text-sm font-medium"
                  style={{ color: item.completed ? "var(--text-muted)" : "var(--text-primary)", textDecoration: item.completed ? "line-through" : "none" }}>
                  {/* @ts-ignore */}
                  {item.quantity > 1 && `${item.quantity}× `}{item.dishName || item.dish?.name}
                </span>
              </div>
            ))}
          </div>

          {(status === "COMPLETED" || status === "EXPIRED" || status === "REJECTED") && (
            <button
              id="dismiss-order"
              onClick={onDismiss}
              className="w-full py-3 rounded-xl font-bold text-white"
              style={{ background: "linear-gradient(135deg, #f59e0b, #ea580c)" }}>
              {status === "COMPLETED" ? "🎉 Done! Order Again" : "Order Again"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Order History Drawer ───────────────────────────────────────────────────────

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  onViewOrder: (id: string) => void;
  loadingId: string | null;
}

function HistoryDrawer({ open, onClose, onViewOrder, loadingId }: HistoryDrawerProps) {
  const { orders, clearHistory } = useOrderHistoryStore();
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  if (!open) return null;

  const statusColors: Record<string, string> = {
    PENDING_ACCEPTANCE: "var(--brand-amber)",
    ACTIVE: "#22c55e",
    PARTIALLY_COMPLETED: "#3b82f6",
    COMPLETED: "#22c55e",
    EXPIRED: "#ef4444",
    REJECTED: "#ef4444",
  };

  const statusLabels: Record<string, string> = {
    PENDING_ACCEPTANCE: "Waiting",
    ACTIVE: "Preparing",
    PARTIALLY_COMPLETED: "Part-Ready",
    COMPLETED: "Served",
    EXPIRED: "Expired",
    REJECTED: "Rejected",
  };

  return (
    <div className="fixed inset-0 z-50" onClick={(e) => e.target === e.currentTarget && onClose()}>
      {/* Backdrop */}
      <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.6)" }} onClick={onClose} />

      {/* Drawer */}
      <div className="absolute bottom-0 left-0 right-0 rounded-t-3xl animate-slide-up"
        style={{ background: "var(--bg-elevated)", maxHeight: "85vh", overflow: "hidden" }}>

        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: "var(--bg-border)" }} />
        </div>

        <div className="overflow-y-auto pb-6" style={{ maxHeight: "calc(85vh - 40px)" }}>
          <div className="px-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-black" style={{ color: "var(--text-primary)" }}>
                Order History
              </h2>
              {orders.length > 0 && (
                showConfirmClear ? (
                  <div className="flex items-center gap-2 animate-fade-in">
                    <span className="text-xs font-bold" style={{ color: "var(--brand-amber)" }}>Sure?</span>
                    <button
                      onClick={() => {
                        clearHistory();
                        setShowConfirmClear(false);
                      }}
                      className="text-xs font-bold text-red-500 hover:text-red-600 transition-colors px-2 py-0.5 rounded-lg"
                      style={{ background: "rgba(239, 68, 68, 0.1)" }}
                    >
                      Clear
                    </button>
                    <button
                      onClick={() => setShowConfirmClear(false)}
                      className="text-xs font-bold transition-colors"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowConfirmClear(true)}
                    className="text-xs font-bold text-red-500 hover:text-red-600 transition-colors"
                  >
                    Clear History
                  </button>
                )
              )}
            </div>

            {orders.length === 0 ? (
              <div className="text-center py-12">
                <span className="text-4xl">📜</span>
                <p className="text-sm font-semibold mt-3" style={{ color: "var(--text-secondary)" }}>
                  No orders placed yet.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => {
                  const dateStr = new Date(order.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const isCurLoading = loadingId === order.id;

                  return (
                    <div
                      key={order.id}
                      onClick={() => !isCurLoading && onViewOrder(order.id)}
                      className={`flex items-center justify-between p-3.5 rounded-xl cursor-pointer transition-all ${
                        isCurLoading ? "opacity-60" : "hover:opacity-90"
                      }`}
                      style={{
                        background: "var(--bg-card)",
                        border: "1px solid var(--bg-border)",
                      }}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-sm" style={{ color: "var(--text-primary)" }}>
                            Order #{order.orderNumber}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{
                            background: "rgba(255,255,255,0.05)",
                            color: statusColors[order.status] || "var(--text-secondary)",
                          }}>
                            {statusLabels[order.status] || order.status}
                          </span>
                        </div>
                        <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                          {order.type === "DINING" ? "🍽️ Dine In" : "📦 Takeaway"} • {dateStr}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-black text-sm" style={{ color: "var(--brand-amber)" }}>
                          ₹{order.totalPrice}
                        </span>
                        <span className="text-lg" style={{ color: "var(--text-muted)" }}>
                          {isCurLoading ? "⏳" : "→"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ShopPage({ params }: { params: Promise<{ shop: string }> }) {
  const { shop } = use(params);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [cartOpen, setCartOpen] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [mounted, setMounted] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);

  const { orders: historyOrders, updateOrderStatus } = useOrderHistoryStore();

  async function refreshActiveOrders() {
    const activeStatuses = ["PENDING_ACCEPTANCE", "ACTIVE", "PARTIALLY_COMPLETED"];
    const activeOrders = historyOrders.filter((o) => activeStatuses.includes(o.status));
    
    await Promise.all(
      activeOrders.map(async (o) => {
        try {
          const res = await fetch(`/api/orders/${o.id}`);
          const data = await res.json();
          if (data.success) {
            updateOrderStatus(o.id, data.data.status);
          }
        } catch (err) {
          console.warn("Failed to refresh status for order", o.id, err);
        }
      })
    );
  }

  async function openOrderFromHistory(orderId: string) {
    setLoadingHistoryId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`);
      const data = await res.json();
      if (data.success) {
        setPlacedOrder(data.data);
        setHistoryOpen(false);
      } else {
        alert("Failed to load order details");
      }
    } catch {
      alert("Network error loading order");
    } finally {
      setLoadingHistoryId(null);
    }
  }

  const deviceId = useDeviceId();
  const { addItem, removeItem, items: cartItems, orderType, setOrderType, totalItems } = useCartStore();

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [menuRes, catRes] = await Promise.all([
        fetch("/api/menu"),
        fetch("/api/categories"),
      ]);
      const menuData = await menuRes.json();
      const catData = await catRes.json();
      if (menuData.success) setDishes(menuData.data);
      if (catData.success) setCategories(catData.data);
      setLoading(false);
    }
    load();
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && historyOrders.length > 0) {
      refreshActiveOrders();
    }
  }, [mounted]);

  const filteredDishes = activeCategory === "all"
    ? dishes
    : dishes.filter((d) => d.categoryId === activeCategory);

  const cartCount = mounted ? totalItems() : 0;

  return (
    <div className="min-h-screen pb-24" style={{ background: "var(--bg-base)" }}>
      {/* Header */}
      <header className="sticky top-0 z-30 px-4 pt-4 pb-3"
        style={{ background: "var(--bg-base)", borderBottom: "1px solid var(--bg-border)" }}>

        {/* Shop name + type toggle */}
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                style={{ background: "linear-gradient(135deg, #f59e0b, #ea580c)" }}>
                🍛
              </div>
              <div>
                <h1 className="text-lg font-black leading-tight" style={{ color: "var(--text-primary)" }}>
                  {APP_NAME}
                </h1>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Fresh street food • Order #{shop}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                setHistoryOpen(true);
                refreshActiveOrders();
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-primary)",
                border: "1px solid var(--bg-border)",
              }}
            >
              <span>📜</span>
              <span>History</span>
            </button>
          </div>

          <OrderTypeToggle value={orderType} onChange={setOrderType} />
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4">
        {/* Category pills */}
        <div className="flex gap-2 overflow-x-auto py-3 -mx-4 px-4"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
          <button
            onClick={() => setActiveCategory("all")}
            className={`category-pill flex-shrink-0 ${activeCategory === "all" ? "active" : "inactive"}`}>
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              id={`cat-${cat.id}`}
              onClick={() => setActiveCategory(cat.id)}
              className={`category-pill flex-shrink-0 ${activeCategory === cat.id ? "active" : "inactive"}`}>
              {cat.name}
            </button>
          ))}
        </div>

        {/* Menu grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="skeleton rounded-2xl" style={{ height: "220px" }} />
            ))}
          </div>
        ) : filteredDishes.length === 0 ? (
          <div className="text-center py-16">
            <span className="text-5xl">🍽️</span>
            <p className="text-base font-semibold mt-3" style={{ color: "var(--text-secondary)" }}>
              No items in this category
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredDishes.map((dish) => {
              const cartItem = cartItems.find((i) => i.dishId === dish.id);
              return (
                <DishCard
                  key={dish.id}
                  dish={dish}
                  quantity={mounted ? (cartItem?.quantity ?? 0) : 0}
                  orderType={orderType}
                  onAdd={() => addItem({ dishId: dish.id, name: dish.name, price: dish.price, quantity: 1, imageUrl: dish.imageUrl })}
                  onRemove={() => {
                    if ((cartItem?.quantity ?? 0) > 1) {
                      useCartStore.getState().updateQuantity(dish.id, (cartItem?.quantity ?? 1) - 1);
                    } else {
                      removeItem(dish.id);
                    }
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Floating cart button */}
      {cartCount > 0 && !cartOpen && !placedOrder && (
        <div className="fixed bottom-4 left-4 right-4 z-40 max-w-lg mx-auto animate-slide-up">
          <button
            id="open-cart"
            onClick={() => setCartOpen(true)}
            className="w-full py-4 rounded-2xl font-black text-white flex items-center justify-between px-5 touch-target"
            style={{ background: "linear-gradient(135deg, #f59e0b, #ea580c)" }}>
            <span className="flex items-center gap-2">
              <span className="bg-white text-amber-500 w-6 h-6 rounded-full text-sm font-black flex items-center justify-center">
                {cartCount}
              </span>
              <span>View Cart</span>
            </span>
            <span>₹{(mounted ? useCartStore.getState().totalPrice() : 0).toFixed(0)} →</span>
          </button>
        </div>
      )}

      {/* Cart drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onOrderPlaced={(order) => {
          setPlacedOrder(order);
          setCartOpen(false);
          // Save to history store
          useOrderHistoryStore.getState().addOrder({
            id: order.id,
            orderNumber: order.orderNumber.toString(),
            type: order.type,
            createdAt: new Date().toISOString(),
            status: order.status,
            totalPrice: order.items.reduce((sum: number, item: any) => sum + (item.dish?.price ?? 0) * item.quantity, 0),
          });
        }}
        deviceId={deviceId}
      />

      {/* Order status overlay */}
      {placedOrder && (
        <OrderStatusDisplay
          order={placedOrder}
          deviceId={deviceId}
          onDismiss={() => setPlacedOrder(null)}
        />
      )}

      {/* History drawer */}
      {mounted && (
        <HistoryDrawer
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          onViewOrder={openOrderFromHistory}
          loadingId={loadingHistoryId}
        />
      )}
    </div>
  );
}
