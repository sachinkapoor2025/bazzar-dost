import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { checkoutErrorLog, checkoutFailureCode } from "@/lib/checkout-error";
import { OrderError } from "@/lib/place-order";

function asOrderError(error: unknown): { message: string; status: number } | null {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current; depth += 1) {
    if (current instanceof OrderError) return current;
    if (current instanceof Error && current.name === "OrderError") {
      const status = (current as { status?: unknown }).status;
      if (typeof status === "number" && status >= 400 && status < 600 && current.message) return { message: current.message, status };
    }
    if (typeof current === "object" && current && "cause" in current) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }
    break;
  }
  return null;
}

export function errorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: error.issues[0]?.message || "Check the form and try again." }, { status: 400 });
  }
  const orderError = asOrderError(error);
  if (orderError) {
    return NextResponse.json({ error: orderError.message }, { status: orderError.status });
  }
  const status = typeof error === "object" && error && "status" in error ? Number((error as { status?: number }).status) : 500;
  if (!status || status >= 500) {
    console.error(checkoutErrorLog("api", error));
    const code = checkoutFailureCode(error);
    const suffix = code ? ` (${code})` : "";
    return NextResponse.json({ error: `Something went wrong. Please try again.${suffix}` }, { status: 500 });
  }
  const message = error instanceof Error ? error.message : "Request could not be completed.";
  return NextResponse.json({ error: message }, { status });
}
