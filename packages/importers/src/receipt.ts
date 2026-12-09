import {
  addCycleToDate,
  confidenceFor,
  extractCurrency,
  inferCategoryFromName,
  parseDateValue
} from './parse.js';
import { ImportError } from './types.js';
import type { ImportCandidate, ImportResult } from './types.js';
import { todayISO, type CategoryId } from '@subbook/core';

interface MerchantRule {
  pattern: RegExp;
  name: string;
  category: CategoryId;
}

const MERCHANTS: MerchantRule[] = [
  { pattern: /netflix/i, name: 'Netflix', category: 'video' },
  { pattern: /spotify/i, name: 'Spotify', category: 'music' },
  { pattern: /youtube\s*(premium|music)?/i, name: 'YouTube', category: 'video' },
  { pattern: /disney\+?/i, name: 'Disney+', category: 'video' },
  { pattern: /hulu/i, name: 'Hulu', category: 'video' },
  { pattern: /apple\s*music/i, name: 'Apple Music', category: 'music' },
  { pattern: /icloud/i, name: 'iCloud+', category: 'cloud' },
  { pattern: /apple\s*(tv|one)?/i, name: 'Apple', category: 'software' },
  { pattern: /google\s*(one|play|workspace)?/i, name: 'Google', category: 'cloud' },
  { pattern: /openai|chatgpt/i, name: 'ChatGPT', category: 'software' },
  { pattern: /anthropic|claude/i, name: 'Claude', category: 'software' },
  { pattern: /cursor/i, name: 'Cursor', category: 'software' },
  { pattern: /midjourney/i, name: 'Midjourney', category: 'software' },
  { pattern: /adobe/i, name: 'Adobe', category: 'software' },
  { pattern: /microsoft|office\s*365|xbox/i, name: 'Microsoft', category: 'software' },
  { pattern: /amazon\s*web\s*services|aws/i, name: 'AWS', category: 'cloud' },
  { pattern: /notion/i, name: 'Notion', category: 'software' },
  { pattern: /github/i, name: 'GitHub', category: 'software' },
  { pattern: /figma/i, name: 'Figma', category: 'software' },
  { pattern: /canva/i, name: 'Canva', category: 'software' },
  { pattern: /dropbox/i, name: 'Dropbox', category: 'cloud' },
  { pattern: /1password/i, name: '1Password', category: 'software' },
  { pattern: /jetbrains/i, name: 'JetBrains', category: 'software' },
  { pattern: /腾讯视频/i, name: '腾讯视频', category: 'video' },
  { pattern: /爱奇艺/i, name: '爱奇艺', category: 'video' },
  { pattern: /优酷/i, name: '优酷', category: 'video' },
  { pattern: /bilibili|哔哩哔哩/i, name: '哔哩哔哩', category: 'video' },
  { pattern: /网易云音乐/i, name: '网易云音乐', category: 'music' },
  { pattern: /qq音乐/i, name: 'QQ 音乐', category: 'music' },
  { pattern: /百度网盘/i, name: '百度网盘', category: 'cloud' },
  { pattern: /阿里云/i, name: '阿里云', category: 'cloud' },
  { pattern: /腾讯云/i, name: '腾讯云', category: 'cloud' },
  { pattern: /得到/i, name: '得到', category: 'study' }
];

export function parseReceipt(text: string): ImportResult {
  const source = String(text ?? '').trim();
  if (source.length < 5) throw new ImportError('粘贴的收据内容太短了');

  const lines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const merchant = findMerchant(source, lines);
  const amount = findAmount(lines, source);
  if (!amount) throw new ImportError('没有找到金额。请确认收据里包含价格，例如 $12.99 或 ¥68.00。');

  const date = findDate(lines, source);
  const cycle = findCycle(source);
  const warnings: string[] = [];
  if (!date) warnings.push('没有识别到日期，已按今天 + 一个周期估算');
  if (!merchant.detected) warnings.push('没有识别到服务商名称，请在导入前改一下名称');
  if (!amount.currency) warnings.push('没有识别到币种，默认按人民币处理');

  const nextDate = addCycleToDate(date ?? todayISO(), cycle, null);
  const category = merchant.category ?? inferCategoryFromName(merchant.name);
  const confidence = confidenceFor({
    name: merchant.detected,
    amount: true,
    date: Boolean(date)
  });

  return {
    source: 'receipt',
    warnings,
    candidates: [
      {
        name: merchant.name,
        price: amount.value,
        currency: amount.currency ?? 'CNY',
        cycle,
        customDays: null,
        nextDate,
        category,
        notes: '',
        confidence,
        source: 'receipt',
        warnings
      }
    ]
  };
}

