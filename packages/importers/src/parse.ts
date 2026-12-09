import { addDaysISO, addMonthsISO, parseISO, round2, todayISO } from '@subbook/core';
import type { CategoryId, CycleId } from '@subbook/core';
import { ImportError } from './types.js';

const CURRENCY_ALIASES: Record<string, string> = {
  '¥': 'CNY',
  '￥': 'CNY',
  CNY: 'CNY',
  RMB: 'CNY',
  人民币: 'CNY',
  $: 'USD',
  US$: 'USD',
  USD: 'USD',
  美元: 'USD',
  HK$: 'HKD',
  HKD: 'HKD',
  港币: 'HKD',
  '€': 'EUR',
  EUR: 'EUR',
  欧元: 'EUR',
  '£': 'GBP',
  GBP: 'GBP',
  英镑: 'GBP',
  'JP¥': 'JPY',
  JPY: 'JPY',
  日元: 'JPY',
  S$: 'SGD',
  SGD: 'SGD',
  新加坡元: 'SGD',
  NT$: 'TWD',
  TWD: 'TWD',
  新台币: 'TWD'
};

const CYCLE_ALIASES: Record<string, CycleId> = {
  weekly: 'weekly',
  week: 'weekly',
  周: 'weekly',
  每周: 'weekly',
  周付: 'weekly',
  monthly: 'monthly',
  month: 'monthly',
  月: 'monthly',
  每月: 'monthly',
  月付: 'monthly',
  quarterly: 'quarterly',
  quarter: 'quarterly',
  季: 'quarterly',
  每季: 'quarterly',
  季度: 'quarterly',
  semiannual: 'semiannual',
  halfyearly: 'semiannual',
  半年: 'semiannual',
  每半年: 'semiannual',
  yearly: 'yearly',
  annual: 'yearly',
  年: 'yearly',
  每年: 'yearly',
  年付: 'yearly',
  custom: 'custom',
  自定义: 'custom'
};

const CATEGORY_ALIASES: Record<string, CategoryId> = {
  video: 'video',
  影音: 'video',
  视频: 'video',
  music: 'music',
  音乐: 'music',
  software: 'software',
  软件: 'software',
  cloud: 'cloud',
  云服务: 'cloud',
  云: 'cloud',
  game: 'game',
  游戏: 'game',
  study: 'study',
  学习: 'study',
  life: 'life',
  生活: 'life',
  other: 'other',
  其他: 'other'
};

const CATEGORY_KEYWORDS: Array<[RegExp, CategoryId]> = [
  [/netflix|youtube|disney|hulu|prime video|腾讯视频|爱奇艺|优酷|bilibili|netflix/i, 'video'],
  [/spotify|apple music|youtube music|网易云|qq音乐|music/i, 'music'],
  [/icloud|dropbox|google one|onedrive|阿里云|腾讯云|aws|cloud/i, 'cloud'],
  [
    /openai|chatgpt|claude|anthropic|cursor|github|notion|figma|adobe|microsoft|jetbrains|software/i,
    'software'
  ],
  [/game|xbox|playstation|nintendo|游戏/i, 'game'],
  [/duolingo|coursera|skillshare|得到|学习/i, 'study'],
  [/gym|fitness|健身|生活/i, 'life']
];

export function normalizeHeader(value: string): string {
  return String(value ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-()（）]/g, '');
}

export function parseMoney(value: unknown, hint = ''): { amount: number; currency: string | null } | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? { amount: round2(value), currency: extractCurrency(hint) } : null;
  }

  const text = String(value ?? '').trim();
  if (!text) return null;

  const prefixed = text.match(/(US\$|HK\$|S\$|NT\$|JP¥|[$€£¥])\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (prefixed) {
    const amount = Number(prefixed[2]!.replace(/,/g, ''));
    if (Number.isFinite(amount)) return { amount: round2(amount), currency: extractCurrency(prefixed[1]!) };
  }

  const suffixed = text.match(/([\d,]+(?:\.\d{1,2})?)\s*(USD|CNY|RMB|HKD|EUR|GBP|JPY|SGD|TWD)/i);
  if (suffixed) {
    const amount = Number(suffixed[1]!.replace(/,/g, ''));
    if (Number.isFinite(amount)) return { amount: round2(amount), currency: extractCurrency(suffixed[2]!) };
  }

  const plain = text.replace(/[^\d.-]/g, '');
  const amount = Number(plain);
  if (!Number.isFinite(amount)) return null;
  return { amount: round2(amount), currency: extractCurrency(hint) };
}

