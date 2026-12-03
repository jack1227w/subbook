import { BASE_CURRENCY, CURRENCIES, MONTHLY_DAYS } from './constants';
import { periodInfo } from './subscriptions';
import type { Currency, PricedSubscription } from './types';

export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function currencyByCode(currencies: readonly Currency[] | undefined, code: string): Currency {
  const list = currencies ?? [];
  const normalized = String(code ?? '').toUpperCase();
  const found = list.find((currency) => String(currency.code).toUpperCase() === normalized);
  // Unknown currency: fall back to 1:1 so a single broken record doesn't crash totals.
  return found ?? { code: normalized || BASE_CURRENCY, symbol: normalized || '¥', name: '未知', rate: 1 };
}

export function convertToBase(
  amount: number,
  code: string,
  currencies: readonly Currency[] = CURRENCIES,
  base: string = BASE_CURRENCY
): number {
  const numeric = Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  const currency = currencyByCode(currencies, code);
  const baseCurrency = currencyByCode(currencies, base);
  const rate = Number.isFinite(currency.rate) && currency.rate > 0 ? currency.rate : 1;
  const baseRate = Number.isFinite(baseCurrency.rate) && baseCurrency.rate > 0 ? baseCurrency.rate : 1;
  return (safeAmount * rate) / baseRate;
}

/** Normalized monthly cost in the base currency (CNY). */
export function monthlyCNY(
  subscription: PricedSubscription,
  currencies: readonly Currency[] = CURRENCIES,
  base: string = BASE_CURRENCY
): number {
  const info = periodInfo(subscription);
  const amount = convertToBase(subscription.price, subscription.currency, currencies, base);
  if (info.months) return amount / info.months;
  return amount * (MONTHLY_DAYS / (info.days ?? 30));
}

/** Normalized yearly cost in the base currency (CNY). */
export function yearlyCNY(
  subscription: PricedSubscription,
  currencies: readonly Currency[] = CURRENCIES,
  base: string = BASE_CURRENCY
): number {
  const info = periodInfo(subscription);
  const amount = convertToBase(subscription.price, subscription.currency, currencies, base);
  if (info.months) return amount * (12 / info.months);
  return amount * (365.25 / (info.days ?? 30));
}

const DECIMALS: Record<string, number> = { JPY: 0, TWD: 0 };

export function decimalsFor(code: string): number {
  return DECIMALS[String(code ?? '').toUpperCase()] ?? 2;
}

function groupDigits(value: string): string {
  const parts = value.split('.');
  parts[0] = parts[0]!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

export function formatAmount(amount: number, currency: string, options: { decimals?: number } = {}): string {
  const code = String(currency || BASE_CURRENCY).toUpperCase();
  const decimals = typeof options.decimals === 'number' ? options.decimals : decimalsFor(code);
  const numeric = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const fixed = Math.abs(numeric).toFixed(decimals);
  const definition = CURRENCIES.find((item) => item.code === code);
  const symbol = definition ? definition.symbol : code;
  const sign = numeric < 0 ? '-' : '';
  return `${sign}${symbol}${groupDigits(fixed)}`;
}

export function formatCNY(amount: number, options: { decimals?: number } = { decimals: 2 }): string {
  return formatAmount(amount, BASE_CURRENCY, options);
}

export function formatCompactCNY(amount: number): string {
  const numeric = Number(amount) || 0;
  if (Math.abs(numeric) >= 10_000) return `¥${(numeric / 10_000).toFixed(1)}万`;
  if (Math.abs(numeric) >= 1_000) return `¥${(numeric / 1_000).toFixed(1)}k`;
  return `¥${Math.round(numeric)}`;
}
