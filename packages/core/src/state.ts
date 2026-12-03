import { BASE_CURRENCY, CATEGORIES, CURRENCIES, DATA_VERSION } from './constants';
import { categoryById, cycleById } from './catalog';
import { parseISO, todayISO } from './dates';
import { round2 } from './money';
import type {
  AppState,
  CategoryId,
  Currency,
  HistoryEntry,
  NewSubscriptionInput,
  Subscription,
  SubscriptionStatus
} from './types';

export function uid(): string {
  const cryptoObject = globalThis.crypto as Crypto | undefined;
  if (cryptoObject?.randomUUID) return cryptoObject.randomUUID();
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function defaultState(): AppState {
  return {
    version: DATA_VERSION,
    baseCurrency: BASE_CURRENCY,
    currencies: CURRENCIES.map((currency) => ({ ...currency })),
    subscriptions: []
  };
}

export function newSubscription(input: NewSubscriptionInput): Subscription {
  const now = new Date();
  const cycle = cycleById(input.cycle)?.id ?? 'monthly';
  const customDays = cycle === 'custom' ? Math.floor(Number(input.customDays) || 30) : null;
  const parsedDate = parseISO(String(input.nextDate ?? ''));
  const nextDate = parsedDate ? String(input.nextDate).trim() : todayISO();
  const anchorDay = parsedDate ? parsedDate.getDate() : now.getDate();
  const currency = String(input.currency ?? BASE_CURRENCY).toUpperCase();
  const price = Math.max(0, round2(Number(input.price) || 0));

  return {
    id: uid(),
    name: String(input.name ?? '').trim(),
    price,
    currency: currency || BASE_CURRENCY,
    cycle,
    customDays,
    nextDate,
    anchorDay,
    category: categoryById(input.category).id,
    status: input.status === 'paused' ? 'paused' : 'active',
    notes: String(input.notes ?? '')
      .trim()
      .slice(0, 500),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    history: []
  };
}

export function normalizeSub(raw: unknown, currencies: readonly Currency[]): Subscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const name = String(record.name ?? '').trim();
  if (!name) return null;

  let price = Number(record.price);
  if (!Number.isFinite(price) || price < 0) price = 0;

  let code = String(record.currency ?? BASE_CURRENCY).toUpperCase();
  const knownCurrency = currencies.some((currency) => String(currency.code).toUpperCase() === code);
  if (!knownCurrency) code = BASE_CURRENCY;

  const cycle = cycleById(String(record.cycle ?? ''))?.id ?? 'monthly';
  let customDays: number | null = null;
  if (cycle === 'custom') {
    customDays = Math.floor(Number(record.customDays));
    if (!Number.isFinite(customDays) || customDays < 1 || customDays > 3_650) customDays = 30;
  }

  const nextDateRaw = String(record.nextDate ?? '');
  const nextDate = parseISO(nextDateRaw) ? nextDateRaw : todayISO();
  let anchorDay = Math.floor(Number(record.anchorDay));
  if (!Number.isFinite(anchorDay) || anchorDay < 1 || anchorDay > 31) {
    anchorDay = parseISO(nextDate)?.getDate() ?? 1;
  }

  const category = CATEGORIES.some((item) => item.id === record.category)
    ? (record.category as CategoryId)
    : 'other';
  const status: SubscriptionStatus = record.status === 'paused' ? 'paused' : 'active';
  const notes = String(record.notes ?? '').slice(0, 500);

  let createdAt = typeof record.createdAt === 'string' ? record.createdAt : '';
  if (!createdAt || Number.isNaN(new Date(createdAt).getTime())) createdAt = new Date().toISOString();
  const updatedAt = typeof record.updatedAt === 'string' && record.updatedAt ? record.updatedAt : createdAt;

  const history: HistoryEntry[] = [];
  if (Array.isArray(record.history)) {
    for (const item of record.history.slice(-20)) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      if (!parseISO(String(entry.date ?? ''))) continue;
      history.push({
        date: String(entry.date),
        price: Number.isFinite(Number(entry.price)) ? round2(Number(entry.price)) : round2(price),
        currency: String(entry.currency ?? code).toUpperCase()
      });
    }
  }

  return {
    id: typeof record.id === 'string' && record.id ? record.id : uid(),
    name,
    price: round2(price),
    currency: code,
    cycle,
    customDays,
    nextDate,
    anchorDay,
    category,
    status,
    notes,
    createdAt,
    updatedAt,
    history
  };
}

export function normalizeState(raw: unknown): AppState {
  const out = defaultState();
  if (!raw || typeof raw !== 'object') return out;
  const record = raw as Record<string, unknown>;

  out.currencies = [];
  const seen = new Set<string>();
  const incoming = Array.isArray(record.currencies) ? record.currencies : [];
  for (const item of incoming) {
    if (!item || typeof item !== 'object') continue;
    const currency = item as Record<string, unknown>;
    if (!currency.code) continue;
    const code = String(currency.code).toUpperCase().slice(0, 6);
    if (seen.has(code)) continue;
    seen.add(code);
    const definition = CURRENCIES.find((entry) => entry.code === code);
    const rate = Number(currency.rate);
    out.currencies.push({
      code,
      symbol: String(currency.symbol || definition?.symbol || code).slice(0, 6),
      name: String(currency.name || definition?.name || code).slice(0, 20),
      rate: Number.isFinite(rate) && rate > 0 ? rate : (definition?.rate ?? 1)
    });
  }
  for (const definition of CURRENCIES) {
    if (seen.has(definition.code)) continue;
    seen.add(definition.code);
    out.currencies.push({ ...definition });
  }
  // The base currency must stay at 1, otherwise every conversion scales.
  for (const currency of out.currencies) {
    if (currency.code === BASE_CURRENCY) currency.rate = 1;
  }

  const ids = new Set<string>();
  const subscriptions = Array.isArray(record.subscriptions) ? record.subscriptions : [];
  for (const item of subscriptions) {
    const subscription = normalizeSub(item, out.currencies);
    if (!subscription) continue;
    if (ids.has(subscription.id)) subscription.id = uid();
    ids.add(subscription.id);
    out.subscriptions.push(subscription);
  }

  return out;
}
