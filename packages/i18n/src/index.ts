import {
  CURRENCIES,
  categoryById,
  cycleById,
  formatAmount,
  formatCNY,
  formatCompactCNY,
  formatDateCN,
  parseISO,
  periodInfo,
  renewalState,
  todayISO,
  type AppState,
  type Subscription,
  type SubscriptionLike
} from '@subbook/core';
import { EN } from './catalog';

export type Locale = 'zh' | 'en';
export type Params = Record<string, string | number>;

let currentLocale: Locale = 'en';

export function normalizeLocale(value?: string | null): Locale {
  return value && /^zh\b/i.test(value.trim()) ? 'zh' : 'en';
}

export function detectLocale(languages?: readonly string[]): Locale {
  const list =
    languages ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
      : []);
  for (const language of list) {
    if (/^zh\b/i.test(language)) return 'zh';
    if (/^en\b/i.test(language)) return 'en';
  }
  return 'en';
}

export function setLocale(locale: Locale): void {
  currentLocale = locale;
}

export function getLocale(): Locale {
  return currentLocale;
}

function interpolate(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}

function pluralizeEnglish(template: string, params: Params): string {
  return template.replace(
    /\{(\w+), plural, one \{([^}]*)\} other \{([^}]*)\}\}/g,
    (_match, key: string, one: string, other: string) => {
      const count = Number(params[key]);
      return (count === 1 ? one : other).replace(/#/g, String(Number.isFinite(count) ? count : 0));
    }
  );
}

const DYNAMIC_PATTERNS: Array<[RegExp, string]> = [
  [/^第 (\d+) 条不是对象，已跳过$/, 'Row {1}: not an object, skipped'],
  [/^第 (\d+) 条没有名称，已跳过$/, 'Row {1}: missing name, skipped'],
  [/^「(.+)」没有有效价格，已跳过$/, '"{1}": no valid price, skipped'],
  [/^第 (\d+) 行「(.+)」没有可识别的价格，已跳过$/, 'Row {1} "{2}": no recognizable price, skipped'],
  [/^本机已有「(.+)」$/, 'Already on this device: "{1}"'],
  [/^已导入 (\d+) 个订阅$/, 'Imported {1} subscription(s)'],
  [/^续费提醒已开启，排了 (\d+) 条$/, 'Renewal reminders on, {1} scheduled'],
  [/^已排 (\d+) 条$/, '{1} scheduled'],
  [/^\d+ 个已过期$/, 'overdue']
];

function dynamicEnglish(source: string): string | null {
  for (const [pattern, template] of DYNAMIC_PATTERNS) {
    const match = pattern.exec(source);
    if (!match) continue;
    return template.replace(/\{(\d+)\}/g, (_all, index: string) => match[Number(index)] ?? '');
  }
  return null;
}

export function translate(locale: Locale, source: string, params: Params = {}): string {
  if (locale !== 'en') return interpolate(source, params);
  const english = EN[source] ?? dynamicEnglish(source) ?? source;
  return interpolate(pluralizeEnglish(english, params), params);
}

/** Translate using the active locale (set by the app shell). */
export function t(source: string, params: Params = {}): string {
  return translate(currentLocale, source, params);
}

export function categoryName(id?: string | null): string {
  return t(categoryById(id).name);
}

export function currencyName(code: string): string {
  const definition = CURRENCIES.find((item) => item.code === code.toUpperCase());
  return definition ? t(definition.name) : code;
}

export function cycleName(
  subscription: Pick<SubscriptionLike, 'cycle'> & { customDays?: number | null }
): string {
  const cycle = cycleById(subscription.cycle);
  const info = periodInfo(subscription);
  if (!cycle || cycle.id === 'custom') return t('每 {days} 天', { days: info.days ?? 30 });
  return t(cycle.label);
}

export function renewalText(
  subscription: Pick<SubscriptionLike, 'status' | 'nextDate'> | null | undefined,
  today?: string
): string {
  const state = renewalState(subscription, today);
  if (state.tone === 'paused') return t('已暂停');
  if (state.days === null) return t('日期无效');
  if (state.days < 0) {
    const days = -state.days;
    return days === 1 ? t('已过期 1 天') : t('已过期 {days} 天', { days });
  }
  if (state.days === 0) return t('今天扣费');
  return state.days === 1 ? t('1 天后') : t('{days} 天后', { days: state.days });
}

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(iso: string, today?: string): string {
  if (currentLocale !== 'en') return formatDateCN(iso, today);
  const date = parseISO(iso);
  if (!date) return '—';
  const base = parseISO(today ?? todayISO());
  const sameYear = Boolean(base) && date.getFullYear() === base!.getFullYear();
  const month = EN_MONTHS[date.getMonth()];
  return sameYear ? `${month} ${date.getDate()}` : `${month} ${date.getDate()}, ${date.getFullYear()}`;
}

export function formatMonthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number);
  if (!year || !month) return key;
  return currentLocale === 'zh' ? `${month}月` : (EN_MONTHS[month - 1] ?? key);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return t('还没同步过');
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(currentLocale === 'zh' ? 'zh-CN' : 'en-US', {
    month: currentLocale === 'zh' ? 'numeric' : 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatCompactMoney(amount: number): string {
  if (currentLocale !== 'en') return formatCompactCNY(amount);
  const numeric = Number(amount) || 0;
  if (Math.abs(numeric) >= 1_000_000) return `¥${(numeric / 1_000_000).toFixed(1)}M`;
  if (Math.abs(numeric) >= 1_000) return `¥${(numeric / 1_000).toFixed(1)}k`;
  return `¥${Math.round(numeric)}`;
}

export function money(amount: number, currency: string): string {
  return formatAmount(amount, currency);
}

export function cny(amount: number, options?: { decimals?: number }): string {
  return formatCNY(amount, options ?? { decimals: 2 });
}

const SAMPLE_NAMES: Record<string, string> = {
  腾讯视频: 'Tencent Video',
  得到: 'Dedao',
  阿里云服务器: 'Alibaba Cloud',
  'Adobe 摄影计划': 'Adobe Photography Plan',
  健身年卡: 'Annual gym pass',
  域名续费: 'Domain renewal',
  机械键盘分期: 'Mechanical keyboard installments'
};

const SAMPLE_NOTES: Record<string, string> = {
  标准套餐: 'Standard plan',
  听书会员: 'Audiobook membership',
  学生套餐: 'Student plan',
  按月订阅: 'Monthly plan',
  轻量应用服务器: 'Lightweight server',
  'Plus 版': 'Plus',
  主机版: 'Console',
  暂停中的例子: 'Paused example'
};

export function localizeSampleState(locale: Locale, state: AppState): AppState {
  if (locale !== 'en') return state;
  return {
    ...state,
    subscriptions: state.subscriptions.map((subscription) => ({
      ...subscription,
      name: SAMPLE_NAMES[subscription.name] ?? subscription.name,
      notes: subscription.notes
        ? (SAMPLE_NOTES[subscription.notes] ?? subscription.notes)
        : subscription.notes
    }))
  };
}

export { EN };
