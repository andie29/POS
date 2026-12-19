import { useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import { formatDateTime, formatMoney } from '../lib/format';
import type { OrderRecord, StoreSettings } from '../types/pos';

interface ReceiptModalProps {
  order: OrderRecord;
  store: StoreSettings;
  isNewSale?: boolean;
  onClose: () => void;
}

export function ReceiptModal({ order, store, isNewSale = false, onClose }: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = async () => {
    const lines = [
      store.name.toUpperCase(),
      store.address || '',
      store.phone || '',
      '--------------------------------',
      `Order #${order.orderNumber} (${order.status})`,
      `Date: ${formatDateTime(order.createdAt)}`,
      `Customer: ${order.customerName}`,
      '--------------------------------',
      ...order.items.map(
        (item) =>
          `${item.quantity}x ${item.name}${item.modifier && item.modifier !== 'Standard' ? ` (${item.modifier})` : ''}  ${formatMoney(item.lineTotal, store.currency)}`,
      ),
      '--------------------------------',
      `Subtotal: ${formatMoney(order.subtotal, store.currency)}`,
      order.discountAmount > 0 ? `Discount: -${formatMoney(order.discountAmount, store.currency)}` : '',
      `Tax (${order.taxRate}%): ${formatMoney(order.taxAmount, store.currency)}`,
      `TOTAL: ${formatMoney(order.total, store.currency)}`,
      `Paid (${order.paymentMethod}): ${formatMoney(order.amountTendered, store.currency)}`,
      order.changeGiven > 0 ? `Change: ${formatMoney(order.changeGiven, store.currency)}` : '',
      order.note ? `Note: ${order.note}` : '',
      '--------------------------------',
      store.receiptFooter || 'Thank you!',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111820]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt for Order ${order.orderNumber}`}
    >
      <div className="w-full max-w-md bg-white border border-[#e2e6ea] rounded-xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-5 py-4 border-b border-[#e2e6ea] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#111820]">
              {isNewSale ? 'Payment Completed' : `Order #${order.orderNumber}`}
            </h2>
            <p className="text-xs text-[#52606d] mt-0.5 tabular-nums">
              {isNewSale
                ? `Receipt #${order.orderNumber} ready`
                : `${formatDateTime(order.createdAt)} · ${order.status}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] hover:text-[#111820] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto bg-[#f5f6f7]">
          <div
            id="printable-receipt"
            className="bg-white border border-[#e2e6ea] rounded-lg p-6 text-[#111820]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <div className="text-center pb-4 border-b border-dashed border-[#cbd2d9]">
              <div className="text-sm font-semibold tracking-tight">{store.name}</div>
              {store.address && <div className="text-[11px] text-[#52606d] mt-0.5">{store.address}</div>}
              {store.phone && <div className="text-[11px] text-[#52606d]">{store.phone}</div>}
            </div>

            <div className="py-3 text-[11px] space-y-1 border-b border-dashed border-[#cbd2d9]">
              <div className="flex justify-between">
                <span className="text-[#52606d]">Order</span>
                <span className="font-medium tabular-nums">#{order.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52606d]">Date</span>
                <span className="tabular-nums">{formatDateTime(order.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52606d]">Customer</span>
                <span>{order.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52606d]">Status</span>
                <span className="capitalize">{order.status}</span>
              </div>
            </div>

            <div className="py-3 space-y-2 border-b border-dashed border-[#cbd2d9]">
              {order.items.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="flex justify-between gap-3 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-medium text-[#111820]">
                      {item.quantity} × {item.name}
                    </div>
                    {item.modifier && item.modifier !== 'Standard' && (
                      <div className="text-[#7b8794] text-[10px]">{item.modifier}</div>
                    )}
                  </div>
                  <div className="shrink-0 tabular-nums font-medium">
                    {formatMoney(item.lineTotal, store.currency)}
                  </div>
                </div>
              ))}
            </div>

            <div className="py-3 space-y-1.5 text-[11px] border-b border-dashed border-[#cbd2d9]">
              <div className="flex justify-between">
                <span className="text-[#52606d]">Subtotal</span>
                <span className="tabular-nums">{formatMoney(order.subtotal, store.currency)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-[#0b5d4f]">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatMoney(order.discountAmount, store.currency)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#52606d]">Tax ({order.taxRate}%)</span>
                <span className="tabular-nums">{formatMoney(order.taxAmount, store.currency)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold pt-1.5 text-[#111820]">
                <span>Total</span>
                <span className="tabular-nums">{formatMoney(order.total, store.currency)}</span>
              </div>
            </div>

            <div className="py-3 space-y-1 text-[11px] border-b border-dashed border-[#cbd2d9]">
              <div className="flex justify-between">
                <span className="text-[#52606d] capitalize">Paid ({order.paymentMethod})</span>
                <span className="tabular-nums">{formatMoney(order.amountTendered, store.currency)}</span>
              </div>
              {order.changeGiven > 0 && (
                <div className="flex justify-between font-medium">
                  <span>Change Due</span>
                  <span className="tabular-nums">{formatMoney(order.changeGiven, store.currency)}</span>
                </div>
              )}
              {order.note && (
                <div className="pt-1 text-[#52606d]">Note: {order.note}</div>
              )}
            </div>

            <p className="text-center text-[11px] text-[#52606d] pt-4 leading-relaxed">
              {store.receiptFooter || 'Thank you for your business.'}
            </p>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#e2e6ea] flex items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111820] bg-[#f0f2f4] hover:bg-[#e2e6ea] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111820] bg-[#f0f2f4] hover:bg-[#e2e6ea] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#0b5d4f]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isNewSale ? 'New Sale' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
