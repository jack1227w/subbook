import { describe, expect, it } from 'vitest';
import { defaultState, newSubscription } from '@subbook/core';
import {
  categoryName,
  currencyName,
  cycleName,
  detectLocale,
  formatCompactMoney,
  formatDate,
  formatMonthLabel,
  localizeSampleState,
  renewalText,
  setLocale,
  t,
  translate
} from '../src/index';

describe('i18n', () => {
  it('detects Chinese and English browser languages', () => {
    expect(detectLocale(['zh-CN', 'en-US'])).toBe('zh');
    expect(detectLocale(['en-US', 'zh'])).toBe('en');
    expect(detectLocale(['fr-FR'])).toBe('en');
    expect(detectLocale([])).toBe('en');
  });

  it('translates and interpolates using the active locale', () => {
    expect(translate('en', '订阅清单')).toBe('Subscriptions');
    expect(translate('zh', '订阅清单')).toBe('订阅清单');
    setLocale('en');
    expect(
      t('共 {total} 个 · 活跃 {active} 个 · 每月 {monthly}', {
        total: 3,
        active: 2,
        monthly: '¥30.00'
      })
    ).toBe('Total 3 · Active 2 · Monthly ¥30.00');
  });

  it('handles English plural forms', () => {
    setLocale('en');
    expect(t('{count} 个订阅', { count: 1 })).toBe('1 subscription');
    expect(t('{count} 个订阅', { count: 2 })).toBe('2 subscriptions');
    expect(t('已导入 {count} 个订阅', { count: 1 })).toBe('Imported 1 subscription');
    expect(t('已导入 {count} 个订阅', { count: 4 })).toBe('Imported 4 subscriptions');
    expect(t('{name} {days} 天后续费', { name: 'Netflix', days: 1 })).toBe('Netflix renews in 1 day');
    expect(t('{name} {days} 天后续费', { name: 'Netflix', days: 3 })).toBe('Netflix renews in 3 days');
  });

  it('localizes category, currency and cycle labels', () => {
    setLocale('en');
    expect(categoryName('video')).toBe('Video');
    expect(currencyName('USD')).toBe('US dollar');
    expect(cycleName({ cycle: 'yearly' })).toBe('Yearly');
    expect(cycleName({ cycle: 'custom', customDays: 14 })).toBe('Every 14 days');
    setLocale('zh');
    expect(categoryName('video')).toBe('影音');
    expect(cycleName({ cycle: 'yearly' })).toBe('每年');
  });

  it('localizes renewal states and dates', () => {
    setLocale('en');
    expect(renewalText({ status: 'active', nextDate: '2026-12-20' }, '2026-12-16')).toBe('in 4 days');
    expect(renewalText({ status: 'active', nextDate: '2026-12-17' }, '2026-12-16')).toBe('in 1 day');
    expect(renewalText({ status: 'active', nextDate: '2026-12-16' }, '2026-12-16')).toBe('Due today');
    expect(renewalText({ status: 'active', nextDate: '2026-12-14' }, '2026-12-16')).toBe('2 days overdue');
    expect(renewalText({ status: 'paused', nextDate: '2026-12-20' }, '2026-12-16')).toBe('Paused');
    expect(formatDate('2026-12-20', '2026-12-16')).toBe('Dec 20');
    expect(formatDate('2027-01-03', '2026-12-16')).toBe('Jan 3, 2027');
    expect(formatMonthLabel('2026-12')).toBe('Dec');
    expect(formatCompactMoney(12000)).toBe('¥12.0k');
  });

  it('translates importer warnings and dynamic messages', () => {
    setLocale('en');
    expect(t('第 2 条不是对象，已跳过')).toBe('Row 2: not an object, skipped');
    expect(t('第 3 行「Netflix」没有可识别的价格，已跳过')).toBe(
      'Row 3 "Netflix": no recognizable price, skipped'
    );
    expect(t('本机已有「Spotify」')).toBe('Already on this device: "Spotify"');
    expect(t('没有识别到日期，已按今天 + 一个周期估算')).toBe(
      'No date detected; estimated as today + one cycle'
    );
  });

  it('translates validation and API errors', () => {
    setLocale('en');
    expect(t('给订阅起个名字')).toBe('Give the subscription a name');
    expect(t('baseVersion 必须是非负整数')).toBe('baseVersion must be a non-negative integer');
    expect(t('邮箱或密码不对')).toBe('Wrong email or password');
    setLocale('zh');
    expect(t('给订阅起个名字')).toBe('给订阅起个名字');
  });

  it('localizes demo sample names and notes', () => {
    const state = defaultState();
    state.subscriptions.push(
      newSubscription({
        name: '腾讯视频',
        price: 25,
        currency: 'CNY',
        cycle: 'monthly',
        nextDate: '2026-12-20',
        category: 'video',
        notes: '学生套餐'
      })
    );
    const english = localizeSampleState('en', state);
    expect(english.subscriptions[0]!.name).toBe('Tencent Video');
    expect(english.subscriptions[0]!.notes).toBe('Student plan');
    expect(localizeSampleState('zh', state).subscriptions[0]!.name).toBe('腾讯视频');
  });
});
