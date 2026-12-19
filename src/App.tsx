import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BarChart3,
  LayoutGrid,
  Menu,
  Package,
  ReceiptText,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CustomersView } from './components/CustomersView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryView } from './components/InventoryView';
import { OrdersView } from './components/OrdersView';
import { RegisterView } from './components/RegisterView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  customersCollectionRef,
  ensureStoreProfile,
  heldOrdersCollectionRef,
  ordersCollectionRef,
  productsCollectionRef,
  seedStarterCatalog,
} from './lib/posStore';
import type {
  AppView,
  CustomerRecord,
  HeldOrderRecord,
  OrderRecord,
  Product,
  StoreSettings,
} from './types/pos';

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'register', label: 'Register', icon: LayoutGrid },
  { id: 'orders', label: 'Orders', icon: ReceiptText },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const VIEW_TITLES: Record<AppView, string> = {
  register: 'Point of Sale Register',
  orders: 'Orders & Receipts',
  inventory: 'Inventory & Catalog',
  customers: 'Customers',
  reports: 'Sales Reports',
  settings: 'Store Settings',
};

function PosShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [heldOrders, setHeldOrders] = useState<HeldOrderRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [view, setView] = useState<AppView>('register');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [storeReady, setStoreReady] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const uid = user?.uid || null;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setStore(null);
        setStoreReady(false);
        setProducts([]);
        setOrders([]);
        setCustomers([]);
        setHeldOrders([]);
        setDataLoading(true);
      }
    });
    return unsubscribe;
  }, []);

  // Ensure store document exists once authenticated
  useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;
    setDataLoading(true);
    ensureStoreProfile(uid, user?.displayName)
      .then((profile) => {
        if (!cancelled) {
          setStore(profile);
          setStoreReady(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, user?.displayName]);

  // Live store settings subscription
  useEffect(() => {
    if (!authReady || !uid || !storeReady) return;
    const storePath = `stores/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'stores', uid),
      (snap) => {
        if (snap.exists()) {
          setStore(snap.data() as StoreSettings);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, storePath),
    );
    return unsubscribe;
  }, [authReady, uid, storeReady]);

  // Live collections (bounded, owner-scoped)
  useEffect(() => {
    if (!authReady || !uid || !storeReady) return;

    const prodPath = `stores/${uid}/products`;
    const ordPath = `stores/${uid}/orders`;
    const custPath = `stores/${uid}/customers`;
    const heldPath = `stores/${uid}/heldOrders`;

    let readyFlags = 0;
    const markReady = () => {
      readyFlags += 1;
      if (readyFlags >= 2) setDataLoading(false);
    };

    const unsubStoreError = (err: unknown, op: OperationType, p: string) => {
      try {
        handleFirestoreError(err, op, p);
      } catch (wrapped) {
        setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    };

    const unsubProducts = onSnapshot(
      query(productsCollectionRef(uid), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setProducts(list);
        markReady();
      },
      (error) => unsubStoreError(error, OperationType.LIST, prodPath),
    );

    const unsubOrders = onSnapshot(
      query(ordersCollectionRef(uid), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
          .sort((a, b) => b.orderNumber - a.orderNumber);
        setOrders(list);
        markReady();
      },
      (error) => unsubStoreError(error, OperationType.LIST, ordPath),
    );

    const unsubCustomers = onSnapshot(
      query(customersCollectionRef(uid), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerRecord, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setCustomers(list);
      },
      (error) => unsubStoreError(error, OperationType.LIST, custPath),
    );

    const unsubHeld = onSnapshot(
      query(heldOrdersCollectionRef(uid), where('ownerId', '==', uid), limit(30)),
      (snap) => {
        setHeldOrders(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HeldOrderRecord, 'id'>) })),
        );
      },
      (error) => unsubStoreError(error, OperationType.LIST, heldPath),
    );

    return () => {
      unsubProducts();
      unsubOrders();
      unsubCustomers();
      unsubHeld();
    };
  }, [authReady, uid, storeReady]);

  if (fatalError) {
    throw fatalError;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f5f6f7] flex items-center justify-center">
        <div className="text-sm text-[#52606d]">Loading Counterline...</div>
      </div>
    );
  }

  if (!user || !uid) {
    return <AuthGate />;
  }

  if (!store) {
    return (
      <div className="min-h-screen bg-[#f5f6f7] flex items-center justify-center">
        <div className="text-sm text-[#52606d]">Preparing your register...</div>
      </div>
    );
  }

  const handleSeedCatalog = async () => {
    await seedStarterCatalog(uid);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const lowStockCount = products.filter(
    (p) => p.active && p.stock <= p.lowStockThreshold,
  ).length;

  const navigate = (next: AppView) => {
    setView(next);
    setMobileNavOpen(false);
  };

  const renderNav = () => (
    <nav className="flex flex-col h-full bg-white border-r border-[#e2e6ea]">
      <div className="h-16 px-5 border-b border-[#e2e6ea] flex items-center justify-between">
        <span
          className="text-lg font-bold tracking-tight text-[#111820] whitespace-nowrap"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Counterline
        </span>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center text-[#52606d] hover:bg-[#f0f2f4] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#e6f2ef] text-[#0b5d4f]'
                  : 'text-[#52606d] hover:bg-[#f5f6f7] hover:text-[#111820]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.id === 'inventory' && lowStockCount > 0 && (
                <span className="text-[11px] font-semibold text-[#b45309] tabular-nums">
                  {lowStockCount}
                </span>
              )}
              {item.id === 'register' && heldOrders.length > 0 && (
                <span className="text-[11px] font-semibold text-[#0b5d4f] tabular-nums">
                  {heldOrders.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="p-4 border-t border-[#e2e6ea]">
        <div className="text-xs font-medium text-[#111820] truncate">{store.name}</div>
        <div className="text-[11px] text-[#7b8794] truncate mt-0.5">{user.email}</div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f5f6f7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-[228px] shrink-0 sticky top-0 h-screen">{renderNav()}</aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-[#111820]/50 flex">
          <div className="w-[240px] h-full">{renderNav()}</div>
          <button
            type="button"
            aria-label="Dismiss navigation"
            className="flex-1"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-[#e2e6ea] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center text-[#111820] hover:bg-[#f0f2f4] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-[#111820] truncate">
              <span className="text-[#7b8794]">{store.name}</span>
              <span className="mx-2 text-[#cbd2d9]">/</span>
              <span>{VIEW_TITLES[view]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {view !== 'register' && (
              <button
                type="button"
                onClick={() => navigate('register')}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0b5d4f] hover:bg-[#08483d] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                New Sale
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {view === 'register' && (
            <RegisterView
              uid={uid}
              store={store}
              products={products}
              customers={customers}
              heldOrders={heldOrders}
              loading={dataLoading}
              onSeedCatalog={handleSeedCatalog}
              onGoToInventory={() => navigate('inventory')}
              onOrderCompleted={() => {}}
            />
          )}
          {view === 'orders' && (
            <OrdersView
              uid={uid}
              store={store}
              orders={orders}
              products={products}
              customers={customers}
              loading={dataLoading}
            />
          )}
          {view === 'inventory' && (
            <InventoryView
              uid={uid}
              store={store}
              products={products}
              loading={dataLoading}
              onSeedCatalog={handleSeedCatalog}
            />
          )}
          {view === 'customers' && (
            <CustomersView
              uid={uid}
              store={store}
              customers={customers}
              loading={dataLoading}
            />
          )}
          {view === 'reports' && (
            <ReportsView store={store} orders={orders} products={products} />
          )}
          {view === 'settings' && (
            <SettingsView
              uid={uid}
              userEmail={user.email}
              store={store}
              onSeedCatalog={handleSeedCatalog}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PosShell />
    </ErrorBoundary>
  );
}