export function extractCurrency(value: string): string | null {
  const text = String(value ?? '').toUpperCase();
  if (/US\$|USD|美元/.test(text)) return 'USD';
  if (/HK\$|HKD|港币/.test(text)) return 'HKD';
  if (/S\$|SGD|新加坡元/.test(text)) return 'SGD';
  if (/NT\$|TWD|新台币/.test(text)) return 'TWD';
  if (/JP¥|JPY|日元/.test(text)) return 'JPY';
  if (/€|EUR|欧元/.test(text)) return 'EUR';
  if (/£|GBP|英镑/.test(text)) return 'GBP';
  if (/¥|￥|CNY|RMB|人民币/.test(text)) return 'CNY';
  if (/\$|USD/.test(text)) return 'USD';
  return null;
}

export function normalizeCurrency(value: unknown, fallback = ''): string {
  const token = String(value ?? '').trim();
  const direct = CURRENCY_ALIASES[token.toUpperCase()] ?? CURRENCY_ALIASES[token];
  if (direct) return direct;
  return extractCurrency(token) ?? extractCurrency(fallback) ?? 'CNY';
}

export function parseDateValue(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(
      value.getDate()
    ).padStart(2, '0')}`;
  }

  const text = String(value ?? '').trim();
  if (!text) return null;

  // ISO / slash / dot: 2026-01-05, 2026/1/5
  const ymd = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymd) return buildDate(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));

  // Chinese: 2026年1月5日
  const chinese = text.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?/);
  if (chinese) return buildDate(Number(chinese[1]), Number(chinese[2]), Number(chinese[3]));

  // English: Jan 5, 2026 / 5 January 2026
  const english = text.match(/([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})/);
  if (english) {
    const month = monthNumber(english[1]!);
    if (month) return buildDate(Number(english[3]), month, Number(english[2]));
  }
  const englishReverse = text.match(/(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})/);
  if (englishReverse) {
    const month = monthNumber(englishReverse[2]!);
    if (month) return buildDate(Number(englishReverse[3]), month, Number(englishReverse[1]));
  }

  // M/D/YYYY or D/M/YYYY (ambiguous: prefer M/D/Y, flip when the first part is > 12)
  const mdy = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (mdy) {
    const first = Number(mdy[1]);
    const second = Number(mdy[2]);
    const year = Number(mdy[3]);
    return first > 12 ? buildDate(year, second, first) : buildDate(year, first, second);
  }

  // Excel serial dates (1900 date system)
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const serial = Number(text);
    if (serial > 20_000 && serial < 80_000) {
      const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000);
      return buildDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    }
  }

  return null;
}

function buildDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return parseISO(iso) ? iso : null;
}

function monthNumber(value: string): number | null {
  const months = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december'
  ];
  const index = months.findIndex((month) => month.startsWith(value.toLowerCase().slice(0, 3)));
  return index >= 0 ? index + 1 : null;
}

export function parseCycle(value: unknown): CycleId {
  const key = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  return CYCLE_ALIASES[key] ?? 'monthly';
}

export function parseCategory(value: unknown, name = ''): CategoryId {
  const key = String(value ?? '').trim();
  const direct = CATEGORY_ALIASES[key] ?? CATEGORY_ALIASES[key.toLowerCase()];
  if (direct) return direct;
  for (const [pattern, category] of CATEGORY_KEYWORDS) {
    if (pattern.test(name)) return category;
  }
  return 'other';
}

export function inferCategoryFromName(name: string): CategoryId {
  for (const [pattern, category] of CATEGORY_KEYWORDS) {
    if (pattern.test(name)) return category;
  }
  return 'other';
}

export function addCycleToDate(date: string, cycle: CycleId, customDays: number | null): string {
  const safe = parseISO(date) ? date : todayISO();
  if (cycle === 'weekly') return addDaysISO(safe, 7) ?? safe;
  if (cycle === 'custom') return addDaysISO(safe, customDays && customDays > 0 ? customDays : 30) ?? safe;
  const months: Record<string, number> = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 };
  return addMonthsISO(safe, months[cycle] ?? 1) ?? safe;
}

export function parseDays(value: unknown): number | null {
  const days = Math.floor(Number(value));
  return Number.isFinite(days) && days > 0 && days <= 3_650 ? days : null;
}

export function confidenceFor(parts: { name: boolean; amount: boolean; date: boolean }): number {
  if (parts.name && parts.amount && parts.date) return 0.92;
  if (parts.name && parts.amount) return 0.72;
  if (parts.amount) return 0.5;
  return 0.3;
}

export function requireText(value: unknown, message: string): string {
  const text = String(value ?? '').trim();
  if (!text) throw new ImportError(message);
  return text;
}
