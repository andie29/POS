import { useMemo, useState } from 'react';
import { Download, RotateCcw, Search, X } from 'lucide-react';
import { ReceiptModal } from './ReceiptModal';
import { downloadCsv, formatDateTime, formatMoney } from '../lib/format';
import { refundOrder } from '../lib/posStore';
import type {
  CustomerRecord,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  Product,
  StoreSettings,
} from '../types/pos';

interface OrdersViewProps {
  uid: string;
  store: StoreSettings;
  orders: OrderRecord[];
  products: Product[];
  customers: CustomerRecord[];
  loading: boolean;
}

export function OrdersView({ uid, store, orders, products, customers, loading }: OrdersViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [refundTarget, setRefundTarget] = useState<OrderRecord | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [restock, setRestock] = useState(true);
  const [refundType, setRefundType] = useState<'refunded' | 'voided'>('refunded');
  const [processing, setProcessing] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (methodFilter !== 'all' && order.paymentMethod !== methodFilter) return false;
      if (!q) return true;
      return (
        String(order.orderNumber).includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [orders, search, statusFilter, methodFilter]);

  const handleExport = () => {
    downloadCsv(
      'counterline-orders.csv',
      ['Order #', 'Date', 'Customer', 'Items', 'Method', 'Status', 'Subtotal', 'Discount', 'Tax', 'Total'],
      filtered.map((o) => [
        o.orderNumber,
        formatDateTime(o.createdAt),
        o.customerName,
        o.itemCount,
        o.paymentMethod,
        o.status,
        o.subtotal.toFixed(2),
        o.discountAmount.toFixed(2),
        o.taxAmount.toFixed(2),
        o.total.toFixed(2),
      ]),
    );
  };

  const handleConfirmRefund = async () => {
    if (!refundTarget) return;
    setProcessing(true);
    try {
      const cust = customers.find((c) => c.id === refundTarget.customerId) || null;
      await refundOrder(uid, refundTarget, refundType, refundReason, restock, products, cust);
      setRefundTarget(null);
      setRefundReason('');
      setRestock(true);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#111820]">Orders &amp; Receipts</h1>
          <p className="text-sm text-[#52606d] mt-0.5 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'transaction' : 'transactions'} recorded
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#111820] bg-white border border-[#e2e6ea] hover:bg-[#f0f2f4] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7b8794] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, or item..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#e9edf0] rounded-lg w-fit">
          {(['all', 'completed', 'refunded', 'voided'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st ? 'bg-white text-[#111820]' : 'text-[#52606d] hover:text-[#111820]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter by payment method"
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
          className="px-3 py-2 text-xs font-medium text-[#111820] bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none cursor-pointer"
        >
          <option value="all">All Payments</option>
          <option value="card">Card</option>
          <option value="cash">Cash</option>
          <option value="mobile">Mobile Pay</option>
          <option value="split">Split Tender</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 bg-[#f0f2f4] rounded" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#111820]">No orders yet</p>
            <p className="text-xs text-[#52606d] mt-1">
              Completed register transactions will appear here with printable receipts.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e2e6ea] text-xs font-medium text-[#52606d] bg-[#fafbfc]">
                  <th className="py-3 px-4 whitespace-nowrap">Order</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Customer</th>
                  <th className="py-3 px-4 whitespace-nowrap">Payment</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Items</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f4] text-sm">
                {filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-[#fafbfc] transition-colors">
                    <td
                      className="py-3 px-4 font-medium text-[#111820] tabular-nums whitespace-nowrap"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      #{order.orderNumber}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#52606d] tabular-nums whitespace-nowrap">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-[#111820] whitespace-nowrap">{order.customerName}</td>
                    <td className="py-3 px-4 text-xs text-[#52606d] capitalize whitespace-nowrap">
                      {order.paymentMethod}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={`font-medium capitalize ${
                          order.status === 'completed'
                            ? 'text-[#0b5d4f]'
                            : order.status === 'refunded'
                              ? 'text-[#b45309]'
                              : 'text-[#9b2c2c]'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 text-right text-xs text-[#52606d] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {order.itemCount}
                    </td>
                    <td
                      className="py-3 px-4 text-right font-semibold text-[#111820] tabular-nums whitespace-nowrap"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {formatMoney(order.total, store.currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="text-xs font-medium text-[#0b5d4f] hover:underline cursor-pointer"
                        >
                          Receipt
                        </button>
                        {order.status === 'completed' && (
                          <>
                            <span aria-hidden="true" className="text-[#cbd2d9]">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setRefundTarget(order);
                                setRefundType('refunded');
                                setRefundReason('');
                                setRestock(true);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#52606d] hover:text-[#9b2c2c] cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Refund
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedOrder && (
        <ReceiptModal
          order={selectedOrder}
          store={store}
          onClose={() => setSelectedOrder(null)}
        />
      )}

      {refundTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#111820]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Refund or Void Order"
        >
          <div className="w-full max-w-md bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e6ea] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111820]">
                Refund Order #{refundTarget.orderNumber}
              </h2>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                aria-label="Close refund dialog"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-[#52606d] leading-relaxed">
                This action is permanent. Amount:{' '}
                <strong className="text-[#111820] tabular-nums">
                  {formatMoney(refundTarget.total, store.currency)}
                </strong>
                .
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRefundType('refunded')}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                    refundType === 'refunded'
                      ? 'bg-[#111820] text-white border-[#111820]'
                      : 'bg-white text-[#52606d] border-[#e2e6ea]'
                  }`}
                >
                  Refund
                </button>
                <button
                  type="button"
                  onClick={() => setRefundType('voided')}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                    refundType === 'voided'
                      ? 'bg-[#111820] text-white border-[#111820]'
                      : 'bg-white text-[#52606d] border-[#e2e6ea]'
                  }`}
                >
                  Void Sale
                </button>
              </div>
              <div>
                <label htmlFor="refund-reason" className="block text-xs font-medium text-[#52606d] mb-1.5">
                  Reason (optional)
                </label>
                <input
                  id="refund-reason"
                  type="text"
                  maxLength={120}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Customer return, duplicate charge, etc."
                  className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#111820] cursor-pointer">
                <input
                  type="checkbox"
                  checked={restock}
                  onChange={(e) => setRestock(e.target.checked)}
                  className="rounded border-[#cbd2d9] accent-[#0b5d4f]"
                />
                Restock {refundTarget.itemCount} {refundTarget.itemCount === 1 ? 'unit' : 'units'} back to inventory
              </label>
            </div>
            <div className="px-5 py-4 border-t border-[#e2e6ea] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2 text-xs font-medium text-[#52606d] hover:bg-[#f0f2f4] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={handleConfirmRefund}
                className="px-4 py-2 text-xs font-medium text-white bg-[#9b2c2c] hover:bg-[#7d2222] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {processing ? 'Updating...' : `Confirm ${refundType === 'refunded' ? 'Refund' : 'Void'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
