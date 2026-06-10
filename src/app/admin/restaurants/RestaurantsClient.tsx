// apps/web/src/app/admin/restaurants/RestaurantsClient.tsx
// Client component — handles interactive status changes via PATCH /api/admin/restaurants/[id]
// Uses the admin_key cookie (set at login) as the Bearer token for admin API calls.

"use client";

import { useState } from "react";

interface RestaurantRow {
  id: string;
  name: string;
  status: string;
  userCount: number;
  createdAt: string;
  updatedAt: string;
}

const STATUS_OPTIONS = ["ACTIVE", "SUSPENDED", "TRIAL"] as const;
type Status = (typeof STATUS_OPTIONS)[number];

const STATUS_STYLE: Record<Status, { bg: string; text: string; border: string }> = {
  ACTIVE: { bg: "rgba(34,197,94,0.12)", text: "#22c55e", border: "rgba(34,197,94,0.3)" },
  SUSPENDED: { bg: "rgba(239,68,68,0.12)", text: "#ef4444", border: "rgba(239,68,68,0.3)" },
  TRIAL: { bg: "rgba(245,158,11,0.12)", text: "#f59e0b", border: "rgba(245,158,11,0.3)" },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLE[status as Status] ?? STATUS_STYLE.TRIAL;
  return (
    <span
      style={{
        display: "inline-block",
        padding: "4px 12px",
        borderRadius: "20px",
        fontSize: "12px",
        fontWeight: 700,
        letterSpacing: "0.5px",
        backgroundColor: s.bg,
        color: s.text,
        border: `1px solid ${s.border}`,
      }}
    >
      {status}
    </span>
  );
}

