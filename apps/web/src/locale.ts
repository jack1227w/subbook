import { detectLocale, normalizeLocale, type Locale } from '@subbook/i18n';

const STORAGE_KEY = 'subbook.locale';

export function initialLocale(): Locale {
  if (typeof window === 'undefined') return 'en';
  const query = new URLSearchParams(window.location.search).get('lang');
  if (query) return normalizeLocale(query);
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeLocale(saved);
  } catch {
    // Private browsing can block storage; fall back to the browser language.
  }
  return detectLocale();
}

export function persistLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // ignore
  }
}

export function applyDocumentLocale(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  document.title = locale === 'zh' ? 'SubBook · 订阅管理' : 'SubBook · Subscription tracker';
}
