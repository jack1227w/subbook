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

export function clearLocalState(): void {
  try {
    getDatabase().runSync('DELETE FROM app_state WHERE id = 1');
  } catch (error) {
    console.warn('[subbook] failed to clear local state', error);
  }
}
