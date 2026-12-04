import Link from "next/link";
import { AdminRangeForm } from "@/components/admin-range-form";
import { AdminDataTable, AdminTabs } from "@/components/admin-tabs";
import { loadAdminOverview } from "@/lib/admin-stats";
import { loadOrderRouteRows, loadVisitReport } from "@/lib/admin-insights";
import { formatDate, formatINR } from "@/lib/format";
import { orderStatusLabel } from "@/lib/order-progress";

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "order-routes", label: "Order routes" },
  { id: "visitor-analytics", label: "Visitor analytics" },
  { id: "live", label: "Live visitor" },
  { id: "sessions", label: "Visitors" },
];

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ tab?: string; range?: string; from?: string; to?: string; q?: string }> }) {
  const params = await searchParams;
  const tab = tabs.some((item) => item.id === params.tab) ? params.tab! : "overview";
  const sectionTabs = [
    ...tabs.map((item) => ({ ...item, href: `/admin/analytics?tab=${item.id}` })),
    { id: "product-sales", label: "Product sales", href: "/admin/product-sales" },
    { id: "seo", label: "SEO keywords", href: "/admin/seo" },
  ];
  return (
    <div>
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-forest-900">Analytics</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">Figures come from stored orders, product views, and page visits recorded on this shop.</p>
        </div>
        <AdminTabs tabs={sectionTabs} current={tab} />
      </div>
      <div className="mt-6">
        {tab === "overview" ? <Overview params={params} /> : null}
        {tab === "order-routes" ? <Routes /> : null}
        {tab === "visitor-analytics" ? <VisitorAnalytics params={params} /> : null}
        {tab === "live" ? <LiveVisitors params={params} /> : null}
        {tab === "sessions" ? <Sessions params={params} /> : null}
      </div>
    </div>
  );
}

