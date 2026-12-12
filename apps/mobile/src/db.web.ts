import { defaultState, normalizeState, type AppState } from '@subbook/core';

const KEY = 'subbook.mobile.state.v1';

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

export function clearLocalState(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
