// apps/web/src/app/admin/login/page.tsx
// Admin login page — accepts the ADMIN_SECRET_KEY and sets a cookie.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });

    if (res.ok) {
      router.push("/admin/restaurants");
    } else {
      setError("Invalid admin key.");
    }
    setLoading(false);
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.logoIcon}>🍛</div>
          <h1 style={styles.title}>YHT Admin</h1>
          <p style={styles.subtitle}>Restaurant Management</p>
        </div>

        <form onSubmit={handleLogin} style={styles.form}>
          <label style={styles.label}>Admin Key</label>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="Enter admin secret key"
            style={styles.input}
            autoComplete="current-password"
            required
          />

          {error && <p style={styles.error}>{error}</p>}

          <button
            type="submit"
            disabled={!key || loading}
            style={{ ...styles.button, opacity: (!key || loading) ? 0.5 : 1 }}
          >
            {loading ? "Verifying..." : "Sign In →"}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: "100vh",
    backgroundColor: "#0a0a0a",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    fontFamily: "Inter, system-ui, sans-serif",
  },
  card: {
    width: "100%",
    maxWidth: "400px",
    backgroundColor: "#111111",
    borderRadius: "20px",
    padding: "40px",
    border: "1px solid #2a2a2a",
  },
  header: {
    textAlign: "center",
    marginBottom: "32px",
  },
  logoIcon: {
    fontSize: "48px",
    marginBottom: "12px",
  },
  title: {
    fontSize: "28px",
    fontWeight: 900,
    color: "#f59e0b",
    letterSpacing: "2px",
    margin: "0 0 4px",
  },
  subtitle: {
    fontSize: "13px",
    color: "#6b7280",
    margin: 0,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  label: {
    fontSize: "13px",
    fontWeight: 500,
    color: "#9ca3af",
  },
  input: {
    backgroundColor: "#1a1a1a",
    border: "1px solid #2a2a2a",
    borderRadius: "12px",
    padding: "14px 16px",
    fontSize: "15px",
    color: "#f5f5f5",
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  },
  error: {
    color: "#ef4444",
    fontSize: "13px",
    margin: 0,
  },
  button: {
    backgroundColor: "#f59e0b",
    color: "#fff",
    border: "none",
    borderRadius: "12px",
    padding: "16px",
    fontSize: "16px",
    fontWeight: 700,
    cursor: "pointer",
    marginTop: "8px",
  },
};
