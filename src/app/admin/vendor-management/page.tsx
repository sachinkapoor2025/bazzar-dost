import { AdminDataTable, AdminTabs } from "@/components/admin-tabs";
import { RecordManager } from "@/components/record-manager";
import { VendorApiPanel } from "@/components/vendor-api-panel";
import { listRecords } from "@/lib/admin-records";
import { formatDate, formatINR } from "@/lib/format";

const tabs = [
  { id: "expense", label: "Vendor expense" },
  { id: "api", label: "Vendor API" },
];

export default async function VendorManagementPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab === "api" ? "api" : "expense";
  const [vendors, expenses] = await Promise.all([listRecords("vendor"), listRecords("vendor-expense")]);
  return (
    <div>
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-forest-900">Vendor Management</h1>
        <AdminTabs tabs={tabs.map((item) => ({ ...item, href: `/admin/vendor-management?tab=${item.id}` }))} current={tab} />
      </div>
      <div className="grid gap-8">
        {tab === "expense" ? (
          <>
            <AdminDataTable
              caption="Vendor payments"
              headers={["Date", "Amount", "Method", "Orders", "By"]}
              rows={expenses.map((row) => [
                field(row.payload.spentOn, formatDate(row.createdAt)),
                formatINR(amount(row.payload.amount)),
                field(row.payload.method),
                field(row.payload.orders),
                field(row.payload.vendorName, row.title || "—"),
              ])}
            />
            <AdminDataTable
              caption="Vendor order costs"
              headers={["Order", "Product", "Status", "Sell (cart)", "Vendor cost", "Profit", "Profit %", "Tracking", "Date"]}
              rows={expenses.map((row) => [
                field(row.payload.orderNumber),
                field(row.payload.product, row.title || "—"),
                row.status,
                field(row.payload.sell),
                formatINR(amount(row.payload.amount)),
                "—",
                "—",
                field(row.payload.tracking),
                field(row.payload.spentOn, formatDate(row.createdAt)),
              ])}
            />
            <section>
              <h2 className="mb-3 font-display text-2xl">Vendors</h2>
              <RecordManager
                kind="vendor"
                noun="vendor"
                statuses={["active", "paused"]}
                rows={vendors.map(toRow)}
                fields={[
                  { name: "phone", label: "Phone" },
                  { name: "city", label: "City" },
                  { name: "notes", label: "Notes", type: "textarea" },
                ]}
              />
            </section>
            <section>
              <h2 className="mb-3 font-display text-2xl">Vendor expenses</h2>
              <RecordManager
                kind="vendor-expense"
                noun="vendor expense"
                statuses={["recorded", "void"]}
                rows={expenses.map(toRow)}
                fields={[
                  { name: "vendorName", label: "Vendor", required: true },
                  { name: "amount", label: "Amount (₹)", type: "number", required: true },
                  { name: "spentOn", label: "Date", type: "date", required: true },
                  { name: "note", label: "Note" },
                ]}
              />
            </section>
          </>
        ) : <VendorApiPanel />}
      </div>
    </div>
  );
}

function field(value: unknown, fallback = "—") {
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number") return String(value);
  return fallback;
}

function amount(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return 0;
}

function toRow(record: { id: string; title: string; status: string; createdAt: string; payload: Record<string, unknown> }) {
  const payload: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(record.payload)) {
    if (typeof value === "string" || typeof value === "number") payload[key] = value;
  }
  return { id: record.id, title: record.title, status: record.status, createdAt: record.createdAt, payload };
}
