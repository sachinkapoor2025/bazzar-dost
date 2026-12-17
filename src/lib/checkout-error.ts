const SENSITIVE = /postgres(?:ql)?:\/\/\S+|mongodb(?:\+srv)?:\/\/\S+|rzp_(?:test|live)_[A-Za-z0-9]+|Bearer\s+\S+/gi;

export type CheckoutErrorInfo = {
  name: string;
  code: string;
  message: string;
};

export function describeCheckoutError(error: unknown): CheckoutErrorInfo {
  const name = error instanceof Error ? error.name : "Error";
  const rawCode = typeof error === "object" && error && "code" in error ? (error as { code?: unknown }).code : "";
  const code = typeof rawCode === "string" && /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(rawCode) ? rawCode : "";
  const message = (error instanceof Error ? error.message : "").replace(SENSITIVE, "[redacted]").slice(0, 500);
  return { name, code, message };
}

export function checkoutFailureCode(error: unknown): string {
  const info = describeCheckoutError(error);
  if (info.code) return info.code;
  if (info.name === "PrismaClientInitializationError" || /can't reach database server/i.test(info.message)) return "DB_UNREACHABLE";
  if (info.name.startsWith("PrismaClient")) return "DB_QUERY";
  return "";
}

export function checkoutErrorLog(scope: string, error: unknown): string {
  const info = describeCheckoutError(error);
  const stack = error instanceof Error && error.stack ? error.stack.replace(SENSITIVE, "[redacted]").slice(0, 2000) : "";
  return JSON.stringify({ scope, ...info, stack });
}
