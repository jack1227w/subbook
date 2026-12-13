import * as SQLite from 'expo-sqlite';
import { defaultState, normalizeState, type AppState } from '@subbook/core';

const DB_NAME = 'subbook.db';
let database: SQLite.SQLiteDatabase | null = null;

function getDatabase(): SQLite.SQLiteDatabase {
  if (!database) {
    database = SQLite.openDatabaseSync(DB_NAME);
    database.execSync(`
      CREATE TABLE IF NOT EXISTS app_state (
        id INTEGER PRIMARY KEY NOT NULL,
        json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
  }
  return database;
}

export function loadState(): AppState {
  try {
    const row = getDatabase().getFirstSync<{ json: string }>('SELECT json FROM app_state WHERE id = 1');
    if (!row) return defaultState();
    return normalizeState(JSON.parse(row.json));
  } catch (error) {
    console.warn('[subbook] failed to load local state', error);
    return defaultState();
  }
}

export function saveState(state: AppState): void {
  try {
    getDatabase().runSync(
      `INSERT INTO app_state (id, json, updated_at)
       VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`,
      JSON.stringify(state),
      new Date().toISOString()
    );
  } catch (error) {
    console.warn('[subbook] failed to save local state', error);
  }
}

export function getSetting(key: string): string | null {
  try {
    const row = getDatabase().getFirstSync<{ value: string }>(
      'SELECT value FROM app_settings WHERE key = ?',
      key
    );
    return row?.value ?? null;
  } catch (error) {
    console.warn('[subbook] failed to read setting', error);
    return null;
  }
}

export function setSetting(key: string, value: string | null): void {
  try {
    if (value === null) {
      getDatabase().runSync('DELETE FROM app_settings WHERE key = ?', key);
    } else {
      getDatabase().runSync(
        `INSERT INTO app_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        key,
        value
      );
    }
  } catch (error) {
    console.warn('[subbook] failed to save setting', error);
  }
}

export function clearLocalState(): void {
  try {
    getDatabase().runSync('DELETE FROM app_state WHERE id = 1');
  } catch (error) {
    console.warn('[subbook] failed to clear local state', error);
  }
}
