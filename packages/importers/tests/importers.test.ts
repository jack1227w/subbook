import { describe, expect, it } from 'vitest';
import { exportJSON, normalizeState, newSubscription, sampleState, toCSV } from '@subbook/core';
import {
  ImportError,
  addCycleToDate,
  extractCurrency,
  markDuplicates,
  parseCsv,
  parseDateValue,
  parseJson,
  parseMoney,
  parseReceipt
} from '../src/index';

describe('CSV importer', () => {
  it('reads Chinese headers, quoted commas and cycle labels', () => {
    const csv = `\uFEFF名称,价格,币种,周期,下次续费日,分类,备注
Netflix,68,CNY,每月,2026-12-10,影音,标准套餐
"ChatGPT, Plus",$20,USD,monthly,2026/12/15,软件,
`;
    const result = parseCsv(csv);
    expect(result.source).toBe('csv');
    expect(result.candidates).toHaveLength(2);
    expect(result.candidates[0]).toMatchObject({
      name: 'Netflix',
      price: 68,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: '2026-12-10',
      category: 'video'
    });
    expect(result.candidates[1]).toMatchObject({
      name: 'ChatGPT, Plus',
      price: 20,
      currency: 'USD',
      category: 'software'
    });
  });

  it('supports semicolon-delimited CSV and yearly cycles', () => {
    const csv = `name;amount;currency;cycle;nextDate;category
iCloud+;21;CNY;每年;2027-01-01;云服务
`;
    const result = parseCsv(csv);
    expect(result.candidates[0]).toMatchObject({
      name: 'iCloud+',
      price: 21,
      cycle: 'yearly',
      category: 'cloud'
    });
  });

  it('throws a friendly error when the name column is missing', () => {
    expect(() => parseCsv('价格,币种\n10,CNY\n')).toThrow(ImportError);
    expect(() => parseCsv('价格,币种\n10,CNY\n')).toThrow(/名称/);
  });

  it('skips rows without a valid price and collects warnings', () => {
    const csv = `名称,价格,币种,下次续费日
No price,-,CNY,2026-12-01
Valid,10,CNY,2026-12-02
`;
    const result = parseCsv(csv);
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]!.name).toBe('Valid');
    expect(result.warnings.join(' ')).toContain('No price');
  });
});

describe('JSON importer', () => {
  it('reads the exported state shape', () => {
    const json = JSON.stringify({
      version: 1,
      subscriptions: [
        {
          name: 'Spotify',
          price: 12,
          currency: 'CNY',
          cycle: 'monthly',
          nextDate: '2026-12-20',
          category: 'music'
        }
      ]
    });
    const result = parseJson(json);
    expect(result.candidates[0]).toMatchObject({
      name: 'Spotify',
      price: 12,
      currency: 'CNY',
      nextDate: '2026-12-20',
      category: 'music'
    });
  });

  it('reads an array with price strings and infers currency', () => {
    const json = JSON.stringify([
      { name: 'Claude', amount: '$20.00', nextDate: '2026-12-25', category: 'software' }
    ]);
    const result = parseJson(json);
    expect(result.candidates[0]).toMatchObject({ name: 'Claude', price: 20, currency: 'USD' });
  });

  it('rejects invalid JSON', () => {
    expect(() => parseJson('{not json')).toThrow(/JSON/);
  });
});

describe('receipt text importer', () => {
  it('parses an English Netflix receipt', () => {
    const text = `Your receipt from Netflix
Receipt date: December 5, 2026
Total: $15.49
Billing period: monthly
`;
    const result = parseReceipt(text);
    expect(result.candidates[0]).toMatchObject({
      name: 'Netflix',
      price: 15.49,
      currency: 'USD',
      nextDate: '2027-01-05',
      cycle: 'monthly',
      category: 'video'
    });
    expect(result.candidates[0]!.confidence).toBeGreaterThan(0.8);
  });

  it('parses a Chinese iCloud receipt', () => {
    const text = `iCloud 收据
日期：2026年12月1日
合计：¥21.00
每月自动续费
`;
    const result = parseReceipt(text);
    expect(result.candidates[0]).toMatchObject({
      name: 'iCloud+',
      price: 21,
      currency: 'CNY',
      nextDate: '2027-01-01',
      category: 'cloud'
    });
  });

  it('throws when no amount can be found', () => {
    expect(() => parseReceipt('这是一封没有金额的邮件')).toThrow(/金额/);
  });
});

