import type { ComparisonReport } from '../core/types.js';

/** Read only an own, ordinary JSON property. */
export function ownValue(record: unknown, key: string): unknown;
/** Verify a report and format only the selected finding as bounded Markdown. */
export function findingToMarkdown(report: ComparisonReport, resultId: string): Promise<string>;
/** Format a status-aware, reviewable coding-agent prompt with the same evidence. */
export function findingToRepairPrompt(report: ComparisonReport, resultId: string): Promise<string>;
