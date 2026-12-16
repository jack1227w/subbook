import type { AppState } from '@subbook/core';
import { t } from '@subbook/i18n';

export interface SyncUser {
  id: number;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: SyncUser;
}

export interface CloudSnapshot {
  version: number;
  data: AppState | null;
  updatedAt: string | null;
}

export interface HistoryItem {
  id: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  device: string | null;
  size: number;
}

export interface HistoryResponse {
  currentVersion: number;
  items: HistoryItem[];
}

export interface RestoreResponse {
  version: number;
  restoredFrom: number;
  updatedAt: string;
  data: AppState;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly server?: CloudSnapshot;

  constructor(status: number, message: string, code = 'http_error', server?: CloudSnapshot) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.server = server;
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new ApiError(0, t('连接不到同步服务器，先检查服务端有没有启动'), 'network_error');
  }

  const text = await response.text();
  let payload: Record<string, unknown> | null = null;
  if (text) {
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      t(String(payload?.message ?? '同步请求失败')),
      String(payload?.error ?? 'http_error'),
      payload?.server as CloudSnapshot | undefined
    );
  }
  return (payload ?? null) as T;
}

export async function registerAccount(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/register', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export async function loginAccount(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export async function logoutAccount(token: string): Promise<void> {
  await request<void>('/api/logout', { method: 'POST' }, token);
}

export async function getCloudData(token: string): Promise<CloudSnapshot> {
  return request<CloudSnapshot>('/api/data', {}, token);
}

export async function putCloudData(
  token: string,
  data: AppState,
  baseVersion: number
): Promise<{ version: number; updatedAt: string }> {
  return request<{ version: number; updatedAt: string }>(
    '/api/data',
    { method: 'PUT', body: JSON.stringify({ baseVersion, data, device: 'web' }) },
    token
  );
}

export async function getHistory(token: string): Promise<HistoryResponse> {
  return request<HistoryResponse>('/api/history', {}, token);
}

export async function restoreHistory(token: string, version: number): Promise<RestoreResponse> {
  return request<RestoreResponse>(
    '/api/history/restore',
    { method: 'POST', body: JSON.stringify({ version }) },
    token
  );
}
