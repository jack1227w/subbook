import type { Category, Currency, CycleDefinition } from './types.js';

export const BASE_CURRENCY = 'CNY';
export const DATA_VERSION = 1;
export const MONTHLY_DAYS = 365.25 / 12;

/** 1 unit of the currency = `rate` CNY. Editable by the user. */
export const CURRENCIES: Currency[] = [
  { code: 'CNY', symbol: '¥', name: '人民币', rate: 1 },
  { code: 'USD', symbol: '$', name: '美元', rate: 7.15 },
  { code: 'HKD', symbol: 'HK$', name: '港币', rate: 0.92 },
  { code: 'EUR', symbol: '€', name: '欧元', rate: 7.8 },
  { code: 'GBP', symbol: '£', name: '英镑', rate: 9.1 },
  { code: 'JPY', symbol: 'JP¥', name: '日元', rate: 0.048 },
  { code: 'SGD', symbol: 'S$', name: '新加坡元', rate: 5.3 },
  { code: 'TWD', symbol: 'NT$', name: '新台币', rate: 0.22 }
];

export const CATEGORIES: Category[] = [
  { id: 'video', name: '影音', color: '#D97757' },
  { id: 'music', name: '音乐', color: '#8A6FBF' },
  { id: 'software', name: '软件', color: '#3D7EA6' },
  { id: 'cloud', name: '云服务', color: '#2F8F7E' },
  { id: 'game', name: '游戏', color: '#C0554D' },
  { id: 'study', name: '学习', color: '#C99A2E' },
  { id: 'life', name: '生活', color: '#6B8E4E' },
  { id: 'other', name: '其他', color: '#7C8189' }
];

export const CYCLES: CycleDefinition[] = [
  { id: 'weekly', label: '每周', months: null, days: 7 },
  { id: 'monthly', label: '每月', months: 1, days: null },
  { id: 'quarterly', label: '每季', months: 3, days: null },
  { id: 'semiannual', label: '每半年', months: 6, days: null },
  { id: 'yearly', label: '每年', months: 12, days: null },
  { id: 'custom', label: '自定义', months: null, days: null }
];
