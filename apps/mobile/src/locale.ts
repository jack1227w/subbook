import { Platform } from 'react-native';
import { detectLocale, normalizeLocale, type Locale } from '@subbook/i18n';
import { getSetting, setSetting } from './db';

const LOCALE_KEY = 'locale';

export function initialLocale(): Locale {
  // React Native defines `window` but has no `location`; only the web preview has a query string.
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const query = new URLSearchParams(window.location.search).get('lang');
    if (query) return normalizeLocale(query);
  }
  const saved = getSetting(LOCALE_KEY);
  if (saved) return normalizeLocale(saved);
  let device = '';
  try {
    device = Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    // Hermes builds without Intl fall back to English.
  }
  return detectLocale(device ? [device] : []);
}

export function persistLocale(locale: Locale): void {
  setSetting(LOCALE_KEY, locale);
}
