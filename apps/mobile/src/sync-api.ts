import Constants from 'expo-constants';
import type { AppState } from '@subbook/core';
import { t } from '@subbook/i18n';

export interface AuthResponse {
  token: string;
  user: { id: number; email: string };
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

export function defaultServerUrl(): string {
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const raw = String(hostUri ?? '')
    .replace(/^[a-z]+:\/\//i, '')
    .split('/')[0];
  const host = raw.split(':')[0];
  return host ? `http://${host}:8787` : 'http://127.0.0.1:8787';
}

export function normalizeServerUrl(value: string): string {
  let url = value.trim();
  if (!url) return defaultServerUrl();
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`;
  return url.replace(/\/+$/, '');
}

async function request<T>(
  serverUrl: string,
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${serverUrl}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(
      0,
      '连接不到同步服务器，检查手机和电脑是否在同一 Wi-Fi，以及地址是否正确',
      'network_error'
    );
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

export async function registerAccount(
  serverUrl: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  return request<AuthResponse>(serverUrl, '/api/register', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export async function loginAccount(
  serverUrl: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  return request<AuthResponse>(serverUrl, '/api/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export async function logoutAccount(serverUrl: string, token: string): Promise<void> {
  await request<void>(serverUrl, '/api/logout', { method: 'POST' }, token);
}

export async function getCloudData(serverUrl: string, token: string): Promise<CloudSnapshot> {
  return request<CloudSnapshot>(serverUrl, '/api/data', {}, token);
}

export async function putCloudData(
  serverUrl: string,
  token: string,
  data: AppState,
  baseVersion: number
): Promise<{ version: number; updatedAt: string }> {
  return request<{ version: number; updatedAt: string }>(
    serverUrl,
    '/api/data',
    { method: 'PUT', body: JSON.stringify({ baseVersion, data, device: 'mobile' }) },
    token
  );
}

export async function getHistory(
  serverUrl: string,
  token: string
): Promise<{ currentVersion: number; items: HistoryItem[] }> {
  return request<{ currentVersion: number; items: HistoryItem[] }>(serverUrl, '/api/history', {}, token);
}

export async function restoreHistory(
  serverUrl: string,
  token: string,
  version: number
): Promise<{ version: number; restoredFrom: number; updatedAt: string; data: AppState }> {
  return request<{ version: number; restoredFrom: number; updatedAt: string; data: AppState }>(
    serverUrl,
    '/api/history/restore',
    { method: 'POST', body: JSON.stringify({ version }) },
    token
  );
}
