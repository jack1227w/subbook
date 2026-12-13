import { defaultState, normalizeState, type AppState } from '@subbook/core';

const KEY = 'subbook.mobile.state.v1';
const SETTINGS_KEY = 'subbook.mobile.settings.v1';

function readSettings(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

function writeSettings(settings: Record<string, string>): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? normalizeState(JSON.parse(raw)) : defaultState();
  } catch {
    return defaultState();
  }
}

export function saveState(state: AppState): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // ignore private browsing / quota errors
  }
}

export function getSetting(key: string): string | null {
  return readSettings()[key] ?? null;
}

export function setSetting(key: string, value: string | null): void {
  const settings = readSettings();
  if (value === null) delete settings[key];
  else settings[key] = value;
  writeSettings(settings);
}

export function clearLocalState(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
