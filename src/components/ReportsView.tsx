import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { downloadCsv, formatMoney, timestampToDate } from '../lib/format';
import type { OrderRecord, PaymentMethod, Product, StoreSettings } from '../types/pos';

interface ReportsViewProps {
  store: StoreSettings;
  orders: OrderRecord[];
  products: Product[];
}

type RangeKey = 'today' | '7d' | '30d' | 'all';

export function ReportsView({ store, orders, products }: ReportsViewProps) {
  const [range, setRange] = useState<RangeKey>('30d');

  const rangedOrders = useMemo(() => {
    const now = Date.now();
    const dayMs = 86_400_000;
    return orders.filter((o) => {
      if (range === 'all') return true;
      const d = timestampToDate(o.createdAt);
      if (!d) return true;
      if (range === 'today') {
        const today = new Date();
        return (
          d.getFullYear() === today.getFullYear() &&
          d.getMonth() === today.getMonth() &&
          d.getDate() === today.getDate()
        );
      }
      if (range === '7d') return now - d.getTime() <= 7 * dayMs;
      return now - d.getTime() <= 30 * dayMs;
    });
  }, [orders, range]);

  const completed = useMemo(
    () => rangedOrders.filter((o) => o.status === 'completed'),
    [rangedOrders],
  );
  const refunded = useMemo(
    () => rangedOrders.filter((o) => o.status !== 'completed'),
    [rangedOrders],
  );

  const metrics = useMemo(() => {
    const grossSales = completed.reduce((s, o) => s + o.subtotal, 0);
    const discounts = completed.reduce((s, o) => s + o.discountAmount, 0);
    const tax = completed.reduce((s, o) => s + o.taxAmount, 0);
    const totalCollected = completed.reduce((s, o) => s + o.total, 0);
    const refundTotal = refunded.reduce((s, o) => s + o.total, 0);
    const avgOrder = completed.length > 0 ? totalCollected / completed.length : 0;
    const unitsSold = completed.reduce((s, o) => s + o.itemCount, 0);
    return { grossSales, discounts, tax, totalCollected, refundTotal, avgOrder, unitsSold };
  }, [completed, refunded]);

  const paymentBreakdown = useMemo(() => {
    const totals: Record<PaymentMethod, { count: number; total: number }> = {
      card: { count: 0, total: 0 },
      cash: { count: 0, total: 0 },
      mobile: { count: 0, total: 0 },
      split: { count: 0, total: 0 },
    };
    for (const o of completed) {
      totals[o.paymentMethod].count += 1;
      totals[o.paymentMethod].total += o.total;
    }
    const maxVal = Math.max(1, ...Object.values(totals).map((v) => v.total));
    return (['card', 'cash', 'mobile', 'split'] as PaymentMethod[]).map((method) => ({
      method,
      count: totals[method].count,
      total: totals[method].total,
      pct: metrics.totalCollected > 0 ? (totals[method].total / metrics.totalCollected) * 100 : 0,
      barPct: (totals[method].total / maxVal) * 100,
    }));
  }, [completed, metrics.totalCollected]);

  const topItems = useMemo(() => {
    const agg = new Map<string, { name: string; sku: string; qty: number; revenue: number }>();
    for (const o of completed) {
      for (const item of o.items) {
        const cur = agg.get(item.productId) || {
          name: item.name,
          sku: item.sku,
          qty: 0,
          revenue: 0,
        };
        cur.qty += item.quantity;
        cur.revenue += item.lineTotal;
        agg.set(item.productId, cur);
      }
    }
    return Array.from(agg.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [completed]);

  const dailySeries = useMemo(() => {
    const days = range === 'today' ? 1 : range === '7d' ? 7 : 10;
    const buckets: { key: string; label: string; total: number; count: number }[] = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      buckets.push({ key, label, total: 0, count: 0 });
    }
    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const o of completed) {
      const d = timestampToDate(o.createdAt);
      if (!d) continue;
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = map.get(key);
      if (bucket) {
        bucket.total += o.total;
        bucket.count += 1;
      }
    }
    const max = Math.max(1, ...buckets.map((b) => b.total));
    return buckets.map((b) => ({ ...b, heightPct: (b.total / max) * 100 }));
  }, [completed, range]);

  const lowStock = useMemo(
    () => products.filter((p) => p.active && p.stock <= p.lowStockThreshold).sort((a, b) => a.stock - b.stock),
    [products],
  );

  const handleExportSummary = () => {
    downloadCsv(
      `counterline-sales-${range}.csv`,
      ['Product', 'SKU', 'Units Sold', 'Revenue'],
      topItems.map((t) => [t.name, t.sku, t.qty, t.revenue.toFixed(2)]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#111820]">Sales Reports</h1>
          <p className="text-sm text-[#52606d] mt-0.5">
            Computed directly from your completed and refunded orders
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-[#e9edf0] rounded-lg">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  range === opt.id ? 'bg-white text-[#111820]' : 'text-[#52606d] hover:text-[#111820]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportSummary}
            disabled={topItems.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111820] bg-white border border-[#e2e6ea] hover:bg-[#f0f2f4] disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#e2e6ea] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#e2e6ea]">
        <div className="p-5">
          <div className="text-xs text-[#52606d]">Net Collected</div>
          <div
            className="text-2xl font-semibold text-[#111820] mt-1.5 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {formatMoney(metrics.totalCollected, store.currency)}
          </div>
          <div className="text-xs text-[#7b8794] mt-1 tabular-nums">
            {completed.length} completed · {metrics.unitsSold} units
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#52606d]">Average Order</div>
          <div
            className="text-2xl font-semibold text-[#111820] mt-1.5 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {formatMoney(metrics.avgOrder, store.currency)}
          </div>
          <div className="text-xs text-[#7b8794] mt-1 tabular-nums">
            Gross {formatMoney(metrics.grossSales, store.currency)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#52606d]">Tax Collected</div>
          <div
            className="text-2xl font-semibold text-[#111820] mt-1.5 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {formatMoney(metrics.tax, store.currency)}
          </div>
          <div className="text-xs text-[#7b8794] mt-1 tabular-nums">
            Discounts {formatMoney(metrics.discounts, store.currency)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#52606d]">Refunds &amp; Voids</div>
          <div
            className="text-2xl font-semibold text-[#111820] mt-1.5 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {formatMoney(metrics.refundTotal, store.currency)}
          </div>
          <div className="text-xs text-[#7b8794] mt-1 tabular-nums">
            {refunded.length} {refunded.length === 1 ? 'order' : 'orders'}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Sales Trend */}
        <div className="lg:col-span-7 bg-white border border-[#e2e6ea] rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-sm font-semibold text-[#111820]">Daily Sales Revenue</h2>
              <p className="text-xs text-[#7b8794] mt-0.5">Completed ticket totals by day</p>
            </div>
          </div>
          <div className="h-52 flex items-end gap-2 sm:gap-3 pt-4">
            {dailySeries.map((day) => (
              <div key={day.key} className="flex-1 flex flex-col items-center justify-end h-full min-w-0">
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    title={`${day.label}: ${formatMoney(day.total, store.currency)} (${day.count} orders)`}
                    className={`w-full max-w-[38px] rounded-t-md transition-all duration-200 ${
                      day.total > 0 ? 'bg-[#0b5d4f]' : 'bg-[#e9edf0]'
                    }`}
                    style={{ height: day.total > 0 ? `${Math.max(8, day.heightPct)}%` : '4px' }}
                  />
                </div>
                <span className="text-[10px] text-[#7b8794] mt-2 truncate w-full text-center tabular-nums">
                  {day.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Method Mix */}
        <div className="lg:col-span-5 bg-white border border-[#e2e6ea] rounded-xl p-6">
          <h2 className="text-sm font-semibold text-[#111820]">Payment Method Breakdown</h2>
          <p className="text-xs text-[#7b8794] mt-0.5 mb-5">Share of revenue across tender types</p>
          <div className="space-y-4">
            {paymentBreakdown.map((item) => (
              <div key={item.method} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#111820] capitalize">
                    {item.method}{' '}
                    <span className="text-[#7b8794] font-normal tabular-nums">({item.count})</span>
                  </span>
                  <span className="tabular-nums font-medium text-[#111820]" style={{ fontFamily: 'var(--font-mono)' }}>
                    {formatMoney(item.total, store.currency)} · {item.pct.toFixed(0)}%
                  </span>
                </div>
                <div className="h-2 bg-[#f0f2f4] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0b5d4f] rounded-full transition-all duration-200"
                    style={{ width: `${item.total > 0 ? Math.max(4, item.barPct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Top Items & Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#e2e6ea]">
            <h2 className="text-sm font-semibold text-[#111820]">Top Selling Items</h2>
          </div>
          {topItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#52606d]">
              Complete sales on the Register to see your best-performing items.
            </div>
          ) : (
            <div className="divide-y divide-[#f0f2f4]">
              {topItems.map((item) => (
                <div key={item.sku} className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-[#111820] truncate">{item.name}</div>
                    <div className="text-xs text-[#7b8794] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                      {item.sku} · {item.qty} sold
                    </div>
                  </div>
                  <div
                    className="font-semibold text-[#111820] tabular-nums shrink-0"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {formatMoney(item.revenue, store.currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#e2e6ea]">
            <h2 className="text-sm font-semibold text-[#111820]">Low Stock Watchlist</h2>
          </div>
          {lowStock.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#52606d]">
              All active products are comfortably above their alert threshold.
            </div>
          ) : (
            <div className="divide-y divide-[#f0f2f4]">
              {lowStock.slice(0, 6).map((p) => (
                <div key={p.id} className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-[#111820] truncate">{p.name}</div>
                    <div className="text-xs text-[#7b8794] tabular-nums">Alert at {p.lowStockThreshold} units</div>
                  </div>
                  <span
                    className={`text-xs font-semibold tabular-nums shrink-0 ${
                      p.stock === 0 ? 'text-[#9b2c2c]' : 'text-[#b45309]'
                    }`}
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {p.stock === 0 ? 'Sold out' : `${p.stock} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
