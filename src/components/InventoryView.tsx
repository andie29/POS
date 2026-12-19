import { useMemo, useState } from 'react';
import { Download, Minus, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { ProductVisual } from './ProductVisual';
import { downloadCsv, formatMoney } from '../lib/format';
import { adjustProductStock, removeProduct, saveProduct } from '../lib/posStore';
import {
  ACCENT_TONES,
  LIMITS,
  PRODUCT_CATEGORIES,
  type AccentTone,
  type Product,
  type ProductCategory,
  type StoreSettings,
} from '../types/pos';

interface InventoryViewProps {
  uid: string;
  store: StoreSettings;
  products: Product[];
  loading: boolean;
  onSeedCatalog: () => Promise<void>;
}

interface FormState {
  id?: string;
  name: string;
  sku: string;
  category: ProductCategory;
  price: string;
  cost: string;
  stock: string;
  lowStockThreshold: string;
  imageUrl: string;
  accentTone: AccentTone;
  active: boolean;
}

const EMPTY_FORM: FormState = {
  name: '',
  sku: '',
  category: 'Coffee',
  price: '4.50',
  cost: '1.25',
  stock: '25',
  lowStockThreshold: '5',
  imageUrl: '',
  accentTone: 'teal',
  active: true,
};

export function InventoryView({ uid, store, products, loading, onSeedCatalog }: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProductCategory>('All');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= p.lowStockThreshold)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, stockFilter]);

  const lowCount = useMemo(
    () => products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length,
    [products],
  );
  const outCount = useMemo(() => products.filter((p) => p.stock === 0).length, [products]);

  const openNew = () => {
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setForm({
      id: p.id,
      name: p.name,
      sku: p.sku,
      category: p.category,
      price: String(p.price),
      cost: String(p.cost),
      stock: String(p.stock),
      lowStockThreshold: String(p.lowStockThreshold),
      imageUrl: p.imageUrl,
      accentTone: p.accentTone,
      active: p.active,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Product name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await saveProduct(
        uid,
        {
          name: form.name,
          sku: form.sku,
          category: form.category,
          price: parseFloat(form.price) || 0,
          cost: parseFloat(form.cost) || 0,
          stock: parseInt(form.stock, 10) || 0,
          lowStockThreshold: parseInt(form.lowStockThreshold, 10) || 0,
          imageUrl: form.imageUrl,
          accentTone: form.accentTone,
          active: form.active,
        },
        form.id,
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'counterline-inventory.csv',
      ['SKU', 'Name', 'Category', 'Price', 'Cost', 'Stock', 'Low Threshold', 'Active'],
      filtered.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.price.toFixed(2),
        p.cost.toFixed(2),
        p.stock,
        p.lowStockThreshold,
        p.active ? 'Yes' : 'No',
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#111820]">Inventory &amp; Catalog</h1>
          <p className="text-sm text-[#52606d] mt-0.5 tabular-nums">
            {products.length} products · {lowCount} low stock · {outCount} sold out
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111820] bg-white border border-[#e2e6ea] hover:bg-[#f0f2f4] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Product
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7b8794] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#e9edf0] rounded-lg w-fit">
          {(
            [
              { id: 'all', label: 'All Stock' },
              { id: 'low', label: 'Low Stock' },
              { id: 'out', label: 'Sold Out' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStockFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                stockFilter === f.id ? 'bg-white text-[#111820]' : 'text-[#52606d] hover:text-[#111820]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | ProductCategory)}
          className="px-3 py-2 text-xs font-medium text-[#111820] bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none cursor-pointer"
        >
          <option value="All">All Categories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 bg-[#f0f2f4] rounded" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div>
              <p className="text-sm font-medium text-[#111820]">No products in inventory</p>
              <p className="text-xs text-[#52606d] mt-1">
                Create your first product or load the starter café catalog.
              </p>
            </div>
            <div className="flex justify-center gap-3">
              {!store.catalogSeeded && (
                <button
                  type="button"
                  onClick={onSeedCatalog}
                  className="px-4 py-2 text-xs font-medium text-[#111820] bg-[#f0f2f4] hover:bg-[#e2e6ea] rounded-lg cursor-pointer"
                >
                  Load Sample Menu
                </button>
              )}
              <button
                type="button"
                onClick={openNew}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] rounded-lg cursor-pointer"
              >
                Add First Product
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e2e6ea] text-xs font-medium text-[#52606d] bg-[#fafbfc]">
                  <th className="py-3 px-4 whitespace-nowrap">Product</th>
                  <th className="py-3 px-4 whitespace-nowrap">SKU</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Price</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Cost</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Margin</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Stock</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f4] text-sm">
                {filtered.map((p) => {
                  const margin = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0;
                  const out = p.stock === 0;
                  const low = p.stock > 0 && p.stock <= p.lowStockThreshold;
                  return (
                    <tr key={p.id} className="hover:bg-[#fafbfc] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <ProductVisual
                            name={p.name}
                            imageUrl={p.imageUrl}
                            category={p.category}
                            accentTone={p.accentTone}
                            size="thumb"
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-[#111820] truncate">{p.name}</div>
                            {!p.active && <div className="text-[11px] text-[#7b8794]">Hidden on register</div>}
                          </div>
                        </div>
                      </td>
                      <td
                        className="py-3 px-4 text-xs text-[#52606d] whitespace-nowrap"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {p.sku}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#52606d] whitespace-nowrap">{p.category}</td>
                      <td
                        className="py-3 px-4 text-right font-medium text-[#111820] tabular-nums whitespace-nowrap"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {formatMoney(p.price, store.currency)}
                      </td>
                      <td
                        className="py-3 px-4 text-right text-xs text-[#52606d] tabular-nums whitespace-nowrap"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {formatMoney(p.cost, store.currency)}
                      </td>
                      <td
                        className="py-3 px-4 text-right text-xs text-[#52606d] tabular-nums whitespace-nowrap"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {margin.toFixed(0)}%
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Decrease stock for ${p.name}`}
                            onClick={() => adjustProductStock(uid, p.id, Math.max(0, p.stock - 1))}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#52606d] hover:bg-[#e9edf0] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`min-w-[2.5rem] text-xs font-semibold tabular-nums ${
                              out ? 'text-[#9b2c2c]' : low ? 'text-[#b45309]' : 'text-[#111820]'
                            }`}
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {p.stock}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase stock for ${p.name}`}
                            onClick={() => adjustProductStock(uid, p.id, p.stock + 1)}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#52606d] hover:bg-[#e9edf0] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${p.name}`}
                            onClick={() => openEdit(p)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] hover:text-[#111820] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${p.name}`}
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7b8794] hover:bg-[#f6e8e8] hover:text-[#9b2c2c] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#111820]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? 'Edit Product' : 'Add Product'}
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-white border border-[#e2e6ea] rounded-xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="px-6 py-4 border-b border-[#e2e6ea] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111820]">
                {form.id ? 'Edit Product' : 'New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close product form"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="prod-name" className="block text-xs font-medium text-[#52606d] mb-1">
                    Product Name
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    maxLength={LIMITS.PRODUCT_NAME_MAX}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Pour-Over Filter Coffee"
                    className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prod-sku" className="block text-xs font-medium text-[#52606d] mb-1">
                    SKU / Barcode
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    maxLength={LIMITS.SKU_MAX}
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="Auto-generated if blank"
                    className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  />
                </div>
                <div>
                  <label htmlFor="prod-cat" className="block text-xs font-medium text-[#52606d] mb-1">
                    Category
                  </label>
                  <select
                    id="prod-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="prod-price" className="block text-xs font-medium text-[#52606d] mb-1">
                    Retail Price ({store.currency})
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg tabular-nums focus:border-[#0b5d4f] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prod-cost" className="block text-xs font-medium text-[#52606d] mb-1">
                    Unit Cost ({store.currency})
                  </label>
                  <input
                    id="prod-cost"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.cost}
                    onChange={(e) => setForm({ ...form, cost: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg tabular-nums focus:border-[#0b5d4f] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prod-stock" className="block text-xs font-medium text-[#52606d] mb-1">
                    Stock on Hand
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    step="1"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg tabular-nums focus:border-[#0b5d4f] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prod-low" className="block text-xs font-medium text-[#52606d] mb-1">
                    Low Stock Alert At
                  </label>
                  <input
                    id="prod-low"
                    type="number"
                    step="1"
                    min="0"
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#e2e6ea] rounded-lg tabular-nums focus:border-[#0b5d4f] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prod-tone" className="block text-xs font-medium text-[#52606d] mb-1">
                    Tile Color Tone
                  </label>
                  <select
                    id="prod-tone"
                    value={form.accentTone}
                    onChange={(e) => setForm({ ...form, accentTone: e.target.value as AccentTone })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#e2e6ea] rounded-lg capitalize focus:border-[#0b5d4f] focus:outline-none"
                  >
                    {ACCENT_TONES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#111820] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm({ ...form, active: e.target.checked })}
                      className="rounded accent-[#0b5d4f]"
                    />
                    Visible on Register
                  </label>
                </div>
              </div>
              {formError && (
                <p className="text-xs text-[#9b2c2c]" role="alert">
                  {formError}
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
                {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete confirm */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 bg-[#111820]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete product"
        >
          <div className="w-full max-w-sm bg-white border border-[#e2e6ea] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#111820]">Delete product?</h2>
            <p className="text-xs text-[#52606d] leading-relaxed">
              This removes the item from your active catalog. Past orders containing this item keep
              their historical receipt snapshot.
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
                  await removeProduct(uid, confirmDeleteId);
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
