import { useEffect, useMemo, useState } from 'react';
import {
  categoryBreakdown,
  categoryById,
  filterSubs,
  formatAmount,
  formatCNY,
  monthlyCNY,
  newSubscription,
  projectMonths,
  renewalState,
  sampleState,
  sortSubs,
  toCSV,
  todayISO,
  totals,
  type AppState,
  type SortMode,
  type Subscription
} from '@subbook/core';
import {
  categoryName,
  cycleName,
  formatCompactMoney,
  formatDate,
  formatMonthLabel,
  localizeSampleState,
  renewalText,
  setLocale,
  t,
  type Locale
} from '@subbook/i18n';
import type { ImportCandidate } from '@subbook/importers';
import ImportDialog from './ImportDialog';
import SubscriptionForm from './SubscriptionForm';
import SyncPanel, { ConflictDialog } from './SyncPanel';
import {
  DownloadIcon,
  EditIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  UploadIcon
} from './icons';
import { applyDocumentLocale, initialLocale, persistLocale } from './locale';
import { clearState, loadState, saveState } from './storage';
import { useCloudSync } from './useCloudSync';

function initialAppState(locale: Locale): AppState {
  const state = loadState();
  if (state.subscriptions.length > 0) return state;
  const params = new URLSearchParams(window.location.search);
  return params.get('demo') === '1' ? localizeSampleState(locale, sampleState()) : state;
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 800);
}

function hexTint(color: string, alpha: string): string {
  const hex = color.replace('#', '');
  return `#${hex}${alpha}`;
}

