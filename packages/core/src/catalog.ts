import { CATEGORIES, CYCLES } from './constants';
import type { Category, CycleDefinition } from './types';

export function categoryById(id?: string | null): Category {
  return CATEGORIES.find((category) => category.id === id) ?? CATEGORIES[CATEGORIES.length - 1]!;
}

export function cycleById(id?: string | null): CycleDefinition | null {
  return CYCLES.find((cycle) => cycle.id === id) ?? null;
}
