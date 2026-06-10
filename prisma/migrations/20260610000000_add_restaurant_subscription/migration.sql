-- Migration: add_restaurant_subscription
-- Adds Restaurant table with subscription status, links users to restaurants.
-- Backfills existing users to the default YHT restaurant.

-- ── 1. Create RestaurantStatus enum ───────────────────────────────────────────
CREATE TYPE "RestaurantStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'TRIAL');

-- ── 2. Create Restaurant table ─────────────────────────────────────────────────
CREATE TABLE "Restaurant" (
    "id"        TEXT NOT NULL,
    "name"      TEXT NOT NULL,
    "status"    "RestaurantStatus" NOT NULL DEFAULT 'TRIAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Restaurant_status_idx" ON "Restaurant"("status");

-- ── 3. Insert the default restaurant (backfill target for existing users) ──────
INSERT INTO "Restaurant" ("id", "name", "status", "createdAt", "updatedAt")
VALUES (
    'yht-main-restaurant',
    'YHT Thatuvadai Set',
    'ACTIVE',
    NOW(),
    NOW()
);

-- ── 4. Add restaurantId as nullable first (allows backfill) ───────────────────
ALTER TABLE "User" ADD COLUMN "restaurantId" TEXT;

-- ── 5. Backfill all existing users to the default restaurant ──────────────────
UPDATE "User" SET "restaurantId" = 'yht-main-restaurant';

-- ── 6. Make restaurantId non-nullable and add FK constraint ───────────────────
ALTER TABLE "User" ALTER COLUMN "restaurantId" SET NOT NULL;

ALTER TABLE "User"
    ADD CONSTRAINT "User_restaurantId_fkey"
    FOREIGN KEY ("restaurantId")
    REFERENCES "Restaurant"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "User_restaurantId_idx" ON "User"("restaurantId");