async function Overview({ params }: { params: { range?: string; from?: string; to?: string } }) {
  const data = await loadAdminOverview(params);
  return (
    <div>
      <AdminRangeForm range={data.range} from={params.from} to={params.to} action="/admin/analytics" />
      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Orders", data.totals.orders, "/admin/orders"],
          ["Revenue", formatINR(data.totals.revenue), "/admin/reports"],
          ["Customers", data.totals.customers, "/admin/customers"],
          ["Low stock", data.totals.lowStock, "/admin/inventory"],
        ].map(([label, value, href]) => (
          <Link key={String(label)} href={String(href)} className="rounded-xl border border-cream-300 bg-white p-4 transition hover:border-forest-800">
            <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-bold">{value}</dd>
          </Link>
        ))}
      </dl>
      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {data.statusCounts.map((item) => (
          <li key={item.status}>
            <Link href={`/admin/orders?status=${item.status}`} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm hover:bg-cream-100">
              <span>{orderStatusLabel(item.status)}</span><strong>{item.count}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function Routes() {
  const rows = await loadOrderRouteRows();
  return (
    <AdminDataTable
      caption="Order routes"
      headers={["Order", "Date", "Customer", "First touch", "Last touch", "Campaign", "Landing", "Device", "Confidence", "Total", "Detail"]}
      rows={rows.map((row) => [
        row.orderNumber,
        formatDate(row.createdAt),
        `${row.name || "—"} · ${row.email}`,
        "—",
        "—",
        "—",
        [row.city, row.state].filter(Boolean).join(", ") || "—",
        "—",
        "—",
        formatINR(row.total),
        <Link key={row.id} className="font-semibold underline" href={`/admin/orders/${row.id}`}>Open</Link>,
      ])}
    />
  );
}

function CountList({ title, empty, rows }: { title: string; empty: string; rows: Array<{ key: string; label: string; count: number; href?: string }> }) {
  return (
    <section>
      <h2 className="font-display text-2xl">{title}</h2>
      <ul className="mt-3 divide-y divide-cream-200 rounded-2xl border border-cream-300 bg-white text-sm">
        {rows.length === 0 ? <li className="px-3 py-2 text-muted">{empty}</li> : rows.slice(0, 20).map((row) => (
          <li key={row.key} className="flex justify-between gap-3 px-3 py-2">
            {row.href ? <Link className="break-all font-semibold underline" href={row.href}>{row.label}</Link> : <span className="break-all">{row.label}</span>}
            <strong>{row.count}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function VisitorAnalytics({ params }: { params: { range?: string; from?: string; to?: string } }) {
  const report = await loadVisitReport(params);
  const peak = Math.max(1, ...report.days.map((day) => day.views));
  return (
    <div>
      <AdminRangeForm range={report.range} from={params.from} to={params.to} action="/admin/analytics" extra={{ tab: "visitor-analytics" }} />
      <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">Counts come from page visits stored for this shop. Location is saved only when the hosting network sends a country code. Direct means the browser did not send a referring page.</p>
      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Page views", report.views],
          ["Unique visitors", report.visitors],
          ["Today", report.today.views],
          ["Last 7 days", report.week.views],
          ["Last 30 days", report.month.views],
          ["Unique today", report.today.visitors],
          ["Unique in 7 days", report.week.visitors],
          ["Unique in 30 days", report.month.visitors],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-cream-300 bg-white p-4">
            <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-6 rounded-2xl bg-white p-4">
        <h2 className="font-display text-2xl">Page views by day</h2>
        <div className="mt-3 flex h-40 items-end gap-1 overflow-x-auto">
          {report.days.length === 0 ? <p className="text-sm text-muted">No visits in this range.</p> : report.days.map((day) => (
            <div key={day.day} className="flex min-w-3 flex-1 flex-col items-center justify-end" title={`${day.day}: ${day.views}`}>
              <div className="w-full rounded-t bg-forest-800" style={{ height: `${Math.max(day.views ? 4 : 0, (day.views / peak) * 100)}%` }} />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{report.days[0]?.day} to {report.days[report.days.length - 1]?.day}{report.chartTruncated ? ". The chart shows the latest 62 days." : ""}</p>
      </section>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <CountList title="Pages" empty="No page views in this range." rows={report.byPath.map((row) => ({ key: row.path, label: row.path, count: row.count, href: row.path.startsWith("/") && !row.path.startsWith("/admin") ? row.path : undefined }))} />
        <CountList title="Devices" empty="No device data in this range." rows={report.byDevice.map((row) => ({ key: row.device, label: row.device, count: row.count }))} />
        <CountList title="Sources" empty="No visits in this range." rows={report.byReferrer.map((row) => ({ key: row.source, label: row.source, count: row.count }))} />
        <CountList title="Countries" empty="No visits in this range." rows={report.byCountry.map((row) => ({ key: row.country, label: row.country, count: row.count }))} />
      </div>
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-forest-900">Visitors</h2>
        <AdminDataTable
          caption="Visitor analytics"
          headers={["Visitor", "Location", "Device", "Referrer", "Events", "Duration", "Last seen"]}
          rows={report.sessions.slice(0, 100).map((session) => [
            session.lastPath,
            session.country || "—",
            session.device,
            session.referrer || "Direct",
            String(session.views),
            "—",
            formatDate(session.lastAt),
          ])}
        />
      </section>
    </div>
  );
}

async function LiveVisitors({ params }: { params: { range?: string; from?: string; to?: string } }) {
  const report = await loadVisitReport(params);
  return (
    <div>
      <AdminRangeForm range={report.range} from={params.from} to={params.to} action="/admin/analytics" extra={{ tab: "live" }} />
      <p className="mt-3 text-sm text-slate-600">{report.live.length} session{report.live.length === 1 ? "" : "s"} seen in the last 15 minutes.</p>
      <div className="mt-3">
        <AdminDataTable
          caption="Live visitors"
          headers={["Visitor", "Device", "Browser / OS", "Location", "Referrer", "Duration", "Last activity", "Events", "Activity", "Converted"]}
          rows={report.live.map((session) => [
            session.lastPath,
            session.device,
            "—",
            session.country || "—",
            session.referrer || "Direct",
            "—",
            formatDate(session.lastAt),
            String(session.views),
            session.journey.join(" → "),
            "—",
          ])}
        />
      </div>
    </div>
  );
}

async function Sessions({ params }: { params: { range?: string; from?: string; to?: string; q?: string } }) {
  const report = await loadVisitReport(params);
  const query = params.q || "";
  const needle = query.trim().toLowerCase();
  const rows = needle ? report.sessions.filter((session) => [session.lastPath, session.sessionId, session.referrer, session.country].some((value) => value.toLowerCase().includes(needle))) : report.sessions;
  return (
    <div>
      <AdminRangeForm range={report.range} from={params.from} to={params.to} action="/admin/analytics" extra={{ tab: "sessions" }} />
      <form action="/admin/analytics" className="mb-3 mt-3 flex gap-2">
        <input type="hidden" name="tab" value="sessions" />
        <input type="hidden" name="range" value={report.range} />
        {params.from ? <input type="hidden" name="from" value={params.from} /> : null}
        {params.to ? <input type="hidden" name="to" value={params.to} /> : null}
        <input name="q" defaultValue={query} placeholder="Search path, source, or country" className="min-h-11 w-full max-w-sm rounded-full border border-cream-300 bg-white px-4 text-sm" />
        <button className="min-h-11 rounded-full bg-forest-800 px-4 text-sm font-semibold text-cream-50">Search</button>
      </form>
      <AdminDataTable
        caption="Visitors"
        headers={["Visitor", "Device", "Browser / OS", "Location", "Referrer", "Duration", "Last activity", "Events", "Activity", "Converted"]}
        rows={rows.slice(0, 100).map((session) => [
          session.lastPath,
          session.device,
          "—",
          session.country || "—",
          session.referrer || "Direct",
          "—",
          formatDate(session.lastAt),
          String(session.views),
          session.journey.join(" → "),
          "—",
        ])}
      />
    </div>
  );
}
