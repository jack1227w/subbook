import { getSetting, setSetting } from './db';
import { defaultServerUrl, normalizeServerUrl } from './sync-api';

const SESSION_KEY = 'sync.session';
const SERVER_KEY = 'sync.serverUrl';

export interface MobileSyncSession {
  token: string;
  email: string;
  version: number;
  lastSyncedAt: string | null;
}

export function loadSyncSession(): MobileSyncSession | null {
  try {
    const raw = getSetting(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MobileSyncSession>;
    if (!parsed.token || !parsed.email) return null;
    return {
      token: String(parsed.token),
      email: String(parsed.email),
      version: Number(parsed.version) || 0,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null
    };
  } catch {
    return null;
  }
}

export function saveSyncSession(session: MobileSyncSession): void {
  setSetting(SESSION_KEY, JSON.stringify(session));
}

export function clearSyncSession(): void {
  setSetting(SESSION_KEY, null);
}

export function loadServerUrl(): string {
  const stored = getSetting(SERVER_KEY);
  return stored ? normalizeServerUrl(stored) : defaultServerUrl();
}

export function saveServerUrl(value: string): string {
  const normalized = normalizeServerUrl(value);
  setSetting(SERVER_KEY, normalized);
  return normalized;
}
