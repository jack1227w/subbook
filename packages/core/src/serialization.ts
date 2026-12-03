import { CATEGORIES } from './constants';
import { categoryById } from './catalog';
import { addDaysISO, todayISO } from './dates';
import { decimalsFor, formatAmount, monthlyCNY } from './money';
import { cycleLabel, isActive } from './subscriptions';
import { defaultState, newSubscription } from './state';
import type { AppState, CategoryId, CycleId, SubscriptionStatus } from './types';

export function exportJSON(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function csvEscape(value: unknown): string {
  let text = String(value ?? '');
  // Avoid Excel formula injection (`=`, `+`, `-`, `@` prefixes).
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCSV(state: AppState, _today?: string): string {
  const currencies = state.currencies;
  const rows: Array<Array<string | number>> = [
    ['名称', '分类', '价格', '币种', '周期', '下次续费日', '状态', '月均(人民币)', '备注']
  ];
  for (const subscription of state.subscriptions) {
    rows.push([
      subscription.name,
      categoryById(subscription.category).name,
      Number(subscription.price).toFixed(decimalsFor(subscription.currency)),
      subscription.currency,
      cycleLabel(subscription),
      subscription.nextDate,
      isActive(subscription) ? '活跃' : '已暂停',
      (isActive(subscription) ? monthlyCNY(subscription, currencies) : 0).toFixed(2),
      subscription.notes || ''
    ]);
  }
  return `\uFEFF${rows.map((row) => row.map(csvEscape).join(',')).join('\r\n')}\r\n`;
}

interface SampleItem {
  name: string;
  category: CategoryId;
  price: number;
  currency: string;
  cycle: CycleId;
  nextDate: number;
  notes?: string;
  status?: SubscriptionStatus;
}

export function sampleState(today?: string): AppState {
  const base = today ?? todayISO();
  const state = defaultState();
  const items: SampleItem[] = [
    {
      name: 'Netflix',
      category: 'video',
      price: 68,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: -2,
      notes: '标准套餐'
    },
    { name: '腾讯视频', category: 'video', price: 25, currency: 'CNY', cycle: 'monthly', nextDate: 1 },
    {
      name: '得到',
      category: 'study',
      price: 19.9,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: 2,
      notes: '听书会员'
    },
    {
      name: 'Spotify',
      category: 'music',
      price: 15,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: 6,
      notes: '学生套餐'
    },
    {
      name: 'ChatGPT Plus',
      category: 'software',
      price: 20,
      currency: 'USD',
      cycle: 'monthly',
      nextDate: 5,
      notes: '按月订阅'
    },
    {
      name: 'iCloud+',
      category: 'cloud',
      price: 21,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: 12,
      notes: '200GB'
    },
    {
      name: '阿里云服务器',
      category: 'cloud',
      price: 99,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: 18,
      notes: '轻量应用服务器'
    },
    {
      name: 'Notion',
      category: 'software',
      price: 10,
      currency: 'USD',
      cycle: 'monthly',
      nextDate: 25,
      notes: 'Plus 版'
    },
    {
      name: 'Adobe 摄影计划',
      category: 'software',
      price: 88,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: 40,
      notes: 'Lightroom + Photoshop'
    },
    {
      name: 'Xbox Game Pass',
      category: 'game',
      price: 59,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: 55,
      notes: '主机版'
    },
    { name: '健身年卡', category: 'life', price: 2980, currency: 'CNY', cycle: 'yearly', nextDate: 120 },
    {
      name: '域名续费',
      category: 'other',
      price: 12,
      currency: 'USD',
      cycle: 'yearly',
      nextDate: 200,
      notes: 'jack.studio'
    },
    {
      name: '机械键盘分期',
      category: 'other',
      price: 60,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: 9,
      status: 'paused',
      notes: '暂停中的例子'
    }
  ];

  for (const item of items) {
    state.subscriptions.push(
      newSubscription({
        name: item.name,
        category: item.category,
        price: item.price,
        currency: item.currency,
        cycle: item.cycle,
        nextDate: addDaysISO(base, item.nextDate) ?? base,
        notes: item.notes,
        status: item.status ?? 'active'
      })
    );
  }
  return state;
}
