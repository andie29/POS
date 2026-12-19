import type { AccentTone, CurrencyCode, ProductCategory } from '../types/pos';

export const HERO_CAFE_IMAGE = '/src/assets/images/pos_cafe_hero_1797678649148.jpg';

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  KES: 'en-KE',
  CAD: 'en-CA',
  AUD: 'en-AU',
  JPY: 'ja-JP',
};

export function formatMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(CURRENCY_LOCALES[currency] || 'en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: currency === 'JPY' ? 0 : 2,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(safe);
  } catch {
    return `${currency} ${safe.toFixed(2)}`;
  }
}

export function timestampToDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') return fn();
  }
  if (typeof value === 'number' || typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

export function formatDateTime(value: unknown): string {
  const date = timestampToDate(value);
  if (!date) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(value: unknown): string {
  const date = timestampToDate(value);
  if (!date) return 'Today';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number): string => {
    const str = String(cell ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
    '\n',
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const TONE_CLASSES: Record<AccentTone, { bg: string; fg: string; border: string }> = {
  teal: { bg: 'bg-[#e6f2ef]', fg: 'text-[#0b5d4f]', border: 'border-[#c5e0da]' },
  slate: { bg: 'bg-[#eef1f4]', fg: 'text-[#334e68]', border: 'border-[#d5dde4]' },
  amber: { bg: 'bg-[#f6f0e4]', fg: 'text-[#7c5319]', border: 'border-[#e6d7bd]' },
  stone: { bg: 'bg-[#f2f1ef]', fg: 'text-[#4e4a44]', border: 'border-[#dedbd6]' },
  pine: { bg: 'bg-[#e7efe9]', fg: 'text-[#244c34]', border: 'border-[#cbdacc]' },
};

export interface StarterProductSeed {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  cost: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string;
  accentTone: AccentTone;
}

export const STARTER_CATALOG: StarterProductSeed[] = [
  {
    id: 'prod_flat_white',
    name: 'Flat White',
    sku: 'COF-101',
    category: 'Coffee',
    price: 4.75,
    cost: 1.15,
    stock: 120,
    lowStockThreshold: 15,
    imageUrl: '/src/assets/images/pos_espresso_latte_1797678648997.jpg',
    accentTone: 'stone',
  },
  {
    id: 'prod_iced_matcha',
    name: 'Iced Matcha Latte',
    sku: 'TEA-201',
    category: 'Tea & Cold',
    price: 5.5,
    cost: 1.45,
    stock: 85,
    lowStockThreshold: 12,
    imageUrl: '/src/assets/images/pos_iced_matcha_1797678650550.jpg',
    accentTone: 'pine',
  },
  {
    id: 'prod_butter_croissant',
    name: 'Butter Croissant',
    sku: 'BAK-301',
    category: 'Bakery',
    price: 4.25,
    cost: 1.2,
    stock: 28,
    lowStockThreshold: 8,
    imageUrl: '/src/assets/images/pos_croissant_pastry_1797678650105.jpg',
    accentTone: 'amber',
  },
  {
    id: 'prod_avocado_toast',
    name: 'Avocado Sourdough Toast',
    sku: 'KIT-401',
    category: 'Kitchen',
    price: 11.5,
    cost: 3.6,
    stock: 32,
    lowStockThreshold: 6,
    imageUrl: '/src/assets/images/pos_avocado_toast_1797678649734.jpg',
    accentTone: 'teal',
  },
  {
    id: 'prod_house_beans',
    name: 'House Espresso Beans 250g',
    sku: 'RET-501',
    category: 'Retail',
    price: 16.0,
    cost: 7.4,
    stock: 19,
    lowStockThreshold: 5,
    imageUrl: '/src/assets/images/pos_coffee_beans_1797678649704.jpg',
    accentTone: 'slate',
  },
  {
    id: 'prod_double_espresso',
    name: 'Double Espresso',
    sku: 'COF-102',
    category: 'Coffee',
    price: 3.5,
    cost: 0.65,
    stock: 150,
    lowStockThreshold: 20,
    imageUrl: '',
    accentTone: 'stone',
  },
  {
    id: 'prod_cold_brew',
    name: 'House Cold Brew',
    sku: 'TEA-202',
    category: 'Tea & Cold',
    price: 4.95,
    cost: 1.1,
    stock: 46,
    lowStockThreshold: 10,
    imageUrl: '',
    accentTone: 'teal',
  },
  {
    id: 'prod_cardamom_bun',
    name: 'Cardamom Morning Bun',
    sku: 'BAK-302',
    category: 'Bakery',
    price: 4.5,
    cost: 1.3,
    stock: 18,
    lowStockThreshold: 6,
    imageUrl: '',
    accentTone: 'amber',
  },
  {
    id: 'prod_granola_bowl',
    name: 'Greek Yogurt & Granola',
    sku: 'KIT-402',
    category: 'Kitchen',
    price: 8.75,
    cost: 2.75,
    stock: 22,
    lowStockThreshold: 5,
    imageUrl: '',
    accentTone: 'pine',
  },
  {
    id: 'prod_ceramic_mug',
    name: 'Stoneware Tasting Cup',
    sku: 'RET-502',
    category: 'Retail',
    price: 22.0,
    cost: 9.5,
    stock: 7,
    lowStockThreshold: 5,
    imageUrl: '',
    accentTone: 'slate',
  },
];

export const ITEM_MODIFIERS = [
  'Standard',
  'Oat Milk',
  'Almond Milk',
  'Extra Shot',
  'Decaf',
  'Iced',
  'Warmed',
  'To Go',
];