function findMerchant(
  text: string,
  lines: string[]
): { name: string; category: CategoryId | null; detected: boolean } {
  for (const rule of MERCHANTS) {
    if (rule.pattern.test(text)) {
      return { name: rule.name, category: rule.category, detected: true };
    }
  }

  const receiptFrom = text.match(/(?:receipt|invoice)\s+from\s+([^\n<]{2,60})/i);
  if (receiptFrom) {
    return { name: cleanName(receiptFrom[1]!), category: null, detected: true };
  }

  const fallback = lines.find((line) => {
    const lower = line.toLowerCase();
    return (
      line.length >= 2 &&
      line.length <= 60 &&
      !/receipt|invoice|order|total|amount|date|thank|hello|你的|订单|收据|发票/.test(lower)
    );
  });
  return {
    name: fallback ? cleanName(fallback) : '未命名订阅',
    category: null,
    detected: Boolean(fallback)
  };
}

function cleanName(value: string): string {
  return value
    .replace(/[<>]/g, '')
    .replace(/^(from|by)\s+/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 60);
}

function findAmount(lines: string[], text: string): { value: number; currency: string | null } | null {
  const totalLines = lines.filter((line) =>
    /total|amount\s*due|charged|合计|总计|实付|付款金额|订单金额|扣款|金额/i.test(line)
  );

  const search = (source: string): { value: number; currency: string | null } | null => {
    const prefixed = [...source.matchAll(/(US\$|HK\$|S\$|NT\$|JP¥|[$€£¥])\s*([\d,]+(?:\.\d{1,2})?)/gi)];
    if (prefixed.length) {
      const last = prefixed[prefixed.length - 1]!;
      return { value: Number(last[2]!.replace(/,/g, '')), currency: extractCurrency(last[1]!) };
    }
    const suffixed = [...source.matchAll(/([\d,]+(?:\.\d{1,2})?)\s*(USD|CNY|RMB|HKD|EUR|GBP|JPY|SGD|TWD)/gi)];
    if (suffixed.length) {
      const last = suffixed[suffixed.length - 1]!;
      return { value: Number(last[1]!.replace(/,/g, '')), currency: extractCurrency(last[2]!) };
    }
    const decimal = [...source.matchAll(/([\d,]+\.\d{1,2})/g)];
    if (decimal.length) {
      const last = decimal[decimal.length - 1]!;
      return { value: Number(last[1]!.replace(/,/g, '')), currency: extractCurrency(text) };
    }
    return null;
  };

  for (const line of totalLines.reverse()) {
    const found = search(line);
    if (found) return found;
  }
  return search(text);
}

function findDate(lines: string[], text: string): string | null {
  const datePatterns = [
    /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/,
    /\b\d{1,2}[-/.]\d{1,2}[-/.]\d{4}\b/,
    /\b\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日?/,
    /\b[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}\b/,
    /\b\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\b/
  ];

  const dateLines = lines.filter((line) => /date|issued|paid|日期|扣款|付款/.test(line));
  for (const line of [...dateLines, ...lines]) {
    for (const pattern of datePatterns) {
      const match = line.match(pattern);
      if (match) {
        const parsed = parseDateValue(match[0]);
        if (parsed) return parsed;
      }
    }
  }
  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      const parsed = parseDateValue(match[0]);
      if (parsed) return parsed;
    }
  }
  return null;
}

function findCycle(text: string): 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly' {
  if (/annual|yearly|每年|年付|12\s*months|12\s*个月/i.test(text)) return 'yearly';
  if (/quarter|季付|每季/i.test(text)) return 'quarterly';
  if (/semi[- ]?annual|半年|每半年/i.test(text)) return 'semiannual';
  if (/weekly|每周|周付/i.test(text)) return 'weekly';
  return 'monthly';
}
