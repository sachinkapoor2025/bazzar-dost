"use client";

import { useState } from "react";
import { buttonClass, fieldClass, labelClass } from "@/components/ui";
import { COURIER_OPTIONS, PACKING_RUPEES, type CourierId } from "@/lib/commerce";

type Row = {
  slug: string;
  sku: string;
  name: string;
  weightG: number;
  sellingPrice: number;
  upgrades: Record<CourierId, number>;
};

export function CourierRatesForm() {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [packing, setPacking] = useState(String(PACKING_RUPEES));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function search(event?: React.FormEvent) {
    event?.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch(`/api/admin/couriers?q=${encodeURIComponent(query)}`);
    const data = (await response.json()) as { error?: string; rows?: Row[]; packing?: number };
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Courier rates could not be loaded.");
      return;
    }
    setRows(data.rows || []);
    if (typeof data.packing === "number") setPacking(String(data.packing));
  }

  async function savePacking(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/admin/couriers", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packingRupees: Number(packing) }),
    });
    const data = (await response.json()) as { error?: string; message?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Packing charge was not saved.");
      return;
    }
    setMessage(data.message || "Packing charge saved.");
  }

  async function saveRow(row: Row) {
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/admin/couriers", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: row.slug, weightG: Number(row.weightG), upgrades: { ...row.upgrades, "xb-surface": 0 } }),
    });
    const data = (await response.json()) as { error?: string; message?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error || "That courier rate was not saved.");
      return;
    }
    setMessage(data.message || "Courier rates saved.");
  }

  function updateRow(slug: string, patch: Partial<Row> | { upgrade: CourierId; value: number }) {
    setRows((current) => current.map((row) => {
      if (row.slug !== slug) return row;
      if ("upgrade" in patch) return { ...row, upgrades: { ...row.upgrades, [patch.upgrade]: patch.value } };
      return { ...row, ...patch };
    }));
  }

  return (
    <section className="mt-8">
      <h2 className="font-display text-3xl">Courier rates by SKU</h2>
      <p className="mb-4 mt-2 max-w-3xl text-sm leading-6 text-muted">XpressBees Surface is the default and its extra charge stays at zero. The other three amounts are the extra rupees for that product, calculated as the selected courier rate minus the XpressBees Surface rate. Packed weight is stored with the SKU.</p>
      <form onSubmit={savePacking} className="mb-4 flex max-w-md flex-wrap items-end gap-2">
        <label className={labelClass}>Packing charge per order (₹)
          <input className={fieldClass} inputMode="numeric" value={packing} onChange={(event) => setPacking(event.target.value)} />
        </label>
        <button className={buttonClass("outline")} disabled={pending}>Save packing</button>
      </form>
      <form onSubmit={search} className="mb-4 flex max-w-xl gap-2">
        <label className="sr-only" htmlFor="courier-sku">Search SKU or product</label>
        <input id="courier-sku" className={fieldClass} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="SKU or product name" />
        <button className={buttonClass("primary")} disabled={pending}>Search</button>
      </form>
      {error ? <p className="text-sm text-[#7F1D1D]" role="alert">{error}</p> : null}
      {message ? <p className="text-sm" role="status">{message}</p> : null}
      <div className="mt-4 grid gap-3">
        {rows.map((row) => (
          <form key={row.slug} className="rounded-2xl border border-cream-300 bg-white p-3" onSubmit={(event) => { event.preventDefault(); void saveRow(row); }}>
            <p className="font-semibold">{row.name}</p>
            <p className="text-sm text-muted">SKU {row.sku} · Selling price ₹{row.sellingPrice}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-4">
              <label className={labelClass}>Packed weight (g)
                <input className={fieldClass} inputMode="numeric" value={row.weightG} onChange={(event) => updateRow(row.slug, { weightG: Number(event.target.value) })} />
              </label>
              {COURIER_OPTIONS.filter((courier) => courier.id !== "xb-surface").map((courier) => (
                <label key={courier.id} className={labelClass}>{courier.name} upgrade (₹)
                  <input className={fieldClass} inputMode="numeric" value={row.upgrades[courier.id]} onChange={(event) => updateRow(row.slug, { upgrade: courier.id, value: Number(event.target.value) })} />
                </label>
              ))}
            </div>
            <button className={`${buttonClass("outline")} mt-3`} disabled={pending}>Save {row.sku}</button>
          </form>
        ))}
      </div>
    </section>
  );
}
