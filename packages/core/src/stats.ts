import { CATEGORIES } from './constants';
import { addCycle, isActive } from './subscriptions';
import { convertToBase, monthlyCNY, round2, yearlyCNY } from './money';
import { daysUntil, parseISO, todayISO } from './dates';
import type {
  CategoryBreakdownResult,
  CategoryId,
  CategoryStat,
  Currency,
  MonthBucket,
  SubscriptionLike,
  Totals
} from './types';

export function totals(
  subscriptions: readonly SubscriptionLike[],
  currencies: readonly Currency[],
  today?: string
): Totals {
  const base = today ?? todayISO();
  let monthly = 0;
  let yearly = 0;
  let activeCount = 0;
  let pausedCount = 0;
  let dueSoon = 0;
  let overdue = 0;

  for (const subscription of subscriptions) {
    if (isActive(subscription)) {
      activeCount += 1;
      monthly += monthlyCNY(subscription, currencies);
      yearly += yearlyCNY(subscription, currencies);
      const days = daysUntil(subscription.nextDate, base);
      if (days !== null && days < 0) overdue += 1;
      else if (days !== null && days <= 7) dueSoon += 1;
    } else {
      pausedCount += 1;
    }
  }

  return {
    monthly: round2(monthly),
    yearly: round2(yearly),
    activeCount,
    pausedCount,
    totalCount: subscriptions.length,
    dueSoon,
    overdue
  };
}

export function categoryBreakdown(
  subscriptions: readonly SubscriptionLike[],
  currencies: readonly Currency[]
): CategoryBreakdownResult {
  const map = new Map<CategoryId, CategoryStat>();
  for (const category of CATEGORIES) {
    map.set(category.id, { ...category, monthly: 0, count: 0, pct: 0 });
  }

  for (const subscription of subscriptions) {
    if (!isActive(subscription)) continue;
    const id = (subscription.category ?? 'other') as CategoryId;
    const entry = map.get(id) ?? map.get('other')!;
    entry.monthly += monthlyCNY(subscription, currencies);
    entry.count += 1;
  }

  const list = [...map.values()]
    .filter((entry) => entry.count > 0)
    .map((entry) => ({ ...entry, monthly: round2(entry.monthly) }));
  const total = round2(list.reduce((sum, entry) => sum + entry.monthly, 0));
  for (const entry of list) entry.pct = total > 0 ? (entry.monthly / total) * 100 : 0;
  list.sort((a, b) => b.monthly - a.monthly);
  return { list, total };
}

/** Estimated spend for the next `monthCount` calendar months. */
export function projectMonths(
  subscriptions: readonly SubscriptionLike[],
  currencies: readonly Currency[],
  monthCount = 6,
  today?: string
): MonthBucket[] {
  const count = Math.max(1, Math.min(24, Math.floor(Number(monthCount) || 6)));
  const base = today ?? todayISO();
  const baseDate = parseISO(base);
  if (!baseDate) return [];

  const startYear = baseDate.getFullYear();
  const startMonth = baseDate.getMonth();
  const buckets: MonthBucket[] = [];
  for (let index = 0; index < count; index += 1) {
    const date = new Date(startYear, startMonth + index, 1, 12, 0, 0, 0);
    buckets.push({
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: `${date.getMonth() + 1}月`,
      amount: 0,
      count: 0
    });
  }
  const endDate = new Date(startYear, startMonth + count, 1, 12, 0, 0, 0);

  for (const subscription of subscriptions) {
    if (!isActive(subscription)) continue;
    let date: string | null = subscription.nextDate;
    let guard = 0;
    while (date && guard < 1_000) {
      const days = daysUntil(date, base);
      if (days === null || days >= 0) break;
      date = addCycle(date, subscription);
      guard += 1;
    }
    guard = 0;
    while (date && guard < 5_000) {
      const parsed = parseISO(date);
      if (!parsed || parsed.getTime() >= endDate.getTime()) break;
      const index = (parsed.getFullYear() - startYear) * 12 + (parsed.getMonth() - startMonth);
      if (index >= 0 && index < count) {
        buckets[index]!.amount += convertToBase(subscription.price, subscription.currency, currencies);
        buckets[index]!.count += 1;
      }
      date = addCycle(date, subscription);
      guard += 1;
    }
  }

  for (const bucket of buckets) bucket.amount = round2(bucket.amount);
  return buckets;
}
