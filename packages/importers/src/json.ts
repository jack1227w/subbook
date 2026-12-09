import {
  addCycleToDate,
  confidenceFor,
  inferCategoryFromName,
  normalizeCurrency,
  parseCategory,
  parseCycle,
  parseDateValue,
  parseDays
} from './parse.js';
import { todayISO } from '@subbook/core';
import { ImportError } from './types.js';
import type { ImportCandidate, ImportResult } from './types.js';

type JsonRecord = Record<string, unknown>;

export function parseJson(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(text ?? '').replace(/^\uFEFF/, ''));
  } catch {
    throw new ImportError('这不是合法的 JSON 文件');
  }

  const records = extractRecords(parsed);
  if (!records.length) throw new ImportError('JSON 里没有找到订阅数据');

  const candidates: ImportCandidate[] = [];
  const warnings: string[] = [];

  records.forEach((record, index) => {
    if (!record || typeof record !== 'object') {
      warnings.push(`第 ${index + 1} 条不是对象，已跳过`);
      return;
    }
    const item = record as JsonRecord;
    const name = pickString(item, ['name', 'title', 'service', 'subscription', '名称', '订阅名称']);
    if (!name) {
      warnings.push(`第 ${index + 1} 条没有名称，已跳过`);
      return;
    }

    const priceRaw = pick(item, ['price', 'amount', 'cost', '金额', '价格']);
    const price =
      typeof priceRaw === 'number' ? priceRaw : Number(String(priceRaw ?? '').replace(/[^\d.-]/g, ''));
    if (!Number.isFinite(price) || price <= 0) {
      warnings.push(`「${name}」没有有效价格，已跳过`);
      return;
    }

    const account = pickString(item, ['account', 'email', '账号']);
    const rawCycle = pickString(item, ['cycle', 'billingCycle', 'frequency', '周期', '续费周期']);
    const customDaysRaw = pick(item, ['customDays', '自定义天数']);
    const customDays = parseDays(customDaysRaw);
    let cycle = parseCycle(rawCycle);
    const rowWarnings: string[] = [];
    if (cycle === 'custom' && !customDays) {
      rowWarnings.push('自定义周期缺少天数，已按每月处理');
      cycle = 'monthly';
    }

    let nextDate = parseDateValue(
      pick(item, ['nextDate', 'next_date', 'renewalDate', 'date', '下次续费日', '续费日'])
    );
    if (!nextDate) {
      nextDate = addCycleToDate(todayISO(), cycle, customDays);
      rowWarnings.push('没有识别到续费日，已按「今天 + 一个周期」估算');
    }

    const currency = normalizeCurrency(
      pick(item, ['currency', '币种', '货币']),
      `${String(pick(item, ['price', 'amount', '金额']) ?? '')} ${name}`
    );
    const category = parseCategory(pick(item, ['category', '分类']), name) || inferCategoryFromName(name);
    const notes = account || pickString(item, ['notes', 'note', 'memo', '备注', '说明']);

    candidates.push({
      name,
      price,
      currency,
      cycle,
      customDays: cycle === 'custom' ? customDays : null,
      nextDate,
      category,
      notes,
      confidence: rowWarnings.length === 0 ? confidenceFor({ name: true, amount: true, date: true }) : 0.75,
      source: 'json',
      warnings: rowWarnings
    });
  });

  if (!candidates.length) throw new ImportError(warnings[0] ?? '没有解析出任何订阅');
  return { source: 'json', candidates, warnings };
}

function extractRecords(parsed: unknown): unknown[] {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === 'object') {
    const object = parsed as JsonRecord;
    if (Array.isArray(object.subscriptions)) return object.subscriptions;
    if (Array.isArray(object.data)) return object.data;
    if (Array.isArray(object.items)) return object.items;
    if (object.name || object.price) return [object];
  }
  return [];
}

function pick(record: JsonRecord, keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null && record[key] !== '') return record[key];
  }
  const lower = Object.keys(record).reduce<Record<string, unknown>>((map, key) => {
    map[key.toLowerCase()] = record[key];
    return map;
  }, {});
  for (const key of keys) {
    const value = lower[key.toLowerCase()];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function pickString(record: JsonRecord, keys: string[]): string {
  const value = pick(record, keys);
  return String(value ?? '').trim();
}
