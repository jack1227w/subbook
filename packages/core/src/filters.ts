import { categoryById } from './catalog';
import { daysUntil, todayISO } from './dates';
import { isActive } from './subscriptions';
import { monthlyCNY } from './money';
import { CURRENCIES } from './constants';
import type { Currency, SortMode, SubscriptionFilter, SubscriptionLike } from './types';

export function matchesSearch(subscription: SubscriptionLike, query: string): boolean {
  const needle = String(query ?? '')
    .trim()
    .toLowerCase();
  if (!needle) return true;
  const category = categoryById(subscription.category);
  const haystack = [subscription.name, category.name, subscription.notes, subscription.currency]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
}

export function filterSubs<T extends SubscriptionLike>(
  subscriptions: readonly T[],
  filter: SubscriptionFilter = { type: 'all' },
  query = '',
  today?: string
): T[] {
  const base = today ?? todayISO();
  return subscriptions.filter((subscription) => {
    if (filter.type === 'paused' && subscription.status !== 'paused') return false;
    if (filter.type === 'due') {
      if (!isActive(subscription)) return false;
      const days = daysUntil(subscription.nextDate, base);
      if (days === null || days > 7) return false;
    }
    if (filter.type === 'category' && subscription.category !== filter.id) return false;
    return matchesSearch(subscription, query);
  });
}

export function sortSubs<T extends SubscriptionLike>(
  subscriptions: readonly T[],
  mode: SortMode = 'renewal',
  today?: string,
  currencies: readonly Currency[] = CURRENCIES
): T[] {
  const base = today ?? todayISO();
  const list = [...subscriptions];
  if (mode === 'price') {
    list.sort((a, b) => monthlyCNY(b, currencies) - monthlyCNY(a, currencies));
  } else if (mode === 'name') {
    list.sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), 'zh-CN'));
  } else if (mode === 'created') {
    list.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
  } else {
    list.sort((a, b) => {
      const aPaused = !isActive(a);
      const bPaused = !isActive(b);
      if (aPaused !== bPaused) return aPaused ? 1 : -1;
      let aDays = daysUntil(a.nextDate, base);
      let bDays = daysUntil(b.nextDate, base);
      if (aDays === null) aDays = 99_999;
      if (bDays === null) bDays = 99_999;
      if (aDays !== bDays) return aDays - bDays;
      return String(a.name ?? '').localeCompare(String(b.name ?? ''), 'zh-CN');
    });
  }
  return list;
}
