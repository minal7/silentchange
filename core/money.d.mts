import type { ValidationResult } from './types.js';

export function validateCurrency(currency: unknown): ValidationResult;
export function currencyMinorUnits(currency?: string): number;
export function formatMoney(minorUnits: number, currency?: string): string;