export default function App() {
  const [locale, setLocaleState] = useState<Locale>(() => initialLocale());
  setLocale(locale);
  const [state, setState] = useState<AppState>(() => initialAppState(locale));
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('renewal');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [syncOpen, setSyncOpen] = useState(false);

  const sync = useCloudSync(state, setState);
  const today = useMemo(() => todayISO(), []);
  const demoMode = useMemo(() => new URLSearchParams(window.location.search).get('demo') === '1', []);
  const sortLabels: Record<SortMode, string> = {
    renewal: t('按续费日'),
    price: t('按月均价格'),
    name: t('按名称'),
    created: t('最近添加')
  };

  const changeLocale = (next: Locale) => {
    persistLocale(next);
    setLocaleState(next);
    setLocale(next);
    applyDocumentLocale(next);
    if (demoMode) {
      setState(localizeSampleState(next, sampleState()));
      setToast(t('已重置演示数据'));
    }
  };

  useEffect(() => {
    applyDocumentLocale(locale);
  }, [locale]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('import') === '1') setImportOpen(true);
    if (params.get('add') === '1') setFormOpen(true);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const summary = useMemo(() => totals(state.subscriptions, state.currencies, today), [state, today]);
  const categories = useMemo(() => categoryBreakdown(state.subscriptions, state.currencies), [state]);
  const months = useMemo(
    () => projectMonths(state.subscriptions, state.currencies, 6, today),
    [state, today]
  );
  const filtered = useMemo(
    () =>
      sortSubs(filterSubs(state.subscriptions, { type: 'all' }, query, today), sort, today, state.currencies),
    [state, query, sort, today]
  );
  const monthMax = Math.max(1, ...months.map((month) => month.amount));
  const monthTotal = months.reduce((sum, month) => sum + month.amount, 0);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (subscription: Subscription) => {
    setEditing(subscription);
    setFormOpen(true);
  };

  const saveSubscription = (subscription: Subscription) => {
    setState((current) => {
      const exists = current.subscriptions.some((item) => item.id === subscription.id);
      return {
        ...current,
        subscriptions: exists
          ? current.subscriptions.map((item) => (item.id === subscription.id ? subscription : item))
          : [...current.subscriptions, subscription]
      };
    });
    setFormOpen(false);
    setEditing(null);
    setToast(editing ? t('已更新订阅') : t('已添加订阅'));
  };

  const deleteSubscription = (subscription: Subscription) => {
    if (!window.confirm(t('删除「{name}」？', { name: subscription.name }))) return;
    setState((current) => ({
      ...current,
      subscriptions: current.subscriptions.filter((item) => item.id !== subscription.id)
    }));
    setToast(t('已删除订阅'));
  };

  const toggleSubscription = (subscription: Subscription) => {
    const paused = subscription.status === 'paused';
    setState((current) => ({
      ...current,
      subscriptions: current.subscriptions.map((item) =>
        item.id === subscription.id
          ? { ...item, status: paused ? 'active' : 'paused', updatedAt: new Date().toISOString() }
          : item
      )
    }));
    setToast(paused ? t('已恢复订阅') : t('已暂停订阅'));
  };

  const importCandidates = (candidates: ImportCandidate[]) => {
    const created = candidates.map((candidate) =>
      newSubscription({
        name: candidate.name,
        price: candidate.price,
        currency: candidate.currency,
        cycle: candidate.cycle,
        customDays: candidate.customDays,
        nextDate: candidate.nextDate,
        category: candidate.category,
        notes: candidate.notes
      })
    );
    setState((current) => ({ ...current, subscriptions: [...current.subscriptions, ...created] }));
    setImportOpen(false);
    setToast(t('已导入 {count} 个订阅', { count: created.length }));
  };

  const exportJson = () => {
    downloadText(`subbook-${today}.json`, JSON.stringify(state, null, 2), 'application/json');
    setToast(t('已导出 JSON'));
  };

  const exportCsv = () => {
    downloadText(`subbook-${today}.csv`, toCSV(state, today), 'text/csv;charset=utf-8');
    setToast(t('已导出 CSV'));
  };

  const resetLocalData = () => {
    if (!window.confirm(t('清空本机所有订阅？这个操作不可撤销。'))) return;
    clearState();
    setState((current) => ({ ...current, subscriptions: [] }));
    setToast(t('已清空本机数据'));
  };

  const resetDemo = () => {
    setState(localizeSampleState(locale, sampleState()));
    setToast(t('已重置演示数据'));
  };

  const hasAny = state.subscriptions.length > 0;
  const syncLabel = !sync.session
    ? t('仅本机')
    : sync.status === 'conflict'
      ? t('同步冲突')
      : sync.status === 'syncing'
        ? t('同步中')
        : sync.status === 'error'
          ? t('同步异常')
          : sync.pending
            ? t('待同步')
            : t('已同步 v{version}', { version: sync.session.version });

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">¥</span>
          <span>
            <strong>SubBook</strong>
            <small>{t('本地优先 · 订阅管理')}</small>
          </span>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="language-toggle"
            onClick={() => changeLocale(locale === 'zh' ? 'en' : 'zh')}
            title={t('切换语言')}
            aria-label={t('切换语言')}
          >
            {locale === 'zh' ? 'EN' : '中文'}
          </button>
          {demoMode ? (
            <span className="demo-chip">{t('演示模式')}</span>
          ) : (
            <button
              type="button"
              className={`local-chip ${sync.session ? 'is-connected' : ''} ${sync.status === 'conflict' ? 'is-conflict' : ''}`}
              onClick={() => setSyncOpen(true)}
              title={t('账号与同步')}
            >
              <i />
              {syncLabel}
            </button>
          )}
          <button type="button" className="button ghost" onClick={() => setImportOpen(true)}>
            <UploadIcon /> {t('导入')}
          </button>
          <button type="button" className="button primary" onClick={openAdd}>
            <PlusIcon /> {t('新增订阅')}
          </button>
        </div>
      </header>

      {demoMode ? (
        <div className="demo-banner">
          <span>{t('这是交互演示：示例数据只保存在当前浏览器，不会上传。')}</span>
          <button type="button" className="link-button" onClick={resetDemo}>
            {t('重置示例')}
          </button>
        </div>
      ) : null}

      <main>
        <section className="page-heading">
          <div>
            <span className="eyebrow">{t('你的订阅')}</span>
            <h1>{t('订阅清单')}</h1>
            <p>
              {t('共 {total} 个 · 活跃 {active} 个 · 每月 {monthly}', {
                total: summary.totalCount,
                active: summary.activeCount,
                monthly: formatCNY(summary.monthly)
              })}
            </p>
          </div>
          <div className="heading-note">
            <span>{demoMode ? t('演示数据，刷新可重置') : t('数据只在这个浏览器里')}</span>
            <span>{demoMode ? t('所有操作都在本地') : t('还没有账号，也不需要')}</span>
          </div>
        </section>

        <section className="stats-grid" aria-label={t('支出概览')}>
          <article className="stat stat-hero">
            <span>{t('每月支出')}</span>
            <strong>{formatCNY(summary.monthly)}</strong>
            <small>{t('按 {count} 个活跃订阅折算', { count: summary.activeCount })}</small>
          </article>
          <article className="stat">
            <span>{t('每年支出')}</span>
            <strong>{formatCNY(summary.yearly)}</strong>
            <small>{t('含不同周期折算')}</small>
          </article>
          <article className="stat">
            <span>{t('活跃订阅')}</span>
            <strong>{summary.activeCount}</strong>
            <small>
              {t('共 {total} 个 · 暂停 {paused} 个', {
                total: summary.totalCount,
                paused: summary.pausedCount
              })}
            </small>
          </article>
          <article className="stat">
            <span>{t('7 天内续费')}</span>
            <strong>{summary.dueSoon}</strong>
            <small className={summary.overdue > 0 ? 'danger-text' : ''}>
              {summary.overdue > 0
                ? t('另有 {overdue} 个已过期', { overdue: summary.overdue })
                : summary.dueSoon > 0
                  ? t('记得确认扣款')
                  : t('没有要扣费的')}
            </small>
          </article>
        </section>

        <div className="content-grid">
          <section className="panel list-panel">
            <header className="panel-head">
              <div>
                <span className="eyebrow">{t('概览')}</span>
                <h2>{t('全部订阅')}</h2>
              </div>
              <div className="list-tools">
                <label className="search-box">
                  <SearchIcon />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('搜索名称、分类、备注…')}
                    aria-label={t('搜索订阅')}
                  />
                </label>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortMode)}
                  aria-label={t('排序')}
                >
                  {(Object.keys(sortLabels) as SortMode[]).map((mode) => (
                    <option value={mode} key={mode}>
                      {sortLabels[mode]}
                    </option>
                  ))}
                </select>
              </div>
            </header>

            {!hasAny ? (
              <div className="empty-state">
                <div className="empty-art">¥</div>
                <h2>{t('从第一笔订阅开始')}</h2>
                <p>{t('手动记一笔，或者把收据/CSV 导进来。数据只留在这个浏览器。')}</p>
                <div className="empty-actions">
                  <button type="button" className="button primary" onClick={openAdd}>
                    <PlusIcon /> {t('新增订阅')}
                  </button>
                  <button type="button" className="button ghost" onClick={() => setImportOpen(true)}>
                    <UploadIcon /> {t('导入')}
                  </button>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="empty-state compact">
                <h2>{t('没有匹配的订阅')}</h2>
                <button type="button" className="link-button" onClick={() => setQuery('')}>
                  {t('清除搜索')}
                </button>
              </div>
            ) : (
              <div className="subscription-list">
                {filtered.map((subscription) => {
                  const category = categoryById(subscription.category);
                  const renewal = renewalState(subscription, today);
                  const paused = subscription.status === 'paused';
                  return (
                    <article
                      className={`sub-row ${paused ? 'is-paused' : ''}`}
                      key={subscription.id}
                      onClick={() => openEdit(subscription)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          openEdit(subscription);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div
                        className="avatar"
                        style={{ background: hexTint(category.color, '1F'), color: category.color }}
                      >
                        {categoryName(subscription.category).slice(0, 1)}
                      </div>
                      <div className="row-main">
                        <div className="row-name">
                          {subscription.name}
                          {paused && <em>{t('已暂停')}</em>}
                        </div>
                        <div className="row-meta">
                          {categoryName(subscription.category)} · {cycleName(subscription)}
                          {subscription.notes ? ` · ${subscription.notes}` : ''}
                        </div>
                      </div>
                      <div className="row-price">
                        <strong>{formatAmount(subscription.price, subscription.currency)}</strong>
                        <span>
                          {t('≈ {amount}/月', {
                            amount: formatCNY(monthlyCNY(subscription, state.currencies))
                          })}
                        </span>
                      </div>
                      <div className="row-renew">
                        <span className={renewal.tone === 'danger' ? 'danger-text' : ''}>
                          {formatDate(subscription.nextDate, today)}
                        </span>
                        <em className={`badge ${renewal.tone}`}>{renewalText(subscription, today)}</em>
                      </div>
                      <div className="row-actions">
                        <button
                          type="button"
                          title={t('编辑')}
                          aria-label={t('编辑 {name}', { name: subscription.name })}
                          onClick={(event) => {
                            event.stopPropagation();
                            openEdit(subscription);
                          }}
                        >
                          <EditIcon />
                        </button>
                        <button
                          type="button"
                          title={paused ? t('恢复') : t('暂停')}
                          aria-label={paused ? t('恢复订阅') : t('暂停订阅')}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleSubscription(subscription);
                          }}
                        >
                          {paused ? <PlayIcon /> : <PauseIcon />}
                        </button>
                        <button
                          type="button"
                          title={t('删除')}
                          aria-label={t('删除 {name}', { name: subscription.name })}
                          onClick={(event) => {
                            event.stopPropagation();
                            deleteSubscription(subscription);
                          }}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="side-panels">
            <section className="panel">
              <header className="panel-head compact-head">
                <h2>{t('分类占比')}</h2>
                <span className="muted">{t('按每月折算')}</span>
              </header>
              {categories.list.length === 0 ? (
                <p className="panel-empty">{t('还没有活跃订阅')}</p>
              ) : (
                <div className="category-list">
                  {categories.list.map((category) => (
                    <div className="category-row" key={category.id}>
                      <span className="dot" style={{ background: category.color }} />
                      <span className="category-name">{categoryName(category.id)}</span>
                      <span className="category-amount">{formatCNY(category.monthly)}</span>
                      <span className="category-pct">{category.pct.toFixed(0)}%</span>
                      <span className="category-track">
                        <i style={{ width: `${category.pct}%`, background: category.color }} />
                      </span>
                    </div>
                  ))}
                  <div className="category-total">
                    <span>{t('每月合计')}</span>
                    <strong>{formatCNY(categories.total)}</strong>
                  </div>
                </div>
              )}
            </section>

            <section className="panel">
              <header className="panel-head compact-head">
                <h2>{t('未来 6 个月')}</h2>
                <span className="muted">{t('按续费日估算')}</span>
              </header>
              <div className="months">
                {months.map((month, index) => (
                  <div
                    className={`month ${index === 0 ? 'is-now' : ''}`}
                    key={month.key}
                    title={`${formatMonthLabel(month.key)} · ${formatCNY(month.amount)}`}
                  >
                    <span className="month-value">
                      {month.amount > 0 ? formatCompactMoney(month.amount) : ''}
                    </span>
                    <span className="month-track">
                      <i
                        style={{
                          height: `${monthMax > 0 ? Math.max(4, Math.round((month.amount / monthMax) * 100)) : 4}%`
                        }}
                      />
                    </span>
                    <span className="month-label">{formatMonthLabel(month.key)}</span>
                  </div>
                ))}
              </div>
              <p className="panel-foot">
                {t('合计 {total} · 月均 {average}', {
                  total: formatCNY(monthTotal),
                  average: formatCNY(monthTotal / months.length)
                })}
              </p>
            </section>
          </aside>
        </div>
      </main>

      <footer className="app-footer">
        <span>
          {sync.session
            ? t('已连接 {email} · 本地优先', { email: sync.session.email })
            : t('本地优先 · 数据只保存在这个浏览器 · 还没有账号/同步')}
        </span>
        <div className="footer-actions">
          <button type="button" className="link-button" onClick={exportJson}>
            <DownloadIcon /> {t('导出 JSON')}
          </button>
          <button type="button" className="link-button" onClick={exportCsv}>
            <DownloadIcon /> {t('导出 CSV')}
          </button>
          <button type="button" className="link-button danger-link" onClick={resetLocalData}>
            {t('清空本机数据')}
          </button>
        </div>
      </footer>

      {formOpen && (
        <SubscriptionForm
          subscription={editing}
          onSave={saveSubscription}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}
      {importOpen && (
        <ImportDialog
          subscriptions={state.subscriptions}
          onImport={importCandidates}
          onClose={() => setImportOpen(false)}
        />
      )}
      {syncOpen && (
        <SyncPanel
          sync={sync}
          subscriptionCount={state.subscriptions.length}
          onClose={() => setSyncOpen(false)}
        />
      )}
      {sync.conflict && (
        <ConflictDialog
          conflict={sync.conflict}
          localCount={state.subscriptions.length}
          busy={sync.busy}
          onChoose={(choice) => void sync.resolveConflict(choice)}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
