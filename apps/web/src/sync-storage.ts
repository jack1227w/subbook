export interface SyncSession {
  token: string;
  email: string;
  version: number;
  lastSyncedAt: string | null;
}

const SYNC_KEY = 'subbook.sync.v1';

export function loadSyncSession(): SyncSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SYNC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncSession>;
    if (!parsed.token || !parsed.email) return null;
    return {
      token: String(parsed.token),
      email: String(parsed.email),
      version: Number.isFinite(Number(parsed.version)) ? Number(parsed.version) : 0,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null
    };
  } catch {
    return null;
  }
}

export function saveSyncSession(session: SyncSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SYNC_KEY, JSON.stringify(session));
  } catch {
    // ignore private-browsing quota errors
  }
}

export function clearSyncSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SYNC_KEY);
  } catch {
    // ignore
  }
}
