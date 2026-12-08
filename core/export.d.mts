import type { ComparisonReport } from './types.js';

export function escapeHtml(value: unknown): string;
/** Verify the contract hash and report evidence before rendering a frozen snapshot. */
export function reportToMarkdown(report: ComparisonReport): Promise<string>;
/** Verify the contract hash and report evidence before rendering a frozen snapshot. */
export function reportToHtml(report: ComparisonReport): Promise<string>;
