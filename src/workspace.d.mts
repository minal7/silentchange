import type { ComparisonReport, Contract } from '../core/types';
export const STORAGE_KEY: string;
export const RECOVERY_KEY: string;
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
export type WorkspaceState = {
  reports: ComparisonReport[];
  contract: Contract | null;
  activeId: string;
  onboardingDismissed: boolean;
  error: string | null;
  raw: string | null;
  unavailable: boolean;
};
export function readWorkspace(storage?: StoragePort): Promise<WorkspaceState>;
export function parseReportBytes(bytes: ArrayBuffer | Uint8Array): unknown;
export function prepareImportedReport(value: unknown): Promise<ComparisonReport>;
export function mergeWorkspaceReport(reports: ComparisonReport[], report: ComparisonReport): ComparisonReport[];
export function saveWorkspace(
  reports: ComparisonReport[],
  contract: Contract,
  options?: { activeId?: string; onboardingDismissed?: boolean },
  storage?: StoragePort
): boolean;
export function preserveRecovery(raw: string, storage?: StoragePort): boolean;
export function readRecovery(storage?: StoragePort): string | null;
