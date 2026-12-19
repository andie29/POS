import { useMemo, useState } from 'react';
import { Banknote, CreditCard, Smartphone, Split, X } from 'lucide-react';
import { formatMoney } from '../lib/format';
import { roundMoney, type CurrencyCode, type CustomerRecord, type PaymentMethod } from '../types/pos';

interface CheckoutModalProps {
  total: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  taxRate: number;
  itemCount: number;
  currency: CurrencyCode;
  customer: CustomerRecord | null;
  note: string;
  onNoteChange: (val: string) => void;
  onCancel: () => void;
  onConfirm: (paymentMethod: PaymentMethod, amountTendered: number, changeGiven: number) => Promise<void>;
}

const METHODS: { id: PaymentMethod; label: string; icon: typeof CreditCard }[] = [
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'mobile', label: 'Mobile Pay', icon: Smartphone },
  { id: 'split', label: 'Split Tender', icon: Split },
];

export function CheckoutModal({
  total,
  subtotal,
  discountAmount,
  taxAmount,
  taxRate,
  itemCount,
  currency,
  customer,
  note,
  onNoteChange,
  onCancel,
  onConfirm,
}: CheckoutModalProps) {
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [cashInput, setCashInput] = useState<string>(total.toFixed(2));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quickAmounts = useMemo(() => {
    const exact = roundMoney(total);
    const rounded5 = Math.ceil(total / 5) * 5;
    const rounded10 = Math.ceil(total / 10) * 10;
    const rounded20 = Math.ceil(total / 20) * 20;
    const rounded50 = Math.ceil(total / 50) * 50;
    const unique = Array.from(new Set([exact, rounded5, rounded10, rounded20, rounded50])).filter(
      (n) => n >= exact,
    );
    return unique.slice(0, 4);
  }, [total]);

  const parsedCash = parseFloat(cashInput);
  const validCash = Number.isFinite(parsedCash) ? parsedCash : 0;
  const effectiveTendered = method === 'cash' ? validCash : total;
  const changeDue = method === 'cash' ? Math.max(0, roundMoney(validCash - total)) : 0;
  const cashShort = method === 'cash' && validCash + 0.001 < total;

  const handleSubmit = async () => {
    if (cashShort) {
      setError('Tendered cash must cover the order total.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(method, roundMoney(effectiveTendered), changeDue);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete payment.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111820]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Complete Payment"
    >
      <div className="w-full max-w-lg bg-white border border-[#e2e6ea] rounded-xl overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-[#e2e6ea] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#111820]">Collect Payment</h2>
            <p className="text-xs text-[#52606d] mt-0.5">
              {itemCount} {itemCount === 1 ? 'item' : 'items'} · {customer ? customer.name : 'Walk-in customer'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close checkout"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] hover:text-[#111820] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto max-h-[75vh]">
          <div className="bg-[#f5f6f7] border border-[#e2e6ea] rounded-lg p-5">
            <div className="text-xs text-[#52606d] mb-1">Amount Due</div>
            <div
              className="text-3xl font-semibold text-[#111820] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {formatMoney(total, currency)}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#52606d] mt-3 tabular-nums">
              <span>Subtotal {formatMoney(subtotal, currency)}</span>
              {discountAmount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0b5d4f]">Discount -{formatMoney(discountAmount, currency)}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                Tax ({taxRate}%) {formatMoney(taxAmount, currency)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#52606d] mb-2">Payment Method</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {METHODS.map((opt) => {
                const Icon = opt.icon;
                const active = method === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMethod(opt.id);
                      setError(null);
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0b5d4f] text-white border-[#0b5d4f]'
                        : 'bg-white text-[#111820] border-[#e2e6ea] hover:bg-[#f5f6f7]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {method === 'cash' && (
            <div className="space-y-3">
              <label htmlFor="cash-tendered" className="block text-xs font-medium text-[#52606d]">
                Cash Received
              </label>
              <input
                id="cash-tendered"
                type="number"
                step="0.01"
                min="0"
                value={cashInput}
                onChange={(e) => {
                  setCashInput(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 text-base font-medium bg-white border border-[#cbd2d9] rounded-lg tabular-nums focus:border-[#0b5d4f] focus:outline-none"
                style={{ fontFamily: 'var(--font-mono)' }}
              />
              <div className="grid grid-cols-4 gap-2">
                {quickAmounts.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setCashInput(amt.toFixed(2));
                      setError(null);
                    }}
                    className="py-2 text-xs font-medium text-[#111820] bg-[#f0f2f4] hover:bg-[#e2e6ea] rounded-lg tabular-nums transition-colors cursor-pointer"
                  >
                    {formatMoney(amt, currency)}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#e2e6ea] text-sm">
                <span className="text-[#52606d]">Change to Return</span>
                <span
                  className={`font-semibold tabular-nums ${cashShort ? 'text-[#9b2c2c]' : 'text-[#0b5d4f]'}`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {cashShort ? 'Insufficient cash' : formatMoney(changeDue, currency)}
                </span>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="order-note" className="block text-xs font-medium text-[#52606d] mb-1.5">
              Order Note (optional)
            </label>
            <input
              id="order-note"
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="Table number, pickup time, or special instruction"
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs text-[#9b2c2c]" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#e2e6ea] flex items-center justify-end gap-3 bg-white">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2.5 text-sm font-medium text-[#52606d] hover:text-[#111820] hover:bg-[#f0f2f4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || cashShort}
            className="px-6 py-2.5 text-sm font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {submitting ? 'Processing...' : `Complete Sale · ${formatMoney(total, currency)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
