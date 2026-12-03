export type CurrencyCode = string;

export interface Currency {
  code: CurrencyCode;
  symbol: string;
  name: string;
  /** How many CNY one unit of this currency is worth. CNY is always 1. */
  rate: number;
}

export type CategoryId = 'video' | 'music' | 'software' | 'cloud' | 'game' | 'study' | 'life' | 'other';

export interface Category {
  id: CategoryId;
  name: string;
  color: string;
}

export type CycleId = 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly' | 'custom';

export interface CycleDefinition {
  id: CycleId;
  label: string;
  months: number | null;
  days: number | null;
}

export type SubscriptionStatus = 'active' | 'paused';

export interface HistoryEntry {
  date: string;
  price: number;
  currency: string;
}

export interface Subscription {
  id: string;
  name: string;
  price: number;
  currency: string;
  cycle: CycleId;
  customDays: number | null;
  nextDate: string;
  /** Day of month kept when a monthly subscription renews on the 29th–31st. */
  anchorDay: number;
  category: CategoryId;
  status: SubscriptionStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  history: HistoryEntry[];
}

export interface AppState {
  version: number;
  baseCurrency: string;
  currencies: Currency[];
  subscriptions: Subscription[];
}

export interface PeriodInfo {
  months: number | null;
  days: number | null;
}

/** A loose shape used by pure functions so tests and imports can pass partial data. */
export interface SubscriptionLike {
  id?: string;
  name?: string;
  price: number;
  currency: string;
  cycle: string;
  customDays?: number | null;
  nextDate: string;
  anchorDay?: number;
  category?: string;
  status?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  history?: HistoryEntry[];
}

export type PricedSubscription = Pick<SubscriptionLike, 'price' | 'currency' | 'cycle'> & {
  customDays?: number | null;
};

export type RenewableSubscription = Pick<SubscriptionLike, 'nextDate' | 'cycle'> & {
  customDays?: number | null;
  anchorDay?: number;
};

export type RenewalTone = 'danger' | 'warn' | 'muted' | 'paused';

export interface RenewalInfo {
  tone: RenewalTone;
  text: string;
  days: number | null;
}

export interface Totals {
  monthly: number;
  yearly: number;
  activeCount: number;
  pausedCount: number;
  totalCount: number;
  dueSoon: number;
  overdue: number;
}

export interface CategoryStat {
  id: CategoryId;
  name: string;
  color: string;
  monthly: number;
  count: number;
  pct: number;
}

export interface CategoryBreakdownResult {
  list: CategoryStat[];
  total: number;
}

export interface MonthBucket {
  key: string;
  label: string;
  amount: number;
  count: number;
}

export type FilterType = 'all' | 'due' | 'paused' | 'category';

export interface SubscriptionFilter {
  type: FilterType;
  id?: string;
}

export type SortMode = 'renewal' | 'price' | 'name' | 'created';

export type ValidationErrors = Record<string, string>;

export interface SubscriptionForm {
  name?: string;
  price?: string | number;
  currency?: string;
  cycle?: string;
  customDays?: string | number | null;
  nextDate?: string;
  category?: string;
  status?: string;
  notes?: string;
}

export interface ValidatedSubscription {
  name: string;
  price: number;
  currency: string;
  cycle: CycleId;
  customDays: number | null;
  nextDate: string;
  category: CategoryId;
  status: SubscriptionStatus;
  notes: string;
}

export interface ValidationResult {
  ok: boolean;
  errors: ValidationErrors;
  errorOrder: string[];
  value?: ValidatedSubscription;
}

export interface ValidationOptions {
  currencies?: readonly Currency[];
  today?: string;
}

export interface NewSubscriptionInput extends SubscriptionForm {
  name?: string;
  price?: string | number;
}
