import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { defaultState, newSubscription, type AppState } from '@subbook/core';
import { buildApp } from '../src/app.js';
import type { ServerConfig } from '../src/config.js';

describe('accounts and sync', () => {
  let app: FastifyInstance;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(path.join(tmpdir(), 'subbook-sync-'));
    const config: ServerConfig = {
      host: '127.0.0.1',
      port: 0,
      dbPath: path.join(tempDir, 'test.sqlite3'),
      corsOrigin: true
    };
    app = await buildApp(config);
  });

  afterAll(async () => {
    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  const auth = (token: string) => ({ authorization: `Bearer ${token}` });

  async function register(email: string, password = 'password123') {
    const response = await app.inject({
      method: 'POST',
      url: '/api/register',
      payload: { email, password }
    });
    return response;
  }

  async function createUser(email: string): Promise<string> {
    const response = await register(email);
    expect(response.statusCode).toBe(201);
    return response.json().token as string;
  }

  function state(price = 68): AppState {
    const result = defaultState();
    result.subscriptions = [
      newSubscription({
        name: 'Netflix',
        price,
        currency: 'CNY',
        cycle: 'monthly',
        nextDate: '2026-12-10',
        category: 'video'
      })
    ];
    return result;
  }

  it('registers an account and normalizes the email', async () => {
    const response = await register('  Alice@Example.COM ', 'password123');
    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.token).toBeTypeOf('string');
    expect(body.user.email).toBe('alice@example.com');
    expect(body.user.id).toBeTypeOf('number');
  });

  it('rejects duplicate emails and weak input', async () => {
    expect((await register('alice@example.com')).statusCode).toBe(409);
    expect((await register('not-an-email')).statusCode).toBe(400);
    expect((await register('bob@example.com', 'short')).statusCode).toBe(400);
  });

  it('logs in, returns the current user, and rejects bad credentials', async () => {
    const wrong = await app.inject({
      method: 'POST',
      url: '/api/login',
      payload: { email: 'alice@example.com', password: 'wrong-password' }
    });
    expect(wrong.statusCode).toBe(401);

    const login = await app.inject({
      method: 'POST',
      url: '/api/login',
      payload: { email: 'ALICE@example.com', password: 'password123' }
    });
    expect(login.statusCode).toBe(200);
    const token = login.json().token as string;

    const me = await app.inject({ method: 'GET', url: '/api/me', headers: auth(token) });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.email).toBe('alice@example.com');
  });

  it('requires authentication for data endpoints', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/data' });
    expect(response.statusCode).toBe(401);
    expect(response.json().error).toBe('unauthorized');
  });

  it('stores a document and returns version 1', async () => {
    const token = await createUser('data@example.com');
    const empty = await app.inject({ method: 'GET', url: '/api/data', headers: auth(token) });
    expect(empty.json()).toMatchObject({ version: 0, data: null });

    const put = await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(token),
      payload: { baseVersion: 0, data: state(68), device: 'test' }
    });
    expect(put.statusCode).toBe(200);
    expect(put.json().version).toBe(1);

    const get = await app.inject({ method: 'GET', url: '/api/data', headers: auth(token) });
    expect(get.statusCode).toBe(200);
    expect(get.json().version).toBe(1);
    expect(get.json().data.subscriptions[0].price).toBe(68);
  });

  it('returns a conflict with the current server document when the base version is stale', async () => {
    const token = await createUser('conflict@example.com');
    await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(token),
      payload: { baseVersion: 0, data: state(10) }
    });
    await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(token),
      payload: { baseVersion: 1, data: state(20) }
    });

    const stale = await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(token),
      payload: { baseVersion: 1, data: state(30) }
    });
    expect(stale.statusCode).toBe(409);
    expect(stale.json().error).toBe('conflict');
    expect(stale.json().server.version).toBe(2);
    expect(stale.json().server.data.subscriptions[0].price).toBe(20);
  });

  it('archives history and restores an older version as a new version', async () => {
    const token = await createUser('history@example.com');
    await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(token),
      payload: { baseVersion: 0, data: state(10) }
    });
    await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(token),
      payload: { baseVersion: 1, data: state(20) }
    });

    const history = await app.inject({ method: 'GET', url: '/api/history', headers: auth(token) });
    expect(history.statusCode).toBe(200);
    expect(history.json().currentVersion).toBe(2);
    expect(history.json().items.length).toBe(1);
    expect(history.json().items[0].version).toBe(1);

    const restore = await app.inject({
      method: 'POST',
      url: '/api/history/restore',
      headers: auth(token),
      payload: { version: 1 }
    });
    expect(restore.statusCode).toBe(200);
    expect(restore.json().version).toBe(3);
    expect(restore.json().restoredFrom).toBe(1);
    expect(restore.json().data.subscriptions[0].price).toBe(10);

    const current = await app.inject({ method: 'GET', url: '/api/data', headers: auth(token) });
    expect(current.json().version).toBe(3);
    expect(current.json().data.subscriptions[0].price).toBe(10);
  });

  it('rejects malformed data and versions', async () => {
    const token = await createUser('validation@example.com');
    const badData = await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(token),
      payload: { baseVersion: 0, data: [1, 2, 3] }
    });
    expect(badData.statusCode).toBe(400);

    const badVersion = await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(token),
      payload: { baseVersion: -1, data: state() }
    });
    expect(badVersion.statusCode).toBe(400);

    const missingHistory = await app.inject({
      method: 'POST',
      url: '/api/history/restore',
      headers: auth(token),
      payload: { version: 99 }
    });
    expect(missingHistory.statusCode).toBe(404);
  });

  it('keeps accounts isolated', async () => {
    const tokenA = await createUser('isolation-a@example.com');
    const tokenB = await createUser('isolation-b@example.com');
    await app.inject({
      method: 'PUT',
      url: '/api/data',
      headers: auth(tokenA),
      payload: { baseVersion: 0, data: state(11) }
    });
    const b = await app.inject({ method: 'GET', url: '/api/data', headers: auth(tokenB) });
    expect(b.json()).toMatchObject({ version: 0, data: null });
  });

  it('invalidates a session on logout', async () => {
    const token = await createUser('logout@example.com');
    const logout = await app.inject({ method: 'POST', url: '/api/logout', headers: auth(token) });
    expect(logout.statusCode).toBe(204);

    const me = await app.inject({ method: 'GET', url: '/api/me', headers: auth(token) });
    expect(me.statusCode).toBe(401);
  });
});
