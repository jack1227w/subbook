import { useEffect, useRef, useState } from 'react';
import { normalizeState, type AppState } from '@subbook/core';
import { t } from '@subbook/i18n';
import {
  ApiError,
  getCloudData,
  getHistory,
  loginAccount,
  logoutAccount,
  putCloudData,
  registerAccount,
  restoreHistory,
  type CloudSnapshot,
  type HistoryItem
} from './sync-api';
import { clearSyncSession, loadSyncSession, saveSyncSession, type SyncSession } from './sync-storage';

export type SyncStatus = 'local' | 'synced' | 'syncing' | 'pending' | 'conflict' | 'error';
export type ConflictChoice = 'local' | 'cloud';

export interface SyncConflict {
  snapshot: CloudSnapshot;
  reason: 'login' | 'push' | 'resume';
}

export interface CloudSync {
  session: SyncSession | null;
  status: SyncStatus;
  busy: boolean;
  error: string;
  conflict: SyncConflict | null;
  history: HistoryItem[];
  pending: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  syncNow: () => Promise<void>;
  resolveConflict: (choice: ConflictChoice) => Promise<void>;
  loadHistory: () => Promise<void>;
  restore: (version: number) => Promise<void>;
  clearError: () => void;
}

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : t('同步失败');
}

export function useCloudSync(state: AppState, applyState: (next: AppState) => void): CloudSync {
  const [session, setSession] = useState<SyncSession | null>(() => loadSyncSession());
  const [status, setStatus] = useState<SyncStatus>(() => (loadSyncSession() ? 'syncing' : 'local'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState<SyncConflict | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [lastSyncedJson, setLastSyncedJson] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const bootstrapped = useRef(false);

  const persistSession = (next: SyncSession | null) => {
    sessionRef.current = next;
    setSession(next);
    if (next) saveSyncSession(next);
    else clearSyncSession();
  };

  const applyCloud = (snapshot: CloudSnapshot) => {
    if (!snapshot.data) return;
    const next = normalizeState(snapshot.data);
    applyState(next);
    const nextJson = JSON.stringify(next);
    setLastSyncedJson(nextJson);
    const current = sessionRef.current;
    if (current) {
      persistSession({ ...current, version: snapshot.version, lastSyncedAt: snapshot.updatedAt });
    }
    setConflict(null);
    setStatus('synced');
    setError('');
  };

  const handleSnapshot = async (
    nextSession: SyncSession,
    snapshot: CloudSnapshot,
    reason: SyncConflict['reason']
  ) => {
    const local = stateRef.current;
    const localJson = JSON.stringify(local);

    if (!snapshot.data) {
      if (local.subscriptions.length > 0) {
        const result = await putCloudData(nextSession.token, local, 0);
        persistSession({
          ...nextSession,
          version: result.version,
          lastSyncedAt: result.updatedAt
        });
        setLastSyncedJson(localJson);
        setStatus('synced');
      } else {
        persistSession({ ...nextSession, version: 0, lastSyncedAt: snapshot.updatedAt });
        setLastSyncedJson(localJson);
        setStatus('synced');
      }
      return;
    }

    const cloudData = normalizeState(snapshot.data);
    const cloudJson = JSON.stringify(cloudData);
    if (cloudJson === localJson) {
      persistSession({
        ...nextSession,
        version: snapshot.version,
        lastSyncedAt: snapshot.updatedAt
      });
      setLastSyncedJson(localJson);
      setStatus('synced');
      return;
    }

    if (local.subscriptions.length === 0) {
      applyState(cloudData);
      persistSession({
        ...nextSession,
        version: snapshot.version,
        lastSyncedAt: snapshot.updatedAt
      });
      setLastSyncedJson(cloudJson);
      setStatus('synced');
      return;
    }

    persistSession({ ...nextSession, version: snapshot.version });
    setConflict({ snapshot: { ...snapshot, data: cloudData }, reason });
    setStatus('conflict');
  };

  const resume = async (current: SyncSession) => {
    setStatus('syncing');
    setError('');
    try {
      const snapshot = await getCloudData(current.token);
      await handleSnapshot(current, snapshot, 'resume');
    } catch (resumeError) {
      if (resumeError instanceof ApiError && resumeError.status === 401) {
        persistSession(null);
        setStatus('local');
        setError(t('登录已过期，请重新登录'));
      } else {
        setError(messageOf(resumeError));
        setStatus('error');
      }
    }
  };

  useEffect(() => {
    const current = sessionRef.current;
    if (!current || bootstrapped.current) return;
    bootstrapped.current = true;
    void resume(current);
    // Only on first mount. resume reads the latest state through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    setBusy(true);
    setError('');
    setStatus('syncing');
    try {
      const auth = await loginAccount(email, password);
      const next: SyncSession = {
        token: auth.token,
        email: auth.user.email,
        version: 0,
        lastSyncedAt: null
      };
      bootstrapped.current = true;
      persistSession(next);
      const snapshot = await getCloudData(auth.token);
      await handleSnapshot(next, snapshot, 'login');
      return true;
    } catch (loginError) {
      setError(messageOf(loginError));
      setStatus('error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const register = async (email: string, password: string): Promise<boolean> => {
    setBusy(true);
    setError('');
    setStatus('syncing');
    try {
      const auth = await registerAccount(email, password);
      const next: SyncSession = {
        token: auth.token,
        email: auth.user.email,
        version: 0,
        lastSyncedAt: null
      };
      bootstrapped.current = true;
      persistSession(next);
      const snapshot = await getCloudData(auth.token);
      await handleSnapshot(next, snapshot, 'login');
      return true;
    } catch (registerError) {
      setError(messageOf(registerError));
      setStatus('error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    const current = sessionRef.current;
    if (current) {
      try {
        await logoutAccount(current.token);
      } catch {
        // Local logout should still work when the server is offline.
      }
    }
    persistSession(null);
    setStatus('local');
    setError('');
    setConflict(null);
    setHistory([]);
    setLastSyncedJson(null);
  };

  const syncNow = async () => {
    const current = sessionRef.current;
    if (!current || busy || conflict) return;
    const local = stateRef.current;
    const localJson = JSON.stringify(local);
    setBusy(true);
    setError('');
    setStatus('syncing');
    try {
      const result = await putCloudData(current.token, local, current.version);
      persistSession({ ...current, version: result.version, lastSyncedAt: result.updatedAt });
      setLastSyncedJson(localJson);
      setStatus('synced');
    } catch (syncError) {
      if (syncError instanceof ApiError && syncError.status === 409 && syncError.server) {
        const server = syncError.server;
        persistSession({ ...current, version: server.version });
        setConflict({
          snapshot: { ...server, data: server.data ? normalizeState(server.data) : null },
          reason: 'push'
        });
        setStatus('conflict');
      } else if (syncError instanceof ApiError && syncError.status === 401) {
        persistSession(null);
        setStatus('local');
        setError(t('登录已过期，请重新登录'));
      } else {
        setError(messageOf(syncError));
        setStatus('error');
      }
    } finally {
      setBusy(false);
    }
  };

  const resolveConflict = async (choice: ConflictChoice) => {
    if (!conflict || !sessionRef.current) return;
    if (choice === 'cloud') {
      applyCloud(conflict.snapshot);
      return;
    }

    const current = sessionRef.current;
    const local = stateRef.current;
    const localJson = JSON.stringify(local);
    setBusy(true);
    setError('');
    try {
      const result = await putCloudData(current.token, local, conflict.snapshot.version);
      persistSession({ ...current, version: result.version, lastSyncedAt: result.updatedAt });
      setLastSyncedJson(localJson);
      setConflict(null);
      setStatus('synced');
    } catch (resolveError) {
      if (resolveError instanceof ApiError && resolveError.status === 409 && resolveError.server) {
        const server = resolveError.server;
        setConflict({
          snapshot: { ...server, data: server.data ? normalizeState(server.data) : null },
          reason: 'push'
        });
        setStatus('conflict');
      } else {
        setError(messageOf(resolveError));
        setStatus('error');
      }
    } finally {
      setBusy(false);
    }
  };

  const loadHistory = async () => {
    const current = sessionRef.current;
    if (!current) return;
    setBusy(true);
    setError('');
    try {
      const result = await getHistory(current.token);
      setHistory(result.items);
    } catch (historyError) {
      setError(messageOf(historyError));
    } finally {
      setBusy(false);
    }
  };

  const restore = async (version: number) => {
    const current = sessionRef.current;
    if (!current) return;
    setBusy(true);
    setError('');
    try {
      const result = await restoreHistory(current.token, version);
      applyCloud({
        version: result.version,
        data: result.data,
        updatedAt: result.updatedAt
      });
      const nextHistory = await getHistory(current.token);
      setHistory(nextHistory.items);
    } catch (restoreError) {
      setError(messageOf(restoreError));
    } finally {
      setBusy(false);
    }
  };

  const pending = Boolean(session) && lastSyncedJson !== null && JSON.stringify(state) !== lastSyncedJson;
  const effectiveStatus: SyncStatus = conflict
    ? 'conflict'
    : pending && status === 'synced'
      ? 'pending'
      : status;

  return {
    session,
    status: effectiveStatus,
    busy,
    error,
    conflict,
    history,
    pending,
    login,
    register,
    logout,
    syncNow,
    resolveConflict,
    loadHistory,
    restore,
    clearError: () => setError('')
  };
}
