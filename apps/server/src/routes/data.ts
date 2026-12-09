import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { normalizeState } from '@subbook/core';
import { requireUser } from '../auth.js';
import { nowISO } from '../security.js';

interface DocumentRow {
  version: number;
  json: string;
  updated_at: string;
  device: string | null;
}

interface HistoryRow extends DocumentRow {
  id: number;
  created_at: string;
}

interface PutBody {
  baseVersion?: unknown;
  data?: unknown;
  device?: unknown;
}

interface RestoreBody {
  version?: unknown;
}

const MAX_HISTORY = 50;

export function registerDataRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/data', async (request, reply) => {
    const user = requireUser(db, request, reply);
    if (!user) return;

    const row = db
      .prepare('SELECT version, json, updated_at, device FROM documents WHERE user_id = ?')
      .get(user.id) as DocumentRow | undefined;
    if (!row) return { version: 0, data: null, updatedAt: null };
    try {
      return { version: Number(row.version), data: JSON.parse(row.json), updatedAt: row.updated_at };
    } catch {
      return reply.code(500).send({ error: 'corrupt_document', message: '云端数据损坏' });
    }
  });

  app.put<{ Body: PutBody }>('/api/data', async (request, reply) => {
    const user = requireUser(db, request, reply);
    if (!user) return;

    const baseVersion = Math.floor(Number(request.body?.baseVersion));
    if (!Number.isFinite(baseVersion) || baseVersion < 0) {
      return reply.code(400).send({ error: 'invalid_base_version', message: 'baseVersion 必须是非负整数' });
    }
    const rawData = request.body?.data;
    if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
      return reply.code(400).send({ error: 'invalid_data', message: 'data 必须是一个对象' });
    }
    const device = String(request.body?.device ?? 'web').slice(0, 80);
    const data = normalizeState(rawData);

    db.exec('BEGIN IMMEDIATE');
    try {
      const current = db
        .prepare('SELECT version, json, updated_at, device FROM documents WHERE user_id = ?')
        .get(user.id) as DocumentRow | undefined;
      const currentVersion = current ? Number(current.version) : 0;

      if (baseVersion !== currentVersion) {
        db.exec('ROLLBACK');
        return reply.code(409).send({
          error: 'conflict',
          message: '云端有更新的版本',
          server: {
            version: currentVersion,
            data: current ? safeParse(current.json) : null,
            updatedAt: current?.updated_at ?? null
          }
        });
      }

      if (current) {
        db.prepare(
          `INSERT INTO history (user_id, version, json, updated_at, device, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(user.id, currentVersion, current.json, current.updated_at, current.device, nowISO());
      }

      const nextVersion = currentVersion + 1;
      const updatedAt = nowISO();
      db.prepare(
        `INSERT INTO documents (user_id, version, json, updated_at, device)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           version = excluded.version,
           json = excluded.json,
           updated_at = excluded.updated_at,
           device = excluded.device`
      ).run(user.id, nextVersion, JSON.stringify(data), updatedAt, device);

      db.prepare(
        `DELETE FROM history
         WHERE user_id = ?
           AND id NOT IN (
             SELECT id FROM history WHERE user_id = ? ORDER BY id DESC LIMIT ?
           )`
      ).run(user.id, user.id, MAX_HISTORY);

      db.exec('COMMIT');
      return { version: nextVersion, updatedAt };
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // transaction may already be rolled back
      }
      throw error;
    }
  });

  app.get('/api/history', async (request, reply) => {
    const user = requireUser(db, request, reply);
    if (!user) return;

    const current = db.prepare('SELECT version FROM documents WHERE user_id = ?').get(user.id) as
      { version: number } | undefined;
    const rows = db
      .prepare(
        `SELECT id, version, json, updated_at, device, created_at
         FROM history WHERE user_id = ? ORDER BY id DESC LIMIT ?`
      )
      .all(user.id, MAX_HISTORY) as unknown as HistoryRow[];

    return {
      currentVersion: current ? Number(current.version) : 0,
      items: rows.map((row) => ({
        id: Number(row.id),
        version: Number(row.version),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        device: row.device,
        size: Buffer.byteLength(row.json, 'utf8')
      }))
    };
  });

  app.post<{ Body: RestoreBody }>('/api/history/restore', async (request, reply) => {
    const user = requireUser(db, request, reply);
    if (!user) return;

    const version = Math.floor(Number(request.body?.version));
    if (!Number.isFinite(version) || version < 1) {
      return reply.code(400).send({ error: 'invalid_version', message: 'version 必须是正整数' });
    }

    const target = db
      .prepare(
        `SELECT id, version, json, updated_at, device, created_at
         FROM history WHERE user_id = ? AND version = ? ORDER BY id DESC LIMIT 1`
      )
      .get(user.id, version) as HistoryRow | undefined;
    if (!target) {
      return reply.code(404).send({ error: 'not_found', message: '找不到这个历史版本' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const current = db
        .prepare('SELECT version, json, updated_at, device FROM documents WHERE user_id = ?')
        .get(user.id) as DocumentRow | undefined;
      const currentVersion = current ? Number(current.version) : 0;

      if (current) {
        db.prepare(
          `INSERT INTO history (user_id, version, json, updated_at, device, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(user.id, currentVersion, current.json, current.updated_at, current.device, nowISO());
      }

      const nextVersion = currentVersion + 1;
      const updatedAt = nowISO();
      db.prepare(
        `INSERT INTO documents (user_id, version, json, updated_at, device)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           version = excluded.version,
           json = excluded.json,
           updated_at = excluded.updated_at,
           device = excluded.device`
      ).run(user.id, nextVersion, target.json, updatedAt, 'restore');

      db.exec('COMMIT');
      return {
        version: nextVersion,
        restoredFrom: Number(target.version),
        updatedAt,
        data: safeParse(target.json)
      };
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw error;
    }
  });
}

function safeParse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