describe('shared parsing helpers', () => {
  it('parses dates and amounts in common formats', () => {
    expect(parseDateValue('2026年12月05日')).toBe('2026-12-05');
    expect(parseDateValue('12/05/2026')).toBe('2026-12-05');
    expect(parseDateValue('2026/12/05')).toBe('2026-12-05');
    expect(parseDateValue('not a date')).toBeNull();
    expect(parseMoney('HK$68.00')!.currency).toBe('HKD');
    expect(parseMoney('1,200 JPY')!.amount).toBe(1200);
    expect(extractCurrency('US$19.99')).toBe('USD');
  });

  it('adds cycles to dates', () => {
    expect(addCycleToDate('2026-01-31', 'monthly', null)).toBe('2026-02-28');
    expect(addCycleToDate('2026-01-31', 'yearly', null)).toBe('2027-01-31');
    expect(addCycleToDate('2026-01-31', 'custom', 45)).toBe('2026-03-17');
  });
});

describe('dedupe', () => {
  it('marks candidates that already exist or repeat in the batch', () => {
    const existing = [
      newSubscription({
        name: 'Netflix',
        price: 68,
        currency: 'CNY',
        cycle: 'monthly',
        nextDate: '2026-12-10',
        category: 'video'
      })
    ];
    const candidates = [
      {
        name: 'Netflix',
        price: 68,
        currency: 'CNY',
        cycle: 'monthly' as const,
        customDays: null,
        nextDate: '2026-12-10',
        category: 'video' as const,
        notes: '',
        confidence: 0.9,
        source: 'csv' as const,
        warnings: []
      },
      {
        name: 'Spotify',
        price: 15,
        currency: 'CNY',
        cycle: 'monthly' as const,
        customDays: null,
        nextDate: '2026-12-10',
        category: 'music' as const,
        notes: '',
        confidence: 0.9,
        source: 'csv' as const,
        warnings: []
      },
      {
        name: 'Spotify',
        price: 15,
        currency: 'CNY',
        cycle: 'monthly' as const,
        customDays: null,
        nextDate: '2026-12-10',
        category: 'music' as const,
        notes: '',
        confidence: 0.9,
        source: 'csv' as const,
        warnings: []
      }
    ];
    const marked = markDuplicates(candidates, existing);
    expect(marked[0]!.duplicate).toBe(true);
    expect(marked[1]!.duplicate).toBeUndefined();
    expect(marked[2]!.duplicate).toBe(true);
  });
});

describe('round-trip with the app export format', () => {
  it('reads a CSV exported by SubBook itself', () => {
    const state = sampleState('2026-12-08');
    const result = parseCsv(toCSV(state, '2026-12-08'));
    expect(result.candidates).toHaveLength(state.subscriptions.length);
    expect(result.candidates.map((candidate) => candidate.name)).toContain('Netflix');
    expect(result.candidates.find((candidate) => candidate.name === 'ChatGPT Plus')).toMatchObject({
      price: 20,
      currency: 'USD'
    });
  });

  it('reads a JSON export from SubBook itself', () => {
    const state = sampleState('2026-12-08');
    const result = parseJson(exportJSON(state));
    expect(result.candidates).toHaveLength(state.subscriptions.length);
    expect(result.candidates[0]!.nextDate).toBe(state.subscriptions[0]!.nextDate);
  });
});

describe('importing into the core model', () => {
  it('can convert a candidate into a subscription and normalize it', () => {
    const candidate = parseReceipt(`Netflix\nTotal: $15.49\nDecember 5, 2026`).candidates[0]!;
    const subscription = newSubscription({
      name: candidate.name,
      price: candidate.price,
      currency: candidate.currency,
      cycle: candidate.cycle,
      customDays: candidate.customDays,
      nextDate: candidate.nextDate,
      category: candidate.category,
      notes: candidate.notes
    });
    const state = normalizeState({
      subscriptions: [subscription]
    });
    expect(state.subscriptions).toHaveLength(1);
    expect(state.subscriptions[0]!.name).toBe('Netflix');
    expect(state.subscriptions[0]!.price).toBe(15.49);
  });
});
