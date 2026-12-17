import "server-only";
import { databaseConfigured, prisma } from "@/lib/db";

let ready = false;

export async function ensureOrderColumns(): Promise<void> {
  if (!databaseConfigured() || ready) return;
  const statements = [
    `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "packing" INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "courier" TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "razorpayOrderId" TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "razorpayPaymentId" TEXT NOT NULL DEFAULT ''`,
  ];
  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }
  ready = true;
}
