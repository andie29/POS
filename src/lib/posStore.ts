import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { STARTER_CATALOG } from './format';
import {
  clampText,
  LIMITS,
  roundMoney,
  sanitizeId,
  sanitizeSku,
  toInt,
  type AccentTone,
  type CurrencyCode,
  type CustomerRecord,
  type DiscountType,
  type OrderLineItem,
  type OrderRecord,
  type PaymentMethod,
  type Product,
  type ProductCategory,
  type StoreSettings,
} from '../types/pos';

function createDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export async function ensureStoreProfile(
  uid: string,
  displayName?: string | null,
): Promise<StoreSettings> {
  const path = `stores/${uid}`;
  const ref = doc(db, 'stores', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as StoreSettings;
    }
    const storeName = clampText(
      displayName ? `${displayName.split(' ')[0]}'s Counter` : 'Counterline Store',
      LIMITS.STORE_NAME_MAX,
    );
    const payload: StoreSettings = {
      ownerId: uid,
      name: storeName || 'Counterline Store',
      address: '',
      phone: '',
      currency: 'USD',
      taxRate: 8.25,
      receiptFooter: 'Thank you for visiting. See you again soon.',
      nextOrderNumber: 1001,
      catalogSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateStoreSettings(
  uid: string,
  updates: {
    name: string;
    address: string;
    phone: string;
    currency: CurrencyCode;
    taxRate: number;
    receiptFooter: string;
  },
): Promise<void> {
  const path = `stores/${uid}`;
  try {
    await updateDoc(doc(db, 'stores', uid), {
      name: clampText(updates.name, LIMITS.STORE_NAME_MAX) || 'Counterline Store',
      address: clampText(updates.address, LIMITS.ADDRESS_MAX),
      phone: clampText(updates.phone, LIMITS.PHONE_MAX),
      currency: updates.currency,
      taxRate: Math.max(0, Math.min(LIMITS.MAX_TAX_RATE, roundMoney(updates.taxRate))),
      receiptFooter: clampText(updates.receiptFooter, LIMITS.FOOTER_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedStarterCatalog(uid: string): Promise<void> {
  const path = `stores/${uid}/products`;
  try {
    const batch = writeBatch(db);
    for (const item of STARTER_CATALOG) {
      const prodRef = doc(db, 'stores', uid, 'products', sanitizeId(item.id));
      batch.set(prodRef, {
        ownerId: uid,
        name: clampText(item.name, LIMITS.PRODUCT_NAME_MAX),
        sku: sanitizeSku(item.sku, item.name),
        category: item.category,
        price: roundMoney(item.price),
        cost: roundMoney(item.cost),
        stock: toInt(item.stock, 0, LIMITS.MAX_STOCK),
        lowStockThreshold: toInt(item.lowStockThreshold, 0, LIMITS.MAX_LOW_STOCK),
        imageUrl: clampText(item.imageUrl, LIMITS.IMAGE_URL_MAX),
        accentTone: item.accentTone,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const storeRef = doc(db, 'stores', uid);
    batch.update(storeRef, {
      catalogSeeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface ProductInput {
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  cost: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string;
  accentTone: AccentTone;
  active: boolean;
}

export async function saveProduct(
  uid: string,
  input: ProductInput,
  existingId?: string,
): Promise<string> {
  const id = existingId ? sanitizeId(existingId) : createDocId('prod');
  const path = `stores/${uid}/products/${id}`;
  const cleanName = clampText(input.name, LIMITS.PRODUCT_NAME_MAX);
  if (!cleanName) throw new Error('Product name is required.');

  const fields = {
    name: cleanName,
    sku: sanitizeSku(input.sku, cleanName),
    category: input.category,
    price: Math.max(0, Math.min(LIMITS.MAX_PRICE, roundMoney(input.price))),
    cost: Math.max(0, Math.min(LIMITS.MAX_PRICE, roundMoney(input.cost))),
    stock: toInt(input.stock, 0, LIMITS.MAX_STOCK),
    lowStockThreshold: toInt(input.lowStockThreshold, 0, LIMITS.MAX_LOW_STOCK),
    imageUrl: clampText(input.imageUrl, LIMITS.IMAGE_URL_MAX),
    accentTone: input.accentTone,
    active: Boolean(input.active),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'stores', uid, 'products', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'stores', uid, 'products', id), {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function adjustProductStock(
  uid: string,
  productId: string,
  nextStock: number,
): Promise<void> {
  const id = sanitizeId(productId);
  const path = `stores/${uid}/products/${id}`;
  try {
    await updateDoc(doc(db, 'stores', uid, 'products', id), {
      stock: toInt(nextStock, 0, LIMITS.MAX_STOCK),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeProduct(uid: string, productId: string): Promise<void> {
  const id = sanitizeId(productId);
  const path = `stores/${uid}/products/${id}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CustomerInput {
  name: string;
  email: string;
  phone: string;
  notes: string;
}

export async function saveCustomer(
  uid: string,
  input: CustomerInput,
  existingId?: string,
): Promise<string> {
  const id = existingId ? sanitizeId(existingId) : createDocId('cust');
  const path = `stores/${uid}/customers/${id}`;
  const cleanName = clampText(input.name, LIMITS.CUSTOMER_NAME_MAX);
  if (!cleanName) throw new Error('Customer name is required.');

  const fields = {
    name: cleanName,
    email: clampText(input.email, LIMITS.EMAIL_MAX),
    phone: clampText(input.phone, LIMITS.PHONE_MAX),
    notes: clampText(input.notes, LIMITS.CUSTOMER_NOTES_MAX),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'stores', uid, 'customers', id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'stores', uid, 'customers', id), {
        ownerId: uid,
        ...fields,
        orderCount: 0,
        totalSpent: 0,
        loyaltyPoints: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCustomer(uid: string, customerId: string): Promise<void> {
  const id = sanitizeId(customerId);
  const path = `stores/${uid}/customers/${id}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'customers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CompleteOrderPayload {
  orderNumber: number;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  amountTendered: number;
  changeGiven: number;
  items: OrderLineItem[];
  customer: CustomerRecord | null;
  note: string;
  products: Product[];
}

export async function completeCheckout(
  uid: string,
  payload: CompleteOrderPayload,
): Promise<OrderRecord> {
  const orderId = createDocId('ord');
  const path = `stores/${uid}/orders/${orderId}`;
  const cleanItems = payload.items.slice(0, LIMITS.MAX_ORDER_ITEMS).map((item) => ({
    productId: sanitizeId(item.productId),
    name: clampText(item.name, LIMITS.PRODUCT_NAME_MAX),
    sku: sanitizeSku(item.sku, item.name),
    unitPrice: roundMoney(item.unitPrice),
    quantity: toInt(item.quantity, 1, 500),
    lineTotal: roundMoney(item.lineTotal),
    modifier: clampText(item.modifier || 'Standard', 40),
  }));

  const itemCount = toInt(
    cleanItems.reduce((sum, item) => sum + item.quantity, 0),
    1,
    500,
  );
  const cleanOrderNum = toInt(payload.orderNumber, 1001, 100000000);
  const customerId = payload.customer ? sanitizeId(payload.customer.id) : '';
  const customerName = payload.customer
    ? clampText(payload.customer.name, LIMITS.CUSTOMER_NAME_MAX)
    : 'Walk-in';

  const orderDoc = {
    ownerId: uid,
    orderNumber: cleanOrderNum,
    status: 'completed' as const,
    paymentMethod: payload.paymentMethod,
    subtotal: roundMoney(payload.subtotal),
    discountAmount: roundMoney(payload.discountAmount),
    taxRate: Math.max(0, Math.min(LIMITS.MAX_TAX_RATE, roundMoney(payload.taxRate))),
    taxAmount: roundMoney(payload.taxAmount),
    total: roundMoney(payload.total),
    amountTendered: roundMoney(payload.amountTendered),
    changeGiven: roundMoney(payload.changeGiven),
    itemCount,
    items: cleanItems,
    customerId,
    customerName,
    note: clampText(payload.note, LIMITS.ORDER_NOTE_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'stores', uid, 'orders', orderId), orderDoc);

    // Advance order counter
    batch.update(doc(db, 'stores', uid), {
      nextOrderNumber: cleanOrderNum + 1,
      updatedAt: serverTimestamp(),
    });

    // Decrement product inventory in aggregate per productId
    const qtyByProduct = new Map<string, number>();
    for (const item of cleanItems) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
    }
    const productMap = new Map(payload.products.map((p) => [p.id, p]));
    qtyByProduct.forEach((qty, prodId) => {
      const prod = productMap.get(prodId);
      if (prod) {
        batch.update(doc(db, 'stores', uid, 'products', sanitizeId(prod.id)), {
          stock: toInt(prod.stock - qty, 0, LIMITS.MAX_STOCK),
          updatedAt: serverTimestamp(),
        });
      }
    });

    // Update customer spend & loyalty stats
    if (payload.customer) {
      const earnedPoints = Math.max(1, Math.floor(payload.total));
      batch.update(doc(db, 'stores', uid, 'customers', sanitizeId(payload.customer.id)), {
        orderCount: toInt(payload.customer.orderCount + 1, 0, 1000000),
        totalSpent: roundMoney(payload.customer.totalSpent + payload.total),
        loyaltyPoints: toInt(payload.customer.loyaltyPoints + earnedPoints, 0, 10000000),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return {
      id: orderId,
      ...orderDoc,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function refundOrder(
  uid: string,
  order: OrderRecord,
  newStatus: 'refunded' | 'voided',
  reasonNote: string,
  restockItems: boolean,
  products: Product[],
  customer: CustomerRecord | null,
): Promise<void> {
  const id = sanitizeId(order.id);
  const path = `stores/${uid}/orders/${id}`;
  try {
    const batch = writeBatch(db);
    const updatedNote = clampText(
      reasonNote
        ? `${order.note ? order.note + ' · ' : ''}${newStatus === 'refunded' ? 'Refund' : 'Void'}: ${reasonNote}`
        : order.note,
      LIMITS.ORDER_NOTE_MAX,
    );
    batch.update(doc(db, 'stores', uid, 'orders', id), {
      status: newStatus,
      note: updatedNote,
      updatedAt: serverTimestamp(),
    });

    if (restockItems) {
      const qtyByProduct = new Map<string, number>();
      for (const item of order.items) {
        qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
      }
      const productMap = new Map(products.map((p) => [p.id, p]));
      qtyByProduct.forEach((qty, prodId) => {
        const prod = productMap.get(prodId);
        if (prod) {
          batch.update(doc(db, 'stores', uid, 'products', sanitizeId(prod.id)), {
            stock: toInt(prod.stock + qty, 0, LIMITS.MAX_STOCK),
            updatedAt: serverTimestamp(),
          });
        }
      });
    }

    if (customer) {
      const deductedPoints = Math.max(1, Math.floor(order.total));
      batch.update(doc(db, 'stores', uid, 'customers', sanitizeId(customer.id)), {
        orderCount: toInt(customer.orderCount - 1, 0, 1000000),
        totalSpent: Math.max(0, roundMoney(customer.totalSpent - order.total)),
        loyaltyPoints: toInt(customer.loyaltyPoints - deductedPoints, 0, 10000000),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function parkHeldOrder(
  uid: string,
  payload: {
    label: string;
    customerId: string;
    customerName: string;
    discountType: DiscountType;
    discountValue: number;
    items: OrderLineItem[];
    note: string;
  },
): Promise<string> {
  const id = createDocId('hold');
  const path = `stores/${uid}/heldOrders/${id}`;
  try {
    await setDoc(doc(db, 'stores', uid, 'heldOrders', id), {
      ownerId: uid,
      label: clampText(payload.label, LIMITS.HELD_LABEL_MAX) || 'Held Order',
      customerId: clampText(payload.customerId, LIMITS.ID_MAX),
      customerName: clampText(payload.customerName, LIMITS.CUSTOMER_NAME_MAX) || 'Walk-in',
      discountType: payload.discountType,
      discountValue: Math.max(0, roundMoney(payload.discountValue)),
      items: payload.items.slice(0, LIMITS.MAX_ORDER_ITEMS).map((i) => ({
        productId: sanitizeId(i.productId),
        name: clampText(i.name, LIMITS.PRODUCT_NAME_MAX),
        sku: sanitizeSku(i.sku, i.name),
        unitPrice: roundMoney(i.unitPrice),
        quantity: toInt(i.quantity, 1, 500),
        lineTotal: roundMoney(i.lineTotal),
        modifier: clampText(i.modifier || 'Standard', 40),
      })),
      note: clampText(payload.note, LIMITS.ORDER_NOTE_MAX),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteHeldOrder(uid: string, heldId: string): Promise<void> {
  const id = sanitizeId(heldId);
  const path = `stores/${uid}/heldOrders/${id}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'heldOrders', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function productsCollectionRef(uid: string) {
  return collection(db, 'stores', uid, 'products');
}

export function ordersCollectionRef(uid: string) {
  return collection(db, 'stores', uid, 'orders');
}

export function customersCollectionRef(uid: string) {
  return collection(db, 'stores', uid, 'customers');
}

export function heldOrdersCollectionRef(uid: string) {
  return collection(db, 'stores', uid, 'heldOrders');
}
