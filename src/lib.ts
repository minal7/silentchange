import type {
  ComparisonReport,
  Contract,
  JsonValue,
  ScenarioResult,
  ResultStatus,
} from '../core/types';
import { ownValue } from './finding.mjs';
import { formatMoney } from '../core/index.mjs';
export {
  STORAGE_KEY,
  readWorkspace,
  parseReportBytes,
  prepareImportedReport,
  mergeWorkspaceReport,
  saveWorkspace,
  preserveRecovery,
  readRecovery,
} from './workspace.mjs';
export const statusLabels: Record<ResultStatus, string> = {
  pass: 'Preserved',
  regression: 'Regression',
  'baseline-drift': 'Baseline drift',
  fixed: 'Fixed',
  error: 'Check error',
};
export function money(minorUnits: number, currency = 'USD') {
  return Number.isSafeInteger(minorUnits)
    ? formatMoney(minorUnits, currency)
    : `${minorUnits} minor units`;
}
export function readableValue(key: string, value: unknown, currency = 'USD'): string {
  if (value === undefined) return 'No output';
  if (value === null) return 'null';
  if (typeof value === 'number' && /(?:cents|minorunits)$/i.test(key)) return money(value, currency);
  if (typeof value === 'boolean')
    return /eligible|accepted|allowed/i.test(key)
      ? value
        ? 'Accepted'
        : 'Declined'
      : value
        ? 'Yes'
        : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
export function headline(
  result: ScenarioResult,
  side: 'expected' | 'baseline' | 'candidate',
  currency = 'USD'
) {
  const mismatches = result.evidence.candidateMismatches.length
    ? result.evidence.candidateMismatches
    : result.evidence.baselineMismatches;
  const key = mismatches[0]?.field ?? result.displayKey;
  return readableValue(key, ownValue(result[side], key), currency);
}
export function dateLabel(date: string) {
  return new Date(date).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
export function downloadFile(
  name: string,
  content: string,
  type = 'application/json'
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function humanKey(value: string) {
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/Cents$/i, '')
    .replace(/^./, (str) => str.toUpperCase());
}
export function simpleInput(input: Record<string, unknown> | JsonValue, currency = 'USD') {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return JSON.stringify(input);
  return Object.entries(input)
    .filter(([key]) => key !== 'kind')
    .map(([key, value]) => `${humanKey(key)}: ${readableValue(key, value, currency)}`)
    .join(' · ');
}
