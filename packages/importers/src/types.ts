import type { CategoryId, CycleId } from '@subbook/core';

export type ImportSource = 'csv' | 'json' | 'receipt';

export interface ImportCandidate {
  name: string;
  price: number;
  currency: string;
  cycle: CycleId;
  customDays: number | null;
  nextDate: string;
  category: CategoryId;
  notes: string;
  confidence: number;
  source: ImportSource;
  warnings: string[];
  duplicate?: boolean;
  duplicateReason?: string;
}

export interface ImportResult {
  source: ImportSource;
  candidates: ImportCandidate[];
  warnings: string[];
}

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}
