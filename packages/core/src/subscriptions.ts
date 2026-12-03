import { addDaysISO, addMonthsAnchored, daysUntil, parseISO, todayISO } from './dates';
import { cycleById } from './catalog';
import type { PeriodInfo, RenewableSubscription, RenewalInfo, SubscriptionLike } from './types';

export function isActive(subscription: { status?: string } | null | undefined): boolean {
  return Boolean(subscription) && subscription!.status !== 'paused';
}

export function periodInfo(
  subscription: Pick<SubscriptionLike, 'cycle'> & { customDays?: number | null }
): PeriodInfo {
  const cycle = cycleById(subscription.cycle);
  if (!cycle || cycle.id === 'custom') {
    let days = Math.floor(Number(subscription.customDays));
    if (!Number.isFinite(days) || days < 1) days = 30;
    return { months: null, days };
  }
  return { months: cycle.months ?? null, days: cycle.days ?? null };
}

export function addCycle(iso: string, subscription: RenewableSubscription): string | null {
  const info = periodInfo(subscription);
  if (info.months) return addMonthsAnchored(iso, info.months, subscription.anchorDay);
  return addDaysISO(iso, info.days ?? 30);
}

export function cycleLabel(
  subscription: Pick<SubscriptionLike, 'cycle'> & { customDays?: number | null }
): string {
  const info = periodInfo(subscription);
  const cycle = cycleById(subscription.cycle);
  if (!cycle) return `每 ${info.days ?? 30} 天`;
  return cycle.id === 'custom' ? `每 ${info.days ?? 30} 天` : cycle.label;
}

/**
 * Moves the next renewal strictly after `today`.
 * Monthly plans keep the original day-of-month (31st stays 31st where possible).
 */
export function advanceRenewal(subscription: RenewableSubscription, today?: string): string {
  const base = today ?? todayISO();
  if (!parseISO(subscription.nextDate)) return subscription.nextDate;

  const info = periodInfo(subscription);
  const diff = daysUntil(subscription.nextDate, base);
  if (diff === null) return subscription.nextDate;

  if (!info.months) {
    const days = Math.max(1, info.days ?? 30);
    if (diff > 0) return addDaysISO(subscription.nextDate, days) ?? subscription.nextDate;
    const jump = Math.floor(-diff / days) + 1;
    return addDaysISO(subscription.nextDate, jump * days) ?? subscription.nextDate;
  }

  let next = addCycle(subscription.nextDate, subscription);
  let guard = 0;
  while (next && guard < 10_000) {
    const days = daysUntil(next, base);
    if (days === null || days > 0) break;
    next = addCycle(next, subscription);
    guard += 1;
  }
  return next ?? subscription.nextDate;
}

export function renewalState(
  subscription: Pick<SubscriptionLike, 'status' | 'nextDate'> | null | undefined,
  today?: string
): RenewalInfo {
  if (!subscription) return { tone: 'muted', text: '', days: null };
  if (subscription.status === 'paused') return { tone: 'paused', text: '已暂停', days: null };
  const days = daysUntil(subscription.nextDate, today ?? todayISO());
  if (days === null) return { tone: 'muted', text: '日期无效', days: null };
  if (days < 0) return { tone: 'danger', text: `已过期 ${-days} 天`, days };
  if (days === 0) return { tone: 'danger', text: '今天扣费', days };
  if (days <= 7) return { tone: 'warn', text: `${days} 天后`, days };
  return { tone: 'muted', text: `${days} 天后`, days };
}

export function formatDateCN(iso: string, today?: string): string {
  const date = parseISO(iso);
  if (!date) return '—';
  const base = parseISO(today ?? todayISO());
  const sameYear = Boolean(base) && date.getFullYear() === base!.getFullYear();
  return sameYear
    ? `${date.getMonth() + 1}月${date.getDate()}日`
    : `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}
