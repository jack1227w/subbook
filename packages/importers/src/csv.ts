import {
  addCycleToDate,
  confidenceFor,
  normalizeHeader,
  parseCategory,
  parseCycle,
  parseDateValue,
  parseDays,
  parseMoney,
  normalizeCurrency
} from './parse.js';
import { todayISO } from '@subbook/core';
import { ImportError } from './types.js';
import type { ImportCandidate, ImportResult } from './types.js';

const HEADER_ALIASES: Record<string, string[]> = {
  name: [
    'name',
    'subscription',
    'service',
    'service name',
    'merchant',
    '名称',
    '订阅名称',
    '订阅',
    '服务',
    '服务名称',
    '项目'
  ],
  price: ['price', 'amount', 'cost', 'monthly price', '价格', '金额', '费用', '月费', '付费金额'],
  currency: ['currency', 'currency code', '币种', '货币'],
  cycle: ['cycle', 'billing cycle', 'frequency', '周期', '续费周期', '计费周期'],
  nextDate: [
    'nextdate',
    'next date',
    'renewal date',
    'renewal',
    'date',
    '下次续费日',
    '续费日',
    '下次扣费日',
    '下一个续费日'
  ],
  category: ['category', 'type', '分类', '类别'],
  customDays: ['customdays', 'custom days', 'days', '自定义天数', '天数'],
  notes: ['notes', 'note', 'memo', '备注', '说明']
};

const NORMALIZED_ALIASES = Object.fromEntries(
  Object.entries(HEADER_ALIASES).map(([field, aliases]) => [
    field,
    aliases.map((alias) => normalizeHeader(alias))
  ])
) as Record<string, string[]>;

export function parseCsv(text: string): ImportResult {
  const clean = String(text ?? '').replace(/^\uFEFF/, '');
  if (!clean.trim()) throw new ImportError('CSV 是空的');

  const delimiter = detectDelimiter(clean);
  const rows = parseRows(clean, delimiter).filter((row) => row.some((cell) => cell.trim() !== ''));
  if (rows.length < 2) throw new ImportError('CSV 里没有数据行（第一行应该是表头）');

  const headers = rows[0]!.map((header) => normalizeHeader(header));
  const index = mapHeaders(headers);
  if (index.name === undefined) {
    throw new ImportError('CSV 里没有找到「名称 / name」列。第一行需要是表头。');
  }
  if (index.price === undefined) {
    throw new ImportError('CSV 里没有找到「价格 / amount」列。第一行需要是表头。');
  }

  const warnings: string[] = [];
  const candidates: ImportCandidate[] = [];

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex]!;
    const value = (field: string): string => {
      const position = index[field];
      return position === undefined ? '' : String(row[position] ?? '').trim();
    };

    const name = value('name');
    if (!name) continue;

    const money = parseMoney(value('price'), `${name} ${value('currency')}`);
    if (!money || money.amount <= 0) {
      warnings.push(`第 ${rowIndex + 1} 行「${name}」没有可识别的价格，已跳过`);
      continue;
    }

    const customDays = parseDays(value('customDays'));
    let cycle = parseCycle(value('cycle'));
    const rowWarnings: string[] = [];
    if (cycle === 'custom' && !customDays) {
      rowWarnings.push('自定义周期缺少天数，已按每月处理');
      cycle = 'monthly';
    }

    let nextDate = parseDateValue(value('nextDate'));
    if (!nextDate) {
      nextDate = addCycleToDate(todayISO(), cycle, customDays);
      rowWarnings.push('没有识别到续费日，已按「今天 + 一个周期」估算');
    }

    const currency =
      normalizeCurrency(value('currency'), `${money.currency ?? ''} ${name} ${value('price')}`) ||
      money.currency ||
      'CNY';
    const category = parseCategory(value('category'), name);
    const notes = value('notes');

    candidates.push({
      name,
      price: money.amount,
      currency,
      cycle,
      customDays: cycle === 'custom' ? customDays : null,
      nextDate,
      category,
      notes,
      confidence: rowWarnings.length === 0 ? confidenceFor({ name: true, amount: true, date: true }) : 0.72,
      source: 'csv',
      warnings: rowWarnings
    });
  }

  if (candidates.length === 0) {
    throw new ImportError(warnings[0] ?? '没有解析出任何订阅');
  }
  return { source: 'csv', candidates, warnings };
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim() !== '') ?? '';
  const counts = [',', ';', '\t'].map((delimiter) => ({
    delimiter,
    count: countOutsideQuotes(firstLine, delimiter)
  }));
  counts.sort((a, b) => b.count - a.count);
  return counts[0]!.count > 0 ? counts[0]!.delimiter : ',';
}

function countOutsideQuotes(line: string, delimiter: string): number {
  let quoted = false;
  let count = 0;
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) count += 1;
  }
  return count;
}

function parseRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function mapHeaders(headers: string[]): Record<string, number> {
  const index: Record<string, number> = {};
  headers.forEach((header, position) => {
    for (const [field, aliases] of Object.entries(NORMALIZED_ALIASES)) {
      if (index[field] === undefined && aliases.includes(header)) index[field] = position;
    }
  });
  return index;
}
