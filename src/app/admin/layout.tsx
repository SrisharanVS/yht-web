// apps/web/src/app/admin/layout.tsx
// Admin section layout — wraps all /admin/* pages.
// Checks for ADMIN_SECRET_KEY cookie; redirects to /admin/login if missing.

import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import type { ReactNode } from "react";

export const metadata = {
  title: "Admin — YHT Thatuvadai Set",
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") || "";

  // If we are already on the login page, do not check/redirect to prevent loops
  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return (
      <div style={{ minHeight: "100vh", backgroundColor: "#0a0a0a", fontFamily: "Inter, system-ui, sans-serif" }}>
        {children}
      </div>
    );
  }

  const cookieStore = await cookies();
  const adminKey = cookieStore.get("admin_key")?.value;
  const expectedKey = process.env.ADMIN_SECRET_KEY;

  // Bypass check if no key is configured (dev mode without key set)
  if (expectedKey && adminKey !== expectedKey) {
    redirect("/admin/login");
  }

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#0a0a0a", fontFamily: "Inter, system-ui, sans-serif" }}>
      {children}
    </div>
  );
}