export default function RestaurantsClient({
  initialRestaurants,
}: {
  initialRestaurants: RestaurantRow[];
}) {
  const [restaurants, setRestaurants] = useState(initialRestaurants);
  const [updating, setUpdating] = useState<string | null>(null); // id of row being updated
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  function showToast(message: string, type: "success" | "error") {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function handleStatusChange(id: string, newStatus: Status) {
    setUpdating(id);
    try {
      // The admin_key cookie is sent automatically by the browser.
      // We also pass it as a Bearer token so the API can verify it.
      const cookieKey = document.cookie
        .split("; ")
        .find((c) => c.startsWith("admin_key="))
        ?.split("=")[1];

      const res = await fetch(`/api/admin/restaurants/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(cookieKey ? { Authorization: `Bearer ${cookieKey}` } : {}),
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();

      if (!res.ok) {
        showToast(data.error ?? "Update failed", "error");
        return;
      }

      setRestaurants((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, status: data.data.status, updatedAt: data.data.updatedAt }
            : r
        )
      );
      showToast(`Status updated to ${newStatus}`, "success");
    } catch {
      showToast("Network error — please try again", "error");
    } finally {
      setUpdating(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    window.location.href = "/admin/login";
  }

  return (
    <div style={styles.page}>
      {/* Toast */}
      {toast && (
        <div
          style={{
            ...styles.toast,
            backgroundColor: toast.type === "success" ? "#166534" : "#7f1d1d",
            borderColor: toast.type === "success" ? "#22c55e" : "#ef4444",
          }}
        >
          {toast.type === "success" ? "✓ " : "✕ "}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.headerLogo}>🍛</span>
          <div>
            <h1 style={styles.headerTitle}>YHT Admin</h1>
            <p style={styles.headerSubtitle}>Restaurant Management</p>
          </div>
        </div>
        <button onClick={handleLogout} style={styles.logoutBtn}>
          Sign out
        </button>
      </header>

      {/* Main content */}
      <main style={styles.main}>
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <h2 style={styles.cardTitle}>Restaurants</h2>
            <span style={styles.cardCount}>{restaurants.length} total</span>
          </div>

          {restaurants.length === 0 ? (
            <div style={styles.empty}>
              <span style={{ fontSize: "48px" }}>🏪</span>
              <p>No restaurants found.</p>
            </div>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    {["Name", "Status", "Users", "Last Updated", "Change Status"].map((h) => (
                      <th key={h} style={styles.th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {restaurants.map((r, i) => (
                    <tr
                      key={r.id}
                      style={{
                        ...styles.tr,
                        backgroundColor: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)",
                      }}
                    >
                      <td style={styles.td}>
                        <div style={styles.restaurantName}>{r.name}</div>
                        <div style={styles.restaurantId}>ID: {r.id.slice(0, 12)}…</div>
                      </td>

                      <td style={styles.td}>
                        <StatusBadge status={r.status} />
                      </td>

                      <td style={{ ...styles.td, textAlign: "center" }}>
                        <span style={styles.userCount}>{r.userCount}</span>
                      </td>

                      <td style={styles.td}>
                        <span style={styles.dateText}>
                          {new Date(r.updatedAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <div style={styles.actionButtons}>
                          {STATUS_OPTIONS.filter((s) => s !== r.status).map((s) => {
                            const style = STATUS_STYLE[s];
                            const isLoading = updating === r.id;
                            return (
                              <button
                                key={s}
                                disabled={isLoading}
                                onClick={() => handleStatusChange(r.id, s)}
                                style={{
                                  ...styles.actionBtn,
                                  color: style.text,
                                  borderColor: style.border,
                                  backgroundColor: isLoading
                                    ? "rgba(255,255,255,0.03)"
                                    : style.bg,
                                  opacity: isLoading ? 0.6 : 1,
                                  cursor: isLoading ? "wait" : "pointer",
                                }}
                              >
                                {isLoading ? "…" : `Set ${s}`}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Security notice */}
        <p style={styles.securityNote}>
          🔒 Status changes take effect immediately. Suspended restaurants will receive HTTP 403
          on their next API request and be shown a &quot;Subscription Inactive&quot; screen.
        </p>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#0a0a0a",
    fontFamily: "Inter, system-ui, -apple-system, sans-serif",
    color: "#f5f5f5",
  },
  toast: {
    position: "fixed",
    top: "20px",
    right: "20px",
    zIndex: 1000,
    padding: "12px 20px",
    borderRadius: "10px",
    border: "1px solid",
    fontSize: "14px",
    fontWeight: 600,
    color: "#fff",
    boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
    transition: "all 0.3s",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "20px 32px",
    borderBottom: "1px solid #1f1f1f",
    backgroundColor: "#111111",
    position: "sticky" as const,
    top: 0,
    zIndex: 100,
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },
  headerLogo: {
    fontSize: "32px",
  },
  headerTitle: {
    margin: 0,
    fontSize: "20px",
    fontWeight: 900,
    color: "#f59e0b",
    letterSpacing: "1px",
  },
  headerSubtitle: {
    margin: "2px 0 0",
    fontSize: "12px",
    color: "#6b7280",
  },
  logoutBtn: {
    backgroundColor: "transparent",
    border: "1px solid #2a2a2a",
    borderRadius: "8px",
    color: "#9ca3af",
    padding: "8px 16px",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
  },
  main: {
    maxWidth: "1100px",
    margin: "0 auto",
    padding: "40px 32px",
  },
  card: {
    backgroundColor: "#111111",
    border: "1px solid #1f1f1f",
    borderRadius: "16px",
    overflow: "hidden",
  },
  cardHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "24px 28px",
    borderBottom: "1px solid #1f1f1f",
  },
  cardTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 700,
    color: "#f5f5f5",
  },
  cardCount: {
    fontSize: "13px",
    color: "#6b7280",
    backgroundColor: "#1a1a1a",
    padding: "4px 12px",
    borderRadius: "20px",
    border: "1px solid #2a2a2a",
  },
  tableWrapper: {
    overflowX: "auto" as const,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
  },
  th: {
    padding: "14px 20px",
    textAlign: "left" as const,
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.8px",
    color: "#6b7280",
    textTransform: "uppercase" as const,
    borderBottom: "1px solid #1f1f1f",
    whiteSpace: "nowrap" as const,
  },
  tr: {
    borderBottom: "1px solid #161616",
    transition: "background-color 0.15s",
  },
  td: {
    padding: "18px 20px",
    verticalAlign: "middle" as const,
  },
  restaurantName: {
    fontSize: "15px",
    fontWeight: 600,
    color: "#f5f5f5",
  },
  restaurantId: {
    fontSize: "11px",
    color: "#4b5563",
    fontFamily: "monospace",
    marginTop: "2px",
  },
  userCount: {
    fontSize: "15px",
    fontWeight: 700,
    color: "#9ca3af",
  },
  dateText: {
    fontSize: "12px",
    color: "#6b7280",
  },
  actionButtons: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap" as const,
  },
  actionBtn: {
    padding: "6px 12px",
    borderRadius: "8px",
    border: "1px solid",
    fontSize: "12px",
    fontWeight: 700,
    transition: "opacity 0.15s",
  },
  empty: {
    textAlign: "center" as const,
    padding: "80px 40px",
    color: "#6b7280",
  },
  securityNote: {
    marginTop: "24px",
    fontSize: "12px",
    color: "#4b5563",
    textAlign: "center" as const,
    lineHeight: 1.6,
  },
};
