import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { packingRupees, saveCourierRate, savePackingRupees, searchCourierRates } from "@/lib/checkout-pricing";
import { COURIER_OPTIONS } from "@/lib/commerce";
import { errorResponse } from "@/lib/http";

const upgrade = z.coerce.number().int().min(0).max(5000);

const rateSchema = z.object({
  slug: z.string().trim().min(1).max(180),
  weightG: z.coerce.number().int().min(0).max(50000),
  upgrades: z.object({
    "xb-surface": upgrade,
    "delhivery-surface": upgrade,
    "xb-air": upgrade,
    "delhivery-air": upgrade,
  }),
});

const packingSchema = z.object({
  packingRupees: z.coerce.number().int().min(0).max(500),
});

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const query = new URL(request.url).searchParams.get("q") || "";
    return NextResponse.json({ packing: packingRupees(), couriers: COURIER_OPTIONS, rows: searchCourierRates(query) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    if (body && typeof body === "object" && "packingRupees" in body) {
      const packing = packingSchema.parse(body).packingRupees;
      return NextResponse.json({ packing: savePackingRupees(packing), message: "Packing charge saved." });
    }
    const rate = rateSchema.parse(body);
    const saved = saveCourierRate(rate.slug, { weightG: rate.weightG, upgrades: rate.upgrades });
    return NextResponse.json({ rate: saved, message: "Courier rates saved." });
  } catch (error) {
    return errorResponse(error);
  }
}
