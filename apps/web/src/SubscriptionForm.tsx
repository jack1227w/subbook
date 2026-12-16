import { useEffect, useState } from 'react';
import {
  CATEGORIES,
  CURRENCIES,
  CYCLES,
  addMonthsISO,
  newSubscription,
  parseISO,
  todayISO,
  validateSubscription,
  type Subscription,
  type SubscriptionStatus
} from '@subbook/core';
import { categoryName, t } from '@subbook/i18n';
import { CloseIcon } from './icons';

interface FormState {
  name: string;
  price: string;
  currency: string;
  cycle: string;
  customDays: string;
  nextDate: string;
  category: string;
  notes: string;
  paused: boolean;
}

interface Props {
  subscription: Subscription | null;
  onSave: (subscription: Subscription) => void;
  onClose: () => void;
}

function initialState(subscription: Subscription | null): FormState {
  if (subscription) {
    return {
      name: subscription.name,
      price: String(subscription.price),
      currency: subscription.currency,
      cycle: subscription.cycle,
      customDays: subscription.customDays ? String(subscription.customDays) : '',
      nextDate: subscription.nextDate,
      category: subscription.category,
      notes: subscription.notes,
      paused: subscription.status === 'paused'
    };
  }
  return {
    name: '',
    price: '',
    currency: 'CNY',
    cycle: 'monthly',
    customDays: '',
    nextDate: addMonthsISO(todayISO(), 1) ?? todayISO(),
    category: 'other',
    notes: '',
    paused: false
  };
}

export default function SubscriptionForm({ subscription, onSave, onClose }: Props) {
  const [form, setForm] = useState<FormState>(() => initialState(subscription));
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const status: SubscriptionStatus = form.paused ? 'paused' : 'active';
    const result = validateSubscription({ ...form, status }, { currencies: CURRENCIES, today: todayISO() });
    if (!result.ok || !result.value) {
      setErrors(result.errors);
      return;
    }
    const value = result.value;
    if (subscription) {
      const dateChanged = subscription.nextDate !== value.nextDate;
      const updated: Subscription = {
        ...subscription,
        ...value,
        anchorDay: dateChanged
          ? (parseISO(value.nextDate)?.getDate() ?? subscription.anchorDay)
          : subscription.anchorDay,
        updatedAt: new Date().toISOString(),
        history: subscription.history ?? []
      };
      onSave(updated);
    } else {
      onSave(newSubscription(value));
    }
  };

  return (
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <header className="modal-head">
          <div>
            <h2 id="form-title">{subscription ? t('编辑订阅') : t('新增订阅')}</h2>
            <p>{subscription ? t('改完保存，统计立刻更新') : t('记一笔，续费前心里有数')}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label={t('关闭')}>
            <CloseIcon />
          </button>
        </header>

        <form className="form-grid" onSubmit={submit} noValidate>
          <label className="field field-full">
            <span>{t('名称')}</span>
            <input
              autoFocus
              value={form.name}
              onChange={(event) => set('name', event.target.value)}
              placeholder={t('比如 Netflix、iCloud+')}
              maxLength={40}
            />
            {errors.name && <em className="field-error">{t(errors.name)}</em>}
          </label>

          <label className="field">
            <span>{t('价格')}</span>
            <input
              value={form.price}
              onChange={(event) => set('price', event.target.value)}
              inputMode="decimal"
              placeholder="0.00"
            />
            {errors.price && <em className="field-error">{t(errors.price)}</em>}
          </label>

          <label className="field">
            <span>{t('币种')}</span>
            <select value={form.currency} onChange={(event) => set('currency', event.target.value)}>
              {CURRENCIES.map((currency) => (
                <option value={currency.code} key={currency.code}>
                  {currency.symbol} {currency.code}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>{t('续费周期')}</span>
            <select value={form.cycle} onChange={(event) => set('cycle', event.target.value)}>
              {CYCLES.map((cycle) => (
                <option value={cycle.id} key={cycle.id}>
                  {t(cycle.label)}
                </option>
              ))}
            </select>
            {errors.cycle && <em className="field-error">{t(errors.cycle)}</em>}
          </label>

          {form.cycle === 'custom' ? (
            <label className="field">
              <span>{t('每隔多少天')}</span>
              <input
                value={form.customDays}
                onChange={(event) => set('customDays', event.target.value)}
                inputMode="numeric"
                placeholder="30"
              />
              {errors.customDays && <em className="field-error">{t(errors.customDays)}</em>}
            </label>
          ) : (
            <label className="field">
              <span>{t('下次续费日')}</span>
              <input
                type="date"
                value={form.nextDate}
                onChange={(event) => set('nextDate', event.target.value)}
              />
              {errors.nextDate && <em className="field-error">{t(errors.nextDate)}</em>}
            </label>
          )}

          {form.cycle === 'custom' && (
            <label className="field">
              <span>{t('下次续费日')}</span>
              <input
                type="date"
                value={form.nextDate}
                onChange={(event) => set('nextDate', event.target.value)}
              />
              {errors.nextDate && <em className="field-error">{t(errors.nextDate)}</em>}
            </label>
          )}

          <label className="field">
            <span>{t('分类')}</span>
            <select value={form.category} onChange={(event) => set('category', event.target.value)}>
              {CATEGORIES.map((category) => (
                <option value={category.id} key={category.id}>
                  {categoryName(category.id)}
                </option>
              ))}
            </select>
          </label>

          <label className="field field-full">
            <span>{t('备注（可选）')}</span>
            <input
              value={form.notes}
              onChange={(event) => set('notes', event.target.value)}
              placeholder={t('套餐名、账号、取消方式…')}
              maxLength={500}
            />
          </label>

          <label className="switch-row field-full">
            <input
              type="checkbox"
              checked={form.paused}
              onChange={(event) => set('paused', event.target.checked)}
            />
            <i className="switch" />
            <span>{t('暂停这个订阅（不计入支出，也不提醒）')}</span>
          </label>

          <footer className="modal-foot field-full">
            <button type="button" className="button ghost" onClick={onClose}>
              {t('取消')}
            </button>
            <button type="submit" className="button primary">
              {t('保存')}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
