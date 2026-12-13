import { addCycle, advanceRenewal, isActive } from './subscriptions';
import { addDaysISO, daysUntil, parseISO, todayISO } from './dates';
import type { Subscription } from './types';

export interface ReminderOptions {
  /** Date used as "today" for the horizon and overdue handling. */
  today?: string;
  /** Current instant; reminders at or before it are skipped. */
  now?: Date;
  /** How far ahead to plan, in days. */
  horizonDays?: number;
  /** Days before renewal, e.g. 7, 3, 1, 0. */
  offsets?: number[];
  /** Local hour for the notification (0–23). */
  hour?: number;
  /** Maximum number of notifications (iOS has a 64 pending limit). */
  limit?: number;
}

export interface ReminderPlanItem {
  subscriptionId: string;
  name: string;
  price: number;
  currency: string;
  renewalDate: string;
  offsetDays: number;
  /** ISO instant for the local notification trigger. */
  triggerAt: string;
}

const DEFAULT_OFFSETS = [7, 3, 1, 0];

export function buildReminderPlan(
  subscriptions: readonly Subscription[],
  options: ReminderOptions = {}
): ReminderPlanItem[] {
  const today = options.today ?? todayISO();
  const now = options.now ?? new Date();
  const horizonDays = Math.max(1, options.horizonDays ?? 120);
  const offsets = (options.offsets ?? DEFAULT_OFFSETS)
    .map((offset) => Math.max(0, Math.floor(offset)))
    .sort((a, b) => b - a);
  const hour = Math.min(23, Math.max(0, Math.floor(options.hour ?? 9)));
  const limit = Math.max(1, Math.min(60, options.limit ?? 50));
  const horizonEnd = addDaysISO(today, horizonDays) ?? today;

  const plans: ReminderPlanItem[] = [];
  for (const subscription of subscriptions) {
    if (!isActive(subscription)) continue;
    let renewal = subscription.nextDate;
    if (!parseISO(renewal)) continue;
    if ((daysUntil(renewal, today) ?? 0) < 0) {
      renewal = advanceRenewal(subscription, today);
    }

    let guard = 0;
    while (renewal <= horizonEnd && guard < 1_000) {
      const renewalDate = parseISO(renewal);
      if (!renewalDate) break;
      for (const offsetDays of offsets) {
        const triggerDate = addDaysISO(renewal, -offsetDays);
        const parsedTrigger = parseISO(triggerDate);
        if (!parsedTrigger) continue;
        const localTrigger = new Date(
          parsedTrigger.getFullYear(),
          parsedTrigger.getMonth(),
          parsedTrigger.getDate(),
          hour,
          0,
          0,
          0
        );
        if (localTrigger.getTime() <= now.getTime()) continue;
        plans.push({
          subscriptionId: subscription.id,
          name: subscription.name,
          price: subscription.price,
          currency: subscription.currency,
          renewalDate: renewal,
          offsetDays,
          triggerAt: localTrigger.toISOString()
        });
      }
      const next = addCycle(renewal, subscription);
      if (!next || next <= renewal) break;
      renewal = next;
      guard += 1;
    }
  }

  plans.sort((a, b) => a.triggerAt.localeCompare(b.triggerAt));
  return plans.slice(0, limit);
}
