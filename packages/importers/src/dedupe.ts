import type { ImportCandidate } from './types.js';
import type { Subscription } from '@subbook/core';

function normalizeName(value: string): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\s\-_.·,，。()（）[\]【】]/g, '');
}

function sameMoney(a: number, b: number): boolean {
  return Math.abs(Number(a) - Number(b)) < 0.01;
}

export function markDuplicates(
  candidates: ImportCandidate[],
  existing: readonly Subscription[]
): ImportCandidate[] {
  const seen: ImportCandidate[] = [];

  return candidates.map((candidate) => {
    const name = normalizeName(candidate.name);
    const existingMatch = existing.find(
      (subscription) =>
        normalizeName(subscription.name) === name &&
        String(subscription.currency).toUpperCase() === String(candidate.currency).toUpperCase() &&
        (sameMoney(subscription.price, candidate.price) ||
          Math.abs(new Date(subscription.nextDate).getTime() - new Date(candidate.nextDate).getTime()) <
            20 * 86_400_000)
    );
    const batchMatch = seen.find(
      (item) =>
        normalizeName(item.name) === name &&
        String(item.currency).toUpperCase() === String(candidate.currency).toUpperCase() &&
        sameMoney(item.price, candidate.price)
    );

    seen.push(candidate);
    if (existingMatch) {
      return {
        ...candidate,
        duplicate: true,
        duplicateReason: `本机已有「${existingMatch.name}」`
      };
    }
    if (batchMatch) {
      return {
        ...candidate,
        duplicate: true,
        duplicateReason: '同一批导入里重复出现'
      };
    }
    return candidate;
  });
}
