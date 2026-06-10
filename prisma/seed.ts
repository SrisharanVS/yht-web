// Prisma seed — creates default restaurant, admin/vendor accounts, and sample menu
// Run: npx prisma db seed

import { UserRole } from "../generated/prisma/enums";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

async function main() {
  console.log("🌱 Seeding database...");

  // ── Restaurant ─────────────────────────────────────────────────────────────
  // Create the single restaurant row. All users belong to this restaurant.
  // Status defaults to ACTIVE for the seed (production backfill sets existing to ACTIVE).
  const restaurant = await prisma.restaurant.upsert({
    where: { id: "yht-main-restaurant" },
    update: {},
    create: {
      id: "yht-main-restaurant",
      name: "YHT Thatuvadai Set",
      status: "ACTIVE",
    },
  });

  console.log(`✅ Restaurant created: ${restaurant.name} (status: ${restaurant.status})`);

  // ── Staff accounts ─────────────────────────────────────────────────────────
  const adminHash = await bcrypt.hash("admin123", 12);
  const vendorHash = await bcrypt.hash("vendor123", 12);

  await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      restaurantId: restaurant.id,
    },
  });

  await prisma.user.upsert({
    where: { username: "vendor" },
    update: {},
    create: {
      username: "vendor",
      passwordHash: vendorHash,
      role: UserRole.VENDOR,
      restaurantId: restaurant.id,
    },
  });

  console.log("✅ Staff accounts created: admin/admin123, vendor/vendor123");

  // ── Categories ─────────────────────────────────────────────────────────────
  const categories = [
    { name: "Thatuvadai", sortOrder: 0 },
    { name: "Rice", sortOrder: 1 },
    { name: "Sides", sortOrder: 2 },
    { name: "Beverages", sortOrder: 3 },
  ];

  const createdCategories: Record<string, string> = {};

  for (const cat of categories) {
    const created = await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
    createdCategories[cat.name] = created.id;
  }

  console.log("✅ Categories created");

  // ── Dishes ─────────────────────────────────────────────────────────────────
  const dishes = [
    { name: "Egg Thatuvadai", categoryId: createdCategories["Thatuvadai"], price: 40, sortOrder: 0 },
    { name: "Chicken Thatuvadai", categoryId: createdCategories["Thatuvadai"], price: 60, sortOrder: 1 },
    { name: "Paneer Thatuvadai", categoryId: createdCategories["Thatuvadai"], price: 55, sortOrder: 2 },
    { name: "Special Thatuvadai", categoryId: createdCategories["Thatuvadai"], price: 80, sortOrder: 3 },
    { name: "Egg Rice", categoryId: createdCategories["Rice"], price: 50, sortOrder: 0 },
    { name: "Chicken Rice", categoryId: createdCategories["Rice"], price: 70, sortOrder: 1 },
    { name: "Veg Rice", categoryId: createdCategories["Rice"], price: 40, sortOrder: 2 },
    { name: "Raita", categoryId: createdCategories["Sides"], price: 20, sortOrder: 0 },
    { name: "Chutney", categoryId: createdCategories["Sides"], price: 10, sortOrder: 1 },
    { name: "Tea", categoryId: createdCategories["Beverages"], price: 15, sortOrder: 0 },
    { name: "Lemon Juice", categoryId: createdCategories["Beverages"], price: 25, sortOrder: 1 },
    { name: "Water", categoryId: createdCategories["Beverages"], price: 10, sortOrder: 2 },
  ];

  for (const dish of dishes) {
    // Use upsert to avoid duplicate errors on re-seed
    await prisma.dish.upsert({
      where: { id: `seed-${dish.name.toLowerCase().replace(/\s+/g, "-")}` },
      update: {},
      create: {
        id: `seed-${dish.name.toLowerCase().replace(/\s+/g, "-")}`,
        ...dish,
      },
    });
  }

  console.log("✅ Sample menu created");
  console.log("🎉 Seed complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
