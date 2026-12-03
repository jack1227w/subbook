import { useEffect, useMemo, useState } from 'react';
import {
  categoryById,
  formatCNY,
  formatDateCN,
  monthlyCNY,
  renewalState,
  sampleState,
  sortSubs,
  todayISO,
  totals
} from '@subbook/core';

interface Health {
  ok?: boolean;
  service?: string;
  version?: string;
}

const ROADMAP = [
  {
    week: 'Week 1',
    title: 'Foundation',
    text: 'Monorepo, typed domain core, API skeleton, CI.',
    status: 'current'
  },
  { week: 'Week 2–3', title: 'Web + API', text: 'Accounts, sync, import/export, dashboard.', status: 'next' },
  {
    week: 'Week 4–5',
    title: 'Mobile',
    text: 'Android/iOS app, offline storage, local reminders.',
    status: 'next'
  },
  { week: 'Week 6', title: 'Release', text: 'APK, web demo, self-host docs, first release.', status: 'next' }
] as const;

export default function App() {
  const today = useMemo(() => todayISO(), []);
  const state = useMemo(() => sampleState(today), [today]);
  const summary = useMemo(() => totals(state.subscriptions, state.currencies, today), [state, today]);
  const upcoming = useMemo(
    () =>
      sortSubs(state.subscriptions, 'renewal', today, state.currencies)
        .filter((item) => item.status !== 'paused')
        .slice(0, 6),
    [state, today]
  );

  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error(String(response.status)))
      )
      .then((payload: Health) => {
        if (!cancelled) setHealth(payload);
      })
      .catch(() => {
        if (!cancelled) setHealthError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="SubBook home">
          <span className="brand-mark">¥</span>
          <span>
            <strong>SubBook</strong>
            <small>open-source subscription tracker</small>
          </span>
        </a>
        <div className="topbar-right">
          <span className={`status ${health ? 'is-ok' : healthError ? 'is-off' : 'is-wait'}`}>
            <i />
            {health
              ? `API connected · v${health.version ?? '0.1.0'}`
              : healthError
                ? 'API offline · start the server'
                : 'Checking API…'}
          </span>
          <a className="button ghost" href="#roadmap">
            Roadmap
          </a>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">Foundation build · Week 1</span>
            <h1>Own your subscriptions.</h1>
            <p>
              An open-source, self-hosted subscription tracker for Android, iOS and the web. No ads, no data
              selling, no accounts required to start.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="#preview">
                See the preview
              </a>
              <a className="button ghost" href="#roadmap">
                What is next
              </a>
            </div>
            <ul className="hero-points">
              <li>Local-first by default</li>
              <li>Self-host with one container</li>
              <li>MIT licensed</li>
            </ul>
          </div>

          <div className="hero-card" aria-label="Monthly spend preview">
            <span className="muted">Monthly spend</span>
            <strong>{formatCNY(summary.monthly)}</strong>
            <div className="hero-card-grid">
              <span>
                <small>Yearly</small>
                <b>{formatCNY(summary.yearly)}</b>
              </span>
              <span>
                <small>Active</small>
                <b>{summary.activeCount}</b>
              </span>
              <span>
                <small>Due in 7 days</small>
                <b>{summary.dueSoon}</b>
              </span>
            </div>
            <p className="hero-note">Sample data, real domain logic from the typed core package.</p>
          </div>
        </section>

        <section className="panel" id="preview">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Preview</span>
              <h2>Upcoming renewals</h2>
            </div>
            <span className="muted">7-day reminders come with the mobile app</span>
          </div>

          <div className="renewal-list">
            {upcoming.map((subscription) => {
              const category = categoryById(subscription.category);
              const renewal = renewalState(subscription, today);
              return (
                <div className="renewal-row" key={subscription.id}>
                  <span className="category-dot" style={{ background: category.color }} />
                  <div className="renewal-main">
                    <strong>{subscription.name}</strong>
                    <span>
                      {category.name} · {subscription.currency}
                    </span>
                  </div>
                  <div className="renewal-price">
                    <strong>{formatCNY(monthlyCNY(subscription, state.currencies))}</strong>
                    <span>/ month</span>
                  </div>
                  <div className="renewal-date">
                    <span>{formatDateCN(subscription.nextDate, today)}</span>
                    <b className={`badge ${renewal.tone}`}>{renewal.text}</b>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="panel-foot">
            {upcoming.length} of {state.subscriptions.length} subscriptions · currency conversion included
          </p>
        </section>

        <section className="panel" id="roadmap">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Delivery plan</span>
              <h2>From foundation to a public alpha</h2>
            </div>
            <span className="muted">8–10 weeks full-time</span>
          </div>
          <div className="roadmap">
            {ROADMAP.map((item) => (
              <article className={`roadmap-item ${item.status}`} key={item.week}>
                <span>{item.week}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="callout">
          <div>
            <h2>Built in public.</h2>
            <p>Follow the repository, file issues, or self-host it. Android is the first public target.</p>
          </div>
          <div className="callout-actions">
            <span className="button ghost">GitHub · soon</span>
            <a className="button primary" href="#top">
              Back to top
            </a>
          </div>
        </section>
      </main>

      <footer>
        <span>SubBook · MIT licensed · self-hostable</span>
        <span>Week 1 foundation · typed core + API + web preview</span>
      </footer>
    </div>
  );
}
