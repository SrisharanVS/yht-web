// apps/web/src/app/admin/restaurants/page.tsx
// Restaurant management dashboard — list all restaurants and manage subscription status.
// Server-renders the initial list; status changes are handled client-side via fetch.

import { prisma } from "@/lib/prisma";
import RestaurantsClient from "./RestaurantsClient";

export const metadata = {
  title: "Restaurants — YHT Admin",
  description: "Manage restaurant subscription status",
};

// Opt out of caching so every page load reflects the current DB state
export const dynamic = "force-dynamic";

export default async function RestaurantsPage() {
  const restaurants = await prisma.restaurant.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { users: true } } },
  });

  const serialized = restaurants.map((r) => ({
    id: r.id,
    name: r.name,
    status: r.status as string,
    userCount: r._count.users,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));

  return <RestaurantsClient initialRestaurants={serialized} />;
}
