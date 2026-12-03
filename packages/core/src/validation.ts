import { CATEGORIES, CURRENCIES } from './constants';
import { cycleById } from './catalog';
import { daysUntil, parseISO, todayISO } from './dates';
import { round2 } from './money';
import type { CategoryId, ValidationOptions, ValidationResult } from './types';

export function validateSubscription(
  form: Record<string, unknown>,
  options: ValidationOptions = {}
): ValidationResult {
  const currencies = options.currencies ?? CURRENCIES;
  const today = options.today ?? todayISO();
  const errors: Record<string, string> = {};
  const errorOrder: string[] = [];
  const fail = (field: string, message: string) => {
    errors[field] = message;
    errorOrder.push(field);
  };

  const name = String(form.name ?? '').trim();
  if (!name) fail('name', '给订阅起个名字');
  else if (name.length > 40) fail('name', '名字不要超过 40 个字');

  const priceRaw = String(form.price ?? '')
    .trim()
    .replace(/[,，\s]/g, '');
  const price = Number(priceRaw);
  if (!priceRaw) fail('price', '填一下价格');
  else if (!Number.isFinite(price) || price <= 0) fail('price', '价格要大于 0');
  else if (round2(price) <= 0) fail('price', '价格太小了，至少 0.01');
  else if (price > 1_000_000) fail('price', '价格好像填错了');

  const currency = String(form.currency ?? '').toUpperCase();
  const codes = currencies.map((item) => String(item.code).toUpperCase());
  if (!codes.includes(currency)) fail('currency', '选一个币种');

  const cycleValue = String(form.cycle ?? '');
  const cycle = cycleById(cycleValue);
  if (!cycle) fail('cycle', '选一个续费周期');

  let customDays: number | null = null;
  if (cycleValue === 'custom') {
    customDays = Math.floor(Number(String(form.customDays ?? '').trim()));
    if (!Number.isFinite(customDays) || !customDays) fail('customDays', '隔多少天续费？');
    else if (customDays < 1 || customDays > 3_650) fail('customDays', '天数要填 1–3650');
  }

  const nextDate = String(form.nextDate ?? '').trim();
  if (!parseISO(nextDate)) fail('nextDate', '选一个下次续费日');
  else if (daysUntil(nextDate, today) !== null && daysUntil(nextDate, today)! > 3_650) {
    fail('nextDate', '这个日期太远了');
  }

  const category = CATEGORIES.some((item) => item.id === form.category)
    ? (String(form.category) as CategoryId)
    : ('other' as CategoryId);
  const status = form.status === 'paused' ? ('paused' as const) : ('active' as const);
  const notes = String(form.notes ?? '')
    .trim()
    .slice(0, 500);

  if (errorOrder.length > 0) return { ok: false, errors, errorOrder };
  return {
    ok: true,
    errors: {},
    errorOrder: [],
    value: {
      name,
      price: round2(price),
      currency,
      cycle: cycle!.id,
      customDays,
      nextDate,
      category,
      status,
      notes
    }
  };
}
