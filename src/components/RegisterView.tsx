import { useMemo, useState } from 'react';
import {
  Clock,
  Minus,
  PackageOpen,
  PauseCircle,
  Plus,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { CheckoutModal } from './CheckoutModal';
import { ProductVisual } from './ProductVisual';
import { ReceiptModal } from './ReceiptModal';
import { formatDateTime, formatMoney, ITEM_MODIFIERS } from '../lib/format';
import { completeCheckout, deleteHeldOrder, parkHeldOrder } from '../lib/posStore';
import {
  LIMITS,
  PRODUCT_CATEGORIES,
  roundMoney,
  type CartItem,
  type CustomerRecord,
  type DiscountType,
  type HeldOrderRecord,
  type OrderLineItem,
  type OrderRecord,
  type PaymentMethod,
  type Product,
  type ProductCategory,
  type StoreSettings,
} from '../types/pos';

interface RegisterViewProps {
  uid: string;
  store: StoreSettings;
  products: Product[];
  customers: CustomerRecord[];
  heldOrders: HeldOrderRecord[];
  loading: boolean;
  onSeedCatalog: () => Promise<void>;
  onGoToInventory: () => void;
  onOrderCompleted: (order: OrderRecord) => void;
}

export function RegisterView({
  uid,
  store,
  products,
  customers,
  heldOrders,
  loading,
  onSeedCatalog,
  onGoToInventory,
  onOrderCompleted,
}: RegisterViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | ProductCategory>('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [discountInput, setDiscountInput] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [showHeldDrawer, setShowHeldDrawer] = useState(false);
  const [holdLabelInput, setHoldLabelInput] = useState('');
  const [showHoldPrompt, setShowHoldPrompt] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<OrderRecord | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [activeModKey, setActiveModKey] = useState<string | null>(null);

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, category, search]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId],
  );

  const subtotal = useMemo(
    () => roundMoney(cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)),
    [cart],
  );

  const discountAmount = useMemo(() => {
    const val = parseFloat(discountInput);
    if (!Number.isFinite(val) || val <= 0) return 0;
    if (discountType === 'percent') {
      const clamped = Math.min(100, val);
      return roundMoney((subtotal * clamped) / 100);
    }
    return roundMoney(Math.min(subtotal, val));
  }, [discountInput, discountType, subtotal]);

  const taxableBase = Math.max(0, roundMoney(subtotal - discountAmount));
  const taxAmount = roundMoney((taxableBase * store.taxRate) / 100);
  const total = roundMoney(taxableBase + taxAmount);
  const totalItemCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const qtyInCartByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
    }
    return map;
  }, [cart]);

  const addToCart = (product: Product) => {
    setActionError(null);
    const currentInCart = qtyInCartByProduct.get(product.id) || 0;
    if (product.stock <= currentInCart) {
      setActionError(`Only ${product.stock} in stock for ${product.name}.`);
      return;
    }

    const key = `${product.id}__Standard`;
    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.key === key);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      if (prev.length >= LIMITS.MAX_ORDER_ITEMS) {
        setActionError(`Maximum ${LIMITS.MAX_ORDER_ITEMS} distinct lines per ticket.`);
        return prev;
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          sku: product.sku,
          unitPrice: product.price,
          quantity: 1,
          modifier: 'Standard',
          imageUrl: product.imageUrl,
          accentTone: product.accentTone,
        },
      ];
    });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      const exactSku = activeProducts.find(
        (p) => p.sku.toLowerCase() === search.trim().toLowerCase(),
      );
      if (exactSku) {
        addToCart(exactSku);
        setSearch('');
      } else if (filteredProducts.length === 1) {
        addToCart(filteredProducts[0]);
        setSearch('');
      }
    }
  };

  const updateCartQty = (key: string, delta: number) => {
    setActionError(null);
    setCart((prev) => {
      const target = prev.find((i) => i.key === key);
      if (!target) return prev;
      if (delta > 0) {
        const prod = products.find((p) => p.id === target.productId);
        const totalForProd = prev
          .filter((i) => i.productId === target.productId)
          .reduce((s, i) => s + i.quantity, 0);
        if (prod && totalForProd + delta > prod.stock) {
          setActionError(`Only ${prod.stock} in stock for ${prod.name}.`);
          return prev;
        }
      }
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((i) => i.key !== key);
      }
      return prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i));
    });
  };

  const updateModifier = (key: string, modifier: string) => {
    setCart((prev) => {
      const target = prev.find((i) => i.key === key);
      if (!target) return prev;
      const nextKey = `${target.productId}__${modifier}`;
      if (nextKey === key) return prev;
      const duplicate = prev.find((i) => i.key === nextKey);
      if (duplicate) {
        return prev
          .filter((i) => i.key !== key)
          .map((i) =>
            i.key === nextKey ? { ...i, quantity: i.quantity + target.quantity } : i,
          );
      }
      return prev.map((i) => (i.key === key ? { ...i, key: nextKey, modifier } : i));
    });
    setActiveModKey(null);
  };

  const clearCart = () => {
    setCart([]);
    setSelectedCustomerId('');
    setDiscountInput('');
    setDiscountOpen(false);
    setOrderNote('');
    setActionError(null);
  };

  const handleParkOrder = async () => {
    if (cart.length === 0) return;
    const label = holdLabelInput.trim() || `Ticket ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const lineItems: OrderLineItem[] = cart.map((item) => ({
      productId: item.productId,
      name: item.name,
      sku: item.sku,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: roundMoney(item.unitPrice * item.quantity),
      modifier: item.modifier,
    }));
    await parkHeldOrder(uid, {
      label,
      customerId: selectedCustomer?.id || '',
      customerName: selectedCustomer?.name || 'Walk-in',
      discountType,
      discountValue: parseFloat(discountInput) || 0,
      items: lineItems,
      note: orderNote,
    });
    setHoldLabelInput('');
    setShowHoldPrompt(false);
    clearCart();
  };

  const handleResumeHeld = async (held: HeldOrderRecord) => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const restored: CartItem[] = held.items.map((item) => {
      const prod = productMap.get(item.productId);
      return {
        key: `${item.productId}__${item.modifier || 'Standard'}`,
        productId: item.productId,
        name: item.name,
        sku: item.sku,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        modifier: item.modifier || 'Standard',
        imageUrl: prod?.imageUrl || '',
        accentTone: prod?.accentTone || 'stone',
      };
    });
    setCart(restored);
    setSelectedCustomerId(held.customerId || '');
    setDiscountType(held.discountType);
    setDiscountInput(held.discountValue > 0 ? String(held.discountValue) : '');
    setDiscountOpen(held.discountValue > 0);
    setOrderNote(held.note || '');
    setShowHeldDrawer(false);
    await deleteHeldOrder(uid, held.id);
  };

  const handleCompletePayment = async (
    paymentMethod: PaymentMethod,
    amountTendered: number,
    changeGiven: number,
  ) => {
    const lineItems: OrderLineItem[] = cart.map((item) => ({
      productId: item.productId,
      name: item.name,
      sku: item.sku,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: roundMoney(item.unitPrice * item.quantity),
      modifier: item.modifier,
    }));

    const created = await completeCheckout(uid, {
      orderNumber: store.nextOrderNumber,
      paymentMethod,
      subtotal,
      discountAmount,
      taxRate: store.taxRate,
      taxAmount,
      total,
      amountTendered,
      changeGiven,
      items: lineItems,
      customer: selectedCustomer,
      note: orderNote,
      products,
    });

    setCheckoutOpen(false);
    setMobileCartOpen(false);
    clearCart();
    setCompletedReceipt(created);
    onOrderCompleted(created);
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedCatalog();
    } finally {
      setSeeding(false);
    }
  };

  const renderTicket = () => (
    <div className="flex flex-col h-full bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
      <div className="px-4 py-3.5 border-b border-[#e2e6ea] flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#111820]">Current Ticket</h2>
          <p className="text-xs text-[#7b8794] tabular-nums">
            Order #{store.nextOrderNumber} · {totalItemCount}{' '}
            {totalItemCount === 1 ? 'item' : 'items'}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {cart.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setShowHoldPrompt(true)}
                title="Park order"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#52606d] hover:text-[#111820] hover:bg-[#f0f2f4] rounded-lg transition-colors cursor-pointer"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                Hold
              </button>
              <button
                type="button"
                onClick={clearCart}
                title="Clear ticket"
                aria-label="Clear ticket"
                className="w-8 h-8 flex items-center justify-center text-[#7b8794] hover:text-[#9b2c2c] hover:bg-[#f6e8e8] rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setMobileCartOpen(false)}
            aria-label="Close ticket"
            className="lg:hidden w-8 h-8 flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Customer selector */}
      <div className="px-4 py-2.5 border-b border-[#e2e6ea] bg-[#fafbfc]">
        <div className="flex items-center gap-2">
          <UserRound className="w-4 h-4 text-[#7b8794] shrink-0" />
          <select
            aria-label="Attach customer"
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            className="w-full text-xs font-medium text-[#111820] bg-transparent focus:outline-none cursor-pointer"
          >
            <option value="">Walk-in customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.loyaltyPoints} pts)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Hold prompt inline */}
      {showHoldPrompt && (
        <div className="px-4 py-3 border-b border-[#e2e6ea] bg-[#f5f6f7] flex items-center gap-2">
          <input
            type="text"
            maxLength={LIMITS.HELD_LABEL_MAX}
            value={holdLabelInput}
            onChange={(e) => setHoldLabelInput(e.target.value)}
            placeholder="Label (e.g. Table 4, Maya)"
            className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#cbd2d9] rounded-md focus:border-[#0b5d4f] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleParkOrder}
            className="px-3 py-1.5 text-xs font-medium text-white bg-[#111820] hover:bg-[#1f2933] rounded-md whitespace-nowrap cursor-pointer"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setShowHoldPrompt(false)}
            className="px-2 py-1.5 text-xs text-[#52606d] hover:text-[#111820] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Line items */}
      <div className="flex-1 overflow-y-auto px-4 py-3 divide-y divide-[#f0f2f4]">
        {cart.length === 0 ? (
          <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center px-4">
            <ShoppingBag className="w-7 h-7 text-[#cbd2d9] mb-2.5" />
            <p className="text-sm font-medium text-[#52606d]">Ticket is empty</p>
            <p className="text-xs text-[#7b8794] mt-1">Tap any item to start ringing up an order.</p>
          </div>
        ) : (
          cart.map((item) => (
            <div key={item.key} className="py-3 first:pt-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-[#111820] truncate">{item.name}</div>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-[#7b8794] tabular-nums">
                    <span>{formatMoney(item.unitPrice, store.currency)}</span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setActiveModKey(activeModKey === item.key ? null : item.key)}
                      className="text-[#0b5d4f] hover:underline cursor-pointer"
                    >
                      {item.modifier}
                    </button>
                  </div>
                </div>
                <div
                  className="text-sm font-semibold text-[#111820] tabular-nums shrink-0"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {formatMoney(item.unitPrice * item.quantity, store.currency)}
                </div>
              </div>

              {activeModKey === item.key && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {ITEM_MODIFIERS.map((mod) => (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => updateModifier(item.key, mod)}
                      className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                        item.modifier === mod
                          ? 'bg-[#0b5d4f] text-white border-[#0b5d4f]'
                          : 'bg-white text-[#52606d] border-[#e2e6ea] hover:border-[#0b5d4f]'
                      }`}
                    >
                      {mod}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between mt-2.5">
                <div className="inline-flex items-center border border-[#e2e6ea] rounded-lg overflow-hidden">
                  <button
                    type="button"
                    aria-label={`Decrease quantity for ${item.name}`}
                    onClick={() => updateCartQty(item.key, -1)}
                    className="w-8 h-7 flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] hover:text-[#111820] transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span
                    className="w-9 text-center text-xs font-semibold text-[#111820] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase quantity for ${item.name}`}
                    onClick={() => updateCartQty(item.key, 1)}
                    className="w-8 h-7 flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] hover:text-[#111820] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="text-[11px] text-[#7b8794]" style={{ fontFamily: 'var(--font-mono)' }}>
                  {item.sku}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Discount & totals */}
      <div className="px-4 py-4 border-t border-[#e2e6ea] bg-[#fafbfc] space-y-3">
        {actionError && (
          <p className="text-xs text-[#9b2c2c]" role="alert">
            {actionError}
          </p>
        )}

        <div>
          <button
            type="button"
            onClick={() => setDiscountOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52606d] hover:text-[#111820] transition-colors cursor-pointer"
          >
            <Tag className="w-3.5 h-3.5" />
            {discountOpen ? 'Hide Discount' : discountAmount > 0 ? 'Edit Discount' : 'Add Discount'}
          </button>

          {discountOpen && (
            <div className="mt-2 flex items-center gap-2">
              <div className="inline-flex bg-[#e8ecef] p-0.5 rounded-md shrink-0">
                <button
                  type="button"
                  onClick={() => setDiscountType('percent')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    discountType === 'percent'
                      ? 'bg-white text-[#111820]'
                      : 'text-[#52606d]'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('fixed')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    discountType === 'fixed' ? 'bg-white text-[#111820]' : 'text-[#52606d]'
                  }`}
                >
                  {store.currency}
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                placeholder={discountType === 'percent' ? '10' : '5.00'}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-[#cbd2d9] rounded-md tabular-nums focus:border-[#0b5d4f] focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="space-y-1.5 text-xs pt-1">
          <div className="flex justify-between text-[#52606d]">
            <span>Subtotal</span>
            <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
              {formatMoney(subtotal, store.currency)}
            </span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-[#0b5d4f]">
              <span>Discount</span>
              <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                -{formatMoney(discountAmount, store.currency)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-[#52606d]">
            <span>Tax ({store.taxRate}%)</span>
            <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
              {formatMoney(taxAmount, store.currency)}
            </span>
          </div>
          <div className="flex justify-between items-baseline pt-2 border-t border-[#e2e6ea]">
            <span className="text-sm font-semibold text-[#111820]">Total</span>
            <span
              className="text-xl font-semibold text-[#111820] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {formatMoney(total, store.currency)}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={cart.length === 0}
          onClick={() => setCheckoutOpen(true)}
          className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0b5d4f] hover:bg-[#08483d] disabled:bg-[#cbd2d9] disabled:text-[#52606d] rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
        >
          {cart.length === 0 ? 'Add Items to Charge' : `Charge ${formatMoney(total, store.currency)}`}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-5 h-full min-h-[calc(100vh-8.5rem)]">
      {/* Left: Catalog */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7b8794] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search items or scan SKU..."
              aria-label="Search products or scan SKU"
              className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-[#e2e6ea] rounded-lg focus:border-[#0b5d4f] focus:outline-none"
            />
          </div>
          {heldOrders.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHeldDrawer(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#111820] bg-white border border-[#e2e6ea] hover:bg-[#f0f2f4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Clock className="w-4 h-4 text-[#0b5d4f]" />
              <span>Held Orders ({heldOrders.length})</span>
            </button>
          )}
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#e9edf0] rounded-lg overflow-x-auto mb-5 w-full sm:w-fit max-w-full">
          {(['All', ...PRODUCT_CATEGORIES] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#111820] shadow-xs'
                    : 'text-[#52606d] hover:text-[#111820]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="bg-white border border-[#e2e6ea] rounded-[10px] overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-[#eceff1]" />
                <div className="p-3.5 space-y-2">
                  <div className="h-3.5 bg-[#eceff1] rounded w-3/4" />
                  <div className="h-3 bg-[#eceff1] rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : activeProducts.length === 0 ? (
          <div className="flex-1 bg-white border border-[#e2e6ea] rounded-xl flex flex-col items-center justify-center p-10 text-center min-h-[360px]">
            <PackageOpen className="w-8 h-8 text-[#0b5d4f] mb-3" />
            <h2 className="text-lg font-semibold text-[#111820] mb-1.5">Your catalog is empty</h2>
            <p className="text-sm text-[#52606d] max-w-md mb-6">
              Load our curated 10-item café and retail starter menu to test checkout immediately, or
              add your own products manually.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {!store.catalogSeeded && (
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {seeding ? 'Loading Menu...' : 'Load Sample Menu'}
                </button>
              )}
              <button
                type="button"
                onClick={onGoToInventory}
                className="px-5 py-2.5 text-sm font-medium text-[#111820] bg-[#f0f2f4] hover:bg-[#e2e6ea] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Add Custom Product
              </button>
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#e2e6ea] rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-[#111820]">No matching items found</p>
            <p className="text-xs text-[#52606d] mt-1">Try another search term or switch categories.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 pb-20 lg:pb-6">
            {filteredProducts.map((product) => {
              const inCart = qtyInCartByProduct.get(product.id) || 0;
              const outOfStock = product.stock <= 0;
              const lowStock = product.stock > 0 && product.stock <= product.lowStockThreshold;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`group text-left bg-white border rounded-[10px] overflow-hidden flex flex-col transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                    inCart > 0
                      ? 'border-[#0b5d4f] ring-1 ring-[#0b5d4f]'
                      : 'border-[#e2e6ea] hover:border-[#9aa5b1]'
                  }`}
                >
                  <ProductVisual
                    name={product.name}
                    imageUrl={product.imageUrl}
                    category={product.category}
                    accentTone={product.accentTone}
                  />
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-[#111820] leading-snug line-clamp-2">
                        {product.name}
                      </div>
                      <div className="text-xs text-[#7b8794] mt-1 flex items-center gap-1.5 tabular-nums">
                        <span style={{ fontFamily: 'var(--font-mono)' }}>{product.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span className={outOfStock ? 'text-[#9b2c2c] font-medium' : lowStock ? 'text-[#b45309]' : ''}>
                          {outOfStock ? 'Sold out' : `${product.stock} left`}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className="text-sm font-semibold text-[#111820] tabular-nums"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {formatMoney(product.price, store.currency)}
                      </span>
                      {inCart > 0 && (
                        <span className="text-xs font-semibold text-[#0b5d4f] tabular-nums">
                          {inCart} in cart
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Right Ticket */}
      <aside className="hidden lg:block w-[360px] xl:w-[390px] shrink-0 lg:sticky lg:top-[5rem] lg:h-[calc(100vh-6.5rem)]">
        {renderTicket()}
      </aside>

      {/* Mobile Floating Cart Bar */}
      <div className="lg:hidden fixed bottom-3 left-4 right-4 z-30">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="w-full py-3 px-4 bg-[#111820] text-white rounded-xl flex items-center justify-between shadow-lg cursor-pointer"
        >
          <span className="text-sm font-medium tabular-nums">
            Ticket · {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
          </span>
          <span className="text-sm font-semibold tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
            {formatMoney(total, store.currency)}
          </span>
        </button>
      </div>

      {/* Mobile Cart Sheet */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-[#111820]/50 flex flex-col justify-end">
          <div className="h-[85vh] p-3">{renderTicket()}</div>
        </div>
      )}

      {/* Held Orders Drawer */}
      {showHeldDrawer && (
        <div
          className="fixed inset-0 z-50 bg-[#111820]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Held Orders"
        >
          <div className="w-full max-w-md bg-white border border-[#e2e6ea] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e6ea] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111820]">Held Orders</h2>
              <button
                type="button"
                onClick={() => setShowHeldDrawer(false)}
                aria-label="Close held orders"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-[#e2e6ea] max-h-[60vh] overflow-y-auto">
              {heldOrders.map((held) => {
                const heldTotal = held.items.reduce((s, i) => s + i.lineTotal, 0);
                return (
                  <div key={held.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#111820] truncate">{held.label}</div>
                      <div className="text-xs text-[#7b8794] mt-0.5 tabular-nums">
                        {held.customerName} · {held.items.reduce((s, i) => s + i.quantity, 0)} items ·{' '}
                        {formatDateTime(held.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-xs font-semibold text-[#111820] tabular-nums"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {formatMoney(heldTotal, store.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleResumeHeld(held)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] rounded-md cursor-pointer"
                      >
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHeldOrder(uid, held.id)}
                        aria-label={`Delete held order ${held.label}`}
                        className="w-8 h-8 flex items-center justify-center text-[#7b8794] hover:text-[#9b2c2c] rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <CheckoutModal
          total={total}
          subtotal={subtotal}
          discountAmount={discountAmount}
          taxAmount={taxAmount}
          taxRate={store.taxRate}
          itemCount={totalItemCount}
          currency={store.currency}
          customer={selectedCustomer}
          note={orderNote}
          onNoteChange={setOrderNote}
          onCancel={() => setCheckoutOpen(false)}
          onConfirm={handleCompletePayment}
        />
      )}

      {/* Completed Receipt Modal */}
      {completedReceipt && (
        <ReceiptModal
          order={completedReceipt}
          store={store}
          isNewSale
          onClose={() => setCompletedReceipt(null)}
        />
      )}
    </div>
  );
}
