export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'KES' | 'CAD' | 'AUD' | 'JPY';

export type ProductCategory = 'Coffee' | 'Tea & Cold' | 'Bakery' | 'Kitchen' | 'Retail';

export type AccentTone = 'slate' | 'teal' | 'amber' | 'stone' | 'pine';

export type PaymentMethod = 'cash' | 'card' | 'mobile' | 'split';

export type OrderStatus = 'completed' | 'refunded' | 'voided';

export type DiscountType = 'percent' | 'fixed';

export type AppView = 'register' | 'orders' | 'inventory' | 'customers' | 'reports' | 'settings';

export const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'KES', 'CAD', 'AUD', 'JPY'];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Coffee',
  'Tea & Cold',
  'Bakery',
  'Kitchen',
  'Retail',
];

export const ACCENT_TONES: AccentTone[] = ['slate', 'teal', 'amber', 'stone', 'pine'];

export const LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SKU_MIN: 1,
  SKU_MAX: 32,
  SKU_PATTERN: /^[a-zA-Z0-9_-]+$/,
  STORE_NAME_MAX: 80,
  ADDRESS_MAX: 160,
  PHONE_MAX: 40,
  FOOTER_MAX: 160,
  PRODUCT_NAME_MAX: 80,
  IMAGE_URL_MAX: 200,
  CUSTOMER_NAME_MAX: 80,
  EMAIL_MAX: 120,
  CUSTOMER_NOTES_MAX: 240,
  ORDER_NOTE_MAX: 200,
  HELD_LABEL_MAX: 60,
  MAX_ORDER_ITEMS: 30,
  MAX_TAX_RATE: 30,
  MAX_PRICE: 100000,
  MAX_STOCK: 1000000,
  MAX_LOW_STOCK: 10000,
} as const;

export interface StoreSettings {
  ownerId: string;
  name: string;
  address: string;
  phone: string;
  currency: CurrencyCode;
  taxRate: number;
  receiptFooter: string;
  nextOrderNumber: number;
  catalogSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  ownerId: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  modifier: string;
}

export interface OrderRecord {
  id: string;
  ownerId: string;
  orderNumber: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  amountTendered: number;
  changeGiven: number;
  itemCount: number;
  items: OrderLineItem[];
  customerId: string;
  customerName: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerRecord {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
  orderCount: number;
  totalSpent: number;
  loyaltyPoints: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HeldOrderRecord {
  id: string;
  ownerId: string;
  label: string;
  customerId: string;
  customerName: string;
  discountType: DiscountType;
  discountValue: number;
  items: OrderLineItem[];
  note: string;
  createdAt?: unknown;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  modifier: string;
  imageUrl: string;
  accentTone: AccentTone;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, LIMITS.ID_MAX);
  return cleaned || `id_${Date.now()}`;
}

export function sanitizeSku(raw: string, fallbackName: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, LIMITS.SKU_MAX);
  if (cleaned.length >= LIMITS.SKU_MIN) return cleaned;
  const prefix = fallbackName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'ITEM';
  return `${prefix}-${Math.floor(100 + Math.random() * 899)}`;
}

export function clampText(raw: string, maxLen: number): string {
  return raw.trim().slice(0, maxLen);
}

export function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}

export function toInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}
