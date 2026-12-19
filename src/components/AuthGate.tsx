import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { HERO_CAFE_IMAGE } from '../lib/format';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f6f7] flex flex-col">
      <header className="w-full max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8 border-b border-[#e2e6ea]">
        <a
          href="#top"
          className="text-lg font-bold tracking-tight text-[#111820] whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Counterline
        </a>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52606d]">
          <a href="#capabilities" className="hover:text-[#111820] transition-colors whitespace-nowrap shrink-0">
            Register
          </a>
          <a href="#capabilities" className="hover:text-[#111820] transition-colors whitespace-nowrap shrink-0">
            Inventory
          </a>
          <a href="#capabilities" className="hover:text-[#111820] transition-colors whitespace-nowrap shrink-0">
            Customers
          </a>
          <a href="#capabilities" className="hover:text-[#111820] transition-colors whitespace-nowrap shrink-0">
            Reports
          </a>
        </nav>
        <button
          type="button"
          onClick={handleSignIn}
          disabled={loading}
          className="px-4 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? 'Signing in...' : 'Open Register'}
        </button>
      </header>

      <main id="top" className="flex-1 w-full max-w-7xl mx-auto px-6 lg:px-10 py-10 lg:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#0b5d4f] tracking-wide mb-3">
              Point of Sale &amp; Retail Operations
            </p>
            <h1 className="text-4xl lg:text-[46px] font-semibold tracking-tight text-[#111820] leading-[1.08] mb-5">
              Fast checkout built for modern counters.
            </h1>
            <p className="text-[15px] text-[#52606d] leading-relaxed max-w-md mb-8">
              Ring up orders, track live stock counts, park open tabs, print thermal receipts, and
              review daily sales totals — all synced automatically across your store devices.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-[#111820] hover:bg-[#1f2933] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{loading ? 'Connecting Google Account...' : 'Sign in with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <p className="text-xs text-[#9b2c2c] mt-1 max-w-md" role="alert">
                {error}
              </p>
            )}
            <p className="text-xs text-[#7b8794] mt-3">
              Your products, orders, and customer records are isolated to your signed-in account.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="w-full h-[300px] sm:h-[380px] lg:h-full min-h-[380px] rounded-xl overflow-hidden bg-[#e8ecef] border border-[#e2e6ea]">
              {!imgFailed ? (
                <img
                  src={HERO_CAFE_IMAGE}
                  alt="Minimalist specialty coffee counter and modern retail workspace"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#e6f2ef] to-[#e9edf0] p-8 text-center">
                  <span className="text-2xl font-semibold text-[#0b5d4f] mb-1">Counterline</span>
                  <span className="text-sm text-[#52606d]">Retail &amp; Hospitality Register</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <section
          id="capabilities"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mt-14 pt-10 border-t border-[#e2e6ea]"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#111820] mb-1.5">01. Touch &amp; SKU Checkout</h2>
            <p className="text-sm text-[#52606d] leading-relaxed">
              Search by product name or SKU, apply modifiers and discounts, and park held orders.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#111820] mb-1.5">02. Live Stock Deduction</h2>
            <p className="text-sm text-[#52606d] leading-relaxed">
              Inventory updates on every sale and automatically restocks when orders are refunded.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#111820] mb-1.5">03. Thermal Receipts</h2>
            <p className="text-sm text-[#52606d] leading-relaxed">
              Support cash, card, mobile, and split tender with change calculation and print-ready slips.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#111820] mb-1.5">04. Daily Sales Ledger</h2>
            <p className="text-sm text-[#52606d] leading-relaxed">
              Track net sales, tax collected, payment mix, and top sellers with one-click CSV export.
            </p>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-7xl mx-auto px-6 lg:px-10 py-5 border-t border-[#e2e6ea] flex items-center justify-between text-xs text-[#7b8794]">
        <span>Counterline POS</span>
        <span>Cloud-Synced Point of Sale</span>
      </footer>
    </div>
  );
}
