import { NextResponse } from "next/server";
import { COURIER_OPTIONS } from "@/lib/commerce";
import { packingRupees } from "@/lib/checkout-pricing";
import { loadShippingPricing } from "@/lib/shipping-settings";

export async function GET() {
  const pricing = await loadShippingPricing();
  return NextResponse.json({ ...pricing, packing: packingRupees(), couriers: COURIER_OPTIONS });
}
