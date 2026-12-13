import { describe, expect, it } from 'vitest';
import { buildReminderPlan, defaultState, newSubscription } from '../src/index';

function stateWith(overrides: Parameters<typeof newSubscription>[0] = {}) {
  const state = defaultState();
  state.subscriptions.push(
    newSubscription({
      name: 'Netflix',
      price: 68,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: '2026-12-15',
      category: 'video',
      ...overrides
    })
  );
  return state;
}

describe('reminder planning', () => {
  it('creates 7/3/1/0 day reminders sorted by trigger time', () => {
    const state = stateWith();
    const plan = buildReminderPlan(state.subscriptions, {
      today: '2026-12-01',
      now: new Date(2026, 11, 1, 0, 0, 0),
      offsets: [7, 3, 1, 0]
    });
    expect(plan).toHaveLength(16);
    expect(plan.slice(0, 4).map((item) => item.offsetDays)).toEqual([7, 3, 1, 0]);
    expect(plan.slice(0, 4).every((item) => item.renewalDate === '2026-12-15')).toBe(true);
    expect(new Date(plan[0]!.triggerAt).getHours()).toBe(9);
  });

  it('skips paused subscriptions and expired dates that cannot be advanced', () => {
    const paused = stateWith({ status: 'paused' });
    expect(
      buildReminderPlan(paused.subscriptions, {
        today: '2026-12-01',
        now: new Date(2026, 11, 1)
      })
    ).toHaveLength(0);
  });

  it('advances a past renewal before planning', () => {
    const state = stateWith({ nextDate: '2026-11-15' });
    const plan = buildReminderPlan(state.subscriptions, {
      today: '2026-12-01',
      now: new Date(2026, 11, 1)
    });
    expect(plan.map((item) => item.renewalDate)).toContain('2026-12-15');
    expect(plan.every((item) => new Date(item.triggerAt).getTime() > new Date(2026, 11, 1).getTime())).toBe(
      true
    );
  });

  it('respects the horizon and the hard limit', () => {
    const state = stateWith({ nextDate: '2027-06-01' });
    expect(
      buildReminderPlan(state.subscriptions, {
        today: '2026-12-01',
        now: new Date(2026, 11, 1),
        horizonDays: 120
      })
    ).toHaveLength(0);

    const busy = stateWith();
    busy.subscriptions.push(
      newSubscription({
        name: 'Spotify',
        price: 15,
        currency: 'CNY',
        cycle: 'monthly',
        nextDate: '2026-12-18',
        category: 'music'
      })
    );
    const limited = buildReminderPlan(busy.subscriptions, {
      today: '2026-12-01',
      now: new Date(2026, 11, 1),
      limit: 2
    });
    expect(limited).toHaveLength(2);
  });
});
