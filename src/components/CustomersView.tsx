import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { formatMoney, formatShortDate } from '../lib/format';
import { removeCustomer, saveCustomer } from '../lib/posStore';
import { LIMITS, type CustomerRecord, type StoreSettings } from '../types/pos';

interface CustomersViewProps {
  uid: string;
  store: StoreSettings;
  customers: CustomerRecord[];
  loading: boolean;
}

interface CustomerForm {
  id?: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
}

const EMPTY_FORM: CustomerForm = { name: '', email: '', phone: '', notes: '' };

export function CustomersView({ uid, store, customers, loading }: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<CustomerForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q),
    );
  }, [customers, search]);

  const totalLifetime = useMemo(
    () => customers.reduce((sum, c) => sum + c.totalSpent, 0),
    [customers],
  );

  const openNew = () => {
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (c: CustomerRecord) => {
    setForm({ id: c.id, name: c.name, email: c.email, phone: c.phone, notes: c.notes });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Customer name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveCustomer(
        uid,
        { name: form.name, email: form.email, phone: form.phone, notes: form.notes },
        form.id,
      );
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#111820]">Customers</h1>
          <p className="text-sm text-[#52606d] mt-0.5 tabular-nums">
            {customers.length} profiles · {formatMoney(totalLifetime, store.currency)} lifetime spend
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Customer
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#7b8794] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or phone..."
          className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
        />
      </div>

      <div className="bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3 animate-pulse">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-11 bg-[#f0f2f4] rounded" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-[#111820]">
              {customers.length === 0 ? 'No customers added yet' : 'No matching customers'}
            </p>
            <p className="text-xs text-[#52606d]">
              Save customer profiles to attach orders and track loyalty points privately.
            </p>
            {customers.length === 0 && (
              <button
                type="button"
                onClick={openNew}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] rounded-lg cursor-pointer"
              >
                Add First Customer
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e2e6ea] text-xs font-medium text-[#52606d] bg-[#fafbfc]">
                  <th className="py-3 px-4 whitespace-nowrap">Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Contact</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Orders</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Points</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total Spent</th>
                  <th className="py-3 px-4 whitespace-nowrap">Added</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f4] text-sm">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#fafbfc] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#111820]">{c.name}</div>
                      {c.notes && <div className="text-xs text-[#7b8794] truncate max-w-[220px]">{c.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#52606d]">
                      <div>{c.email || 'No email'}</div>
                      <div className="text-[#7b8794]">{c.phone || 'No phone'}</div>
                    </td>
                    <td
                      className="py-3 px-4 text-right text-xs text-[#111820] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {c.orderCount}
                    </td>
                    <td
                      className="py-3 px-4 text-right text-xs text-[#0b5d4f] font-medium tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {c.loyaltyPoints}
                    </td>
                    <td
                      className="py-3 px-4 text-right font-semibold text-[#111820] tabular-nums whitespace-nowrap"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {formatMoney(c.totalSpent, store.currency)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#7b8794] whitespace-nowrap">
                      {formatShortDate(c.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${c.name}`}
                          onClick={() => openEdit(c)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] hover:text-[#111820] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${c.name}`}
                          onClick={() => setConfirmDeleteId(c.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7b8794] hover:bg-[#f6e8e8] hover:text-[#9b2c2c] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#111820]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? 'Edit Customer' : 'Add Customer'}
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white border border-[#e2e6ea] rounded-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#e2e6ea] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111820]">
                {form.id ? 'Edit Customer' : 'New Customer'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close customer form"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label htmlFor="cust-name" className="block text-xs font-medium text-[#52606d] mb-1">
                  Full Name
                </label>
                <input
                  id="cust-name"
                  type="text"
                  required
                  maxLength={LIMITS.CUSTOMER_NAME_MAX}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-email" className="block text-xs font-medium text-[#52606d] mb-1">
                  Email (optional)
                </label>
                <input
                  id="cust-email"
                  type="email"
                  maxLength={LIMITS.EMAIL_MAX}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-phone" className="block text-xs font-medium text-[#52606d] mb-1">
                  Phone (optional)
                </label>
                <input
                  id="cust-phone"
                  type="tel"
                  maxLength={LIMITS.PHONE_MAX}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-notes" className="block text-xs font-medium text-[#52606d] mb-1">
                  Notes (optional)
                </label>
                <textarea
                  id="cust-notes"
                  rows={2}
                  maxLength={LIMITS.CUSTOMER_NOTES_MAX}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Preferences, allergies, or billing info"
                  className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none resize-none"
                />
              </div>
              {error && (
                <p className="text-xs text-[#9b2c2c]" role="alert">
                  {error}
                </p>
              )}
            </div>
            <div className="px-6 py-4 border-t border-[#e2e6ea] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#52606d] hover:bg-[#f0f2f4] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Add Customer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 bg-[#111820]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete customer"
        >
          <div className="w-full max-w-sm bg-white border border-[#e2e6ea] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#111820]">Remove customer?</h2>
            <p className="text-xs text-[#52606d]">
              Past orders attached to this customer remain in your sales ledger.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 text-xs font-medium text-[#52606d] hover:bg-[#f0f2f4] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await removeCustomer(uid, confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-[#9b2c2c] hover:bg-[#7d2222] rounded-lg cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
