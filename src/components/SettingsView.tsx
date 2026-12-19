import { useState } from 'react';
import { Check, LogOut } from 'lucide-react';
import { updateStoreSettings } from '../lib/posStore';
import { CURRENCIES, LIMITS, type CurrencyCode, type StoreSettings } from '../types/pos';

interface SettingsViewProps {
  uid: string;
  userEmail: string | null;
  store: StoreSettings;
  onSeedCatalog: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({ uid, userEmail, store, onSeedCatalog, onSignOut }: SettingsViewProps) {
  const [name, setName] = useState(store.name);
  const [address, setAddress] = useState(store.address);
  const [phone, setPhone] = useState(store.phone);
  const [currency, setCurrency] = useState<CurrencyCode>(store.currency);
  const [taxRate, setTaxRate] = useState(String(store.taxRate));
  const [receiptFooter, setReceiptFooter] = useState(store.receiptFooter);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    setError(null);
    try {
      await updateStoreSettings(uid, {
        name,
        address,
        phone,
        currency,
        taxRate: parseFloat(taxRate) || 0,
        receiptFooter,
      });
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update store settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedCatalog();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#111820]">Store Settings</h1>
        <p className="text-sm text-[#52606d] mt-0.5">
          Configure receipt branding, tax rates, and currency formatting
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="store-name" className="block text-xs font-medium text-[#52606d] mb-1">
                Store Name
              </label>
              <input
                id="store-name"
                type="text"
                required
                maxLength={LIMITS.STORE_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="store-phone" className="block text-xs font-medium text-[#52606d] mb-1">
                Phone Number
              </label>
              <input
                id="store-phone"
                type="text"
                maxLength={LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 234-5678"
                className="w-full px-3.5 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="store-currency" className="block text-xs font-medium text-[#52606d] mb-1">
                Currency
              </label>
              <select
                id="store-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="store-address" className="block text-xs font-medium text-[#52606d] mb-1">
                Store Address
              </label>
              <input
                id="store-address"
                type="text"
                maxLength={LIMITS.ADDRESS_MAX}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="142 Market Street, Suite 4"
                className="w-full px-3.5 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="store-tax" className="block text-xs font-medium text-[#52606d] mb-1">
                Sales Tax Rate (%)
              </label>
              <input
                id="store-tax"
                type="number"
                step="0.01"
                min="0"
                max={LIMITS.MAX_TAX_RATE}
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e2e6ea] rounded-lg tabular-nums focus:border-[#0b5d4f] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52606d] mb-1">
                Next Order Number
              </label>
              <div
                className="w-full px-3.5 py-2 text-sm bg-[#f5f6f7] border border-[#e2e6ea] rounded-lg text-[#52606d] tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                #{store.nextOrderNumber}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="store-footer" className="block text-xs font-medium text-[#52606d] mb-1">
                Receipt Footer Message
              </label>
              <input
                id="store-footer"
                type="text"
                maxLength={LIMITS.FOOTER_MAX}
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#9b2c2c]" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#e2e6ea] bg-[#fafbfc] flex items-center justify-between gap-3">
          <div className="text-xs text-[#0b5d4f] font-medium flex items-center gap-1.5">
            {savedBanner && (
              <>
                <Check className="w-3.5 h-3.5" />
                Settings saved
              </>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {!store.catalogSeeded && (
        <div className="bg-white border border-[#e2e6ea] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111820]">Starter Sample Menu</h2>
            <p className="text-xs text-[#52606d] mt-1">
              Populate 10 café and retail items with stock counts and pricing (runs once).
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="px-4 py-2 text-xs font-medium text-[#111820] bg-[#f0f2f4] hover:bg-[#e2e6ea] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {seeding ? 'Loading...' : 'Load Sample Menu'}
          </button>
        </div>
      )}

      <div className="bg-white border border-[#e2e6ea] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#111820]">Account</h2>
          <p className="text-xs text-[#52606d] mt-1">{userEmail || 'Signed in with Google'}</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#9b2c2c] bg-[#f6e8e8] hover:bg-[#eed6d6] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
