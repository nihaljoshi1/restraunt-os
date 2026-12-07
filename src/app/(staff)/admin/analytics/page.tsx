import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/Card";
import { BarChart } from "@/components/admin/BarChart";

export const metadata: Metadata = {
  title: "Analytics",
  robots: { index: false },
};

type Analytics = {
  days: number;
  revenue: { revenue_paise: number; paid_bills: number };
  orders: {
    orders: number;
    cancelled: number;
    avg_prep_minutes: number | null;
    avg_accept_seconds: number | null;
    late_orders: number;
  };
  daily: { date: string; revenue_paise: number }[];
  hours: { hour: number; orders: number }[];
  items: { name: string; quantity: number; revenue_paise: number }[];
  methods: { method: string; bills: number; total_paise: number }[];
};

const RANGES = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
];

function hourLabel(hour: number): string {
  return `${hour % 12 || 12}${hour < 12 ? "a" : "p"}`;
}

function hourLong(hour: number): string {
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
}

function dayLabel(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${date}T00:00:00+05:30`));
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

async function AnalyticsContent({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  await requireStaff(["owner"]);

  const { range } = await searchParams;
  const requested = Number(range);
  const days = [1, 7, 30].includes(requested) ? requested : 7;

  const db = createAdminClient();
  const { data, error } = await db.rpc("owner_analytics", { p_days: days });

  if (error || !data) {
    console.error("owner_analytics failed", error);
    return (
      <p className="rounded-btn border border-s-late/50 bg-s-late/10 p-3">
        Could not load analytics. Try again in a moment.
      </p>
    );
  }

  const a = data as Analytics;
  const revenue = a.revenue.revenue_paise;
  const bills = a.revenue.paid_bills;
  const avgBill = bills > 0 ? Math.round(revenue / bills) : 0;
  const empty = a.orders.orders === 0 && bills === 0;

  const peakOrders = Math.max(0, ...a.hours.map((h) => h.orders));
  const peakHour = peakOrders > 0 ? a.hours.find((h) => h.orders === peakOrders) : null;
  const topItem = a.items[0]?.quantity ?? 0;
  const totalMethods = a.methods.reduce((sum, m) => sum + m.total_paise, 0);

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Analytics</h1>
        <nav aria-label="Time range" className="flex gap-2">
          {RANGES.map((r) => (
            <Link
              key={r.days}
              href={`/admin/analytics?range=${r.days}`}
              aria-current={r.days === days ? "page" : undefined}
              prefetch={false}
              className={cn(
                "inline-flex min-h-[var(--tap-min)] items-center rounded-btn border px-4 text-sm font-medium",
                r.days === days
                  ? "border-brand bg-raised text-ink"
                  : "border-line text-muted"
              )}
            >
              {r.label}
            </Link>
          ))}
        </nav>
      </header>

      {empty ? (
        <p className="rounded-card border border-line p-8 text-center text-muted">
          No orders in this period yet.
        </p>
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Revenue" value={formatPrice(revenue)} hint="Confirmed payments" />
            <Stat label="Paid bills" value={bills} />
            <Stat label="Average bill" value={formatPrice(avgBill)} />
            <Stat
              label="Average prep time"
              value={
                a.orders.avg_prep_minutes === null
                  ? "n/a"
                  : `${a.orders.avg_prep_minutes} min`
              }
              hint="Accepted to ready"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Orders" value={a.orders.orders} />
            <Stat label="Cancelled" value={a.orders.cancelled} />
            <Stat
              label="Slow orders"
              value={a.orders.late_orders}
              hint="Prep took over 20 min"
            />
            <Stat
              label="Time to accept"
              value={
                a.orders.avg_accept_seconds === null
                  ? "n/a"
                  : `${a.orders.avg_accept_seconds} s`
              }
              hint="Placed to accepted"
            />
          </div>

          {days > 1 && (
            <Card className="p-5">
              <h2 className="mb-4 text-lg font-semibold">Revenue per day</h2>
              <BarChart
                data={a.daily.map((d, i) => ({
                  label: dayLabel(d.date),
                  value: d.revenue_paise,
                  showLabel: days <= 7 || i % 5 === 0,
                }))}
                valueLabel={formatPrice}
                summary={`Revenue per day over the last ${days} days. Total ${formatPrice(revenue)}.`}
              />
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-4 text-lg font-semibold">Orders by hour</h2>
            <BarChart
              data={a.hours.map((h) => ({
                label: hourLabel(h.hour),
                value: h.orders,
                showLabel: h.hour % 3 === 0,
              }))}
              valueLabel={(v) => `${v} orders`}
              highlightPeak
              summary={
                peakHour
                  ? `Busiest hour is ${hourLong(peakHour.hour)} with ${peakHour.orders} orders. Times are in Indian time.`
                  : "No orders in this period."
              }
            />
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-4 text-lg font-semibold">Best sellers</h2>
              <ol className="space-y-3">
                {a.items.map((item) => (
                  <li key={item.name}>
                    <div className="flex justify-between gap-3 text-sm">
                      <span>{item.name}</span>
                      <span className="tabular-nums text-muted">
                        {item.quantity} sold - {formatPrice(item.revenue_paise)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-raised">
                      <div
                        className="h-2 rounded-full bg-brand"
                        style={{
                          width: `${topItem > 0 ? (item.quantity / topItem) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 text-lg font-semibold">How guests paid</h2>
              {a.methods.length === 0 ? (
                <p className="text-muted">No payments yet.</p>
              ) : (
                <ul className="space-y-3">
                  {a.methods.map((m) => (
                    <li key={m.method}>
                      <div className="flex justify-between text-sm">
                        <span>{m.method.toUpperCase()}</span>
                        <span className="tabular-nums text-muted">
                          {m.bills} bills - {formatPrice(m.total_paise)} (
                          {totalMethods > 0
                            ? Math.round((m.total_paise / totalMethods) * 100)
                            : 0}
                          %)
                        </span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-raised">
                        <div
                          className="h-2 rounded-full bg-brand"
                          style={{
                            width: `${totalMethods > 0 ? (m.total_paise / totalMethods) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  return (
    <main className="p-5">
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <AnalyticsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}