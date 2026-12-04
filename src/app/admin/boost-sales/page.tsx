import Link from "next/link";
import { AdminDataTable, AdminTabs } from "@/components/admin-tabs";
import { CouponManager } from "@/components/promo-forms";
import { databaseConfigured, readDatabase } from "@/lib/db";
import { suppressedEmails } from "@/lib/email-marketing";
import { formatDate, formatINR } from "@/lib/format";
import { listInquiries, listInquiriesByType } from "@/lib/inquiry-store";
import { listRecords } from "@/lib/admin-records";
import { listLocalCoupons } from "@/lib/local-coupons";
import { listLocalOrders } from "@/lib/local-orders";

const tabs = [
  { id: "welcome-leads", label: "Welcome Leads" },
  { id: "carts", label: "Abandoned Carts" },
  { id: "coupons", label: "Coupons" },
  { id: "leads", label: "Leads" },
  { id: "unsubscribe", label: "Unsubscribe Email" },
];

const blank = "—";

export default async function BoostSalesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab;
  const current = tabs.some((item) => item.id === tab) ? tab! : "welcome-leads";
  return (
    <div className="min-h-[50vh]">
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-forest-900">Boost Sales</h1>
          <p className="mt-1 text-sm text-slate-600">Welcome leads, abandoned carts, coupons, leads, and reminder unsubscribes — same tools, one place.</p>
        </div>
        <AdminTabs tabs={tabs.map((item) => ({ ...item, href: `/admin/boost-sales?tab=${item.id}` }))} current={current} />
      </div>
      {current === "welcome-leads" ? <WelcomeLeads /> : null}
      {current === "carts" ? <Carts /> : null}
      {current === "coupons" ? <Coupons /> : null}
      {current === "leads" ? <Leads /> : null}
      {current === "unsubscribe" ? <Unsubscribe /> : null}
    </div>
  );
}

async function WelcomeLeads() {
  const rows = await listInquiriesByType("newsletter");
  return (
    <AdminDataTable
      caption="Welcome leads"
      headers={["Mobile", "Email", "Coupon", "Source", "Created", "Expires", "Status", "Order"]}
      rows={rows.map((row) => [row.phone || blank, row.email, blank, "Newsletter", formatDate(row.createdAt), blank, row.status, blank])}
    />
  );
}

async function Carts() {
  const rows = await listRecords("cart", 200);
  return (
    <AdminDataTable
      caption="Abandoned carts"
      headers={["Customer", "Items", "Cart value", "Created", "Recovery", "Converted", "Actions"]}
      rows={rows.map((row) => {
        const payload = row.payload as { email?: string; name?: string; phone?: string; total?: number; items?: Array<{ name?: string; qty?: number }> };
        const items = payload.items || [];
        const converted = row.status === "converted" || row.status === "ordered";
        return [
          payload.name || payload.email || payload.phone || blank,
          items.length === 0 ? blank : items.map((item) => `${item.name || "Item"} × ${item.qty || 1}`).join(", "),
          typeof payload.total === "number" ? formatINR(payload.total) : blank,
          formatDate(row.createdAt),
          row.status,
          converted ? "Yes" : "No",
          row.id,
        ];
      })}
    />
  );
}

async function Coupons() {
  const stored = databaseConfigured()
    ? await readDatabase([[], []] as const, (client) => Promise.all([
        client.coupon.findMany({ orderBy: { code: "asc" } }),
        client.order.groupBy({
          by: ["couponCode"],
          where: { couponCode: { not: "" }, status: { not: "cancelled" } },
          _count: { _all: true },
        }),
      ]))
    : null;
  const [coupons, usage] = stored && stored[0].length > 0
    ? stored
    : [listLocalCoupons().map((coupon) => ({ ...coupon, expiresAt: coupon.expiresAt ? new Date(coupon.expiresAt) : null })), [] as Array<{ couponCode: string; _count: { _all: number } }>];
  const used = stored && stored[0].length > 0
    ? new Map(usage.map((row) => [row.couponCode.toUpperCase(), row._count._all]))
    : listLocalOrders().filter((order) => order.couponCode && order.status !== "cancelled").reduce((map, order) => {
        const code = order.couponCode.toUpperCase();
        map.set(code, (map.get(code) || 0) + 1);
        return map;
      }, new Map<string, number>());
  return (
    <div className="grid gap-6">
      <AdminDataTable
        caption="Coupons"
        headers={["Code", "Type", "Discount", "Minimum", "Uses", "Expires", "Status"]}
        rows={coupons.map((coupon) => [
          coupon.code,
          coupon.type,
          coupon.type === "PERCENT" ? `${coupon.value}%` : formatINR(coupon.value),
          formatINR(coupon.minSubtotal),
          String(used.get(coupon.code.toUpperCase()) || 0),
          coupon.expiresAt ? coupon.expiresAt.toISOString().slice(0, 10) : blank,
          coupon.active ? "Active" : "Off",
        ])}
      />
      <CouponManager />
      <p className="text-sm text-slate-600">The same coupons are listed on <Link className="font-semibold underline" href="/admin/coupons">the coupons page</Link>.</p>
    </div>
  );
}

async function Leads() {
  const { messages } = await listInquiries();
  return (
    <AdminDataTable
      caption="Leads"
      headers={["Name", "Contact", "Status", "Source", "Created", "Actions"]}
      rows={messages.map((row) => [
        row.name || blank,
        [row.email, row.phone].filter(Boolean).join(" · ") || blank,
        row.status,
        row.type,
        formatDate(row.createdAt),
        <Link key={row.id} className="font-semibold underline" href="/admin/inquiries">Open</Link>,
      ])}
    />
  );
}

async function Unsubscribe() {
  const emails = await suppressedEmails();
  return (
    <AdminDataTable
      caption="Unsubscribed email addresses"
      headers={["Email", "Status"]}
      rows={emails.map((email) => [email, "Unsubscribed"])}
    />
  );
}
