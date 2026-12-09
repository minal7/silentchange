import { canonicalJson, validateContract, validateReport, verifyReport } from '../core/index.mjs';

export const STORAGE_KEY = 'silentchange.workspace.v1';
export const RECOVERY_KEY = 'silentchange.workspace.recovery.v1';
function browserStorage(provided) {
  try {
    return provided ?? globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
const empty = () => ({
  reports: [],
  contract: null,
  activeId: '',
  onboardingDismissed: false,
  error: null,
  raw: null,
  unavailable: false,
});

/** Decode report bytes without silently replacing malformed UTF-8 evidence. */
export function parseReportBytes(bytes) {
  let text;
  try {
    // TextDecoder's default BOM handling strips exactly one leading UTF-8 BOM.
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('This file is not valid UTF-8. Export the report as UTF-8 JSON; its bytes were not changed or imported.');
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON. Export a full JSON report from SilentChange.');
  }
}

/** Read only. Recovery never replaces the stored payload without an explicit user action. */
export async function readWorkspace(provided) {
  const state = empty();
  const storage = browserStorage(provided);
  if (!storage) return { ...state, unavailable: true };
  try {
    state.raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { ...state, unavailable: true };
  }
  if (!state.raw) return state;
  try {
    const parsed = JSON.parse(state.raw);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.reports))
      throw new Error('Unsupported workspace format.');
    const seen = new Set();
    let discarded = false;
    // Recover the newest valid records, even when damaged entries precede them.
    // Apply the history limit and duplicate IDs only after fingerprint verification;
    // a corrupt record must not hide valid evidence later in the payload.
    for (const report of parsed.reports) {
      if (state.reports.length === 30) break;
      if (!(await verifyReport(report)).valid || seen.has(report.id)) {
        discarded = true;
        continue;
      }
      seen.add(report.id);
      state.reports.push(report);
    }
    state.contract = validateContract(parsed.contract).valid
      ? parsed.contract
      : null;
    state.activeId = state.reports.some(
      (report) => report.id === parsed.activeId
    )
      ? parsed.activeId
      : (state.reports[0]?.id ?? '');
    state.onboardingDismissed = parsed.onboardingDismissed === true;
    if (
      discarded ||
      !state.contract
    )
      state.error =
        'Some saved reports or contract settings could not be validated. The valid records have been recovered.';
  } catch {
    state.error =
      'Your saved workspace could not be read. A fresh example is available while you recover your data.';
  }
  return state;
}

/** Add local import metadata only when the complete report remains reusable. */
export async function prepareImportedReport(value) {
  const validation = validateReport(value);
  if (!validation.valid)
    throw new Error(`This report could not be verified: ${validation.errors[0] ?? 'invalid evidence'}`);
  // Hash and store one snapshot, even if another caller still holds the input.
  const snapshot = structuredClone(value);
  const verification = await verifyReport(snapshot);
  if (!verification.valid)
    throw new Error(`This report could not be verified: ${verification.errors[0] ?? 'invalid evidence'}`);
  const imported = {
    ...snapshot,
    provenance: { ...snapshot.provenance, importedAt: new Date().toISOString() },
  };
  if (!validateReport(imported).valid)
    throw new Error('This report exceeds the supported limits after adding import metadata. Export a smaller JSON report; your saved evidence has not changed.');
  return imported;
}

function evidenceIdentity(report) {
  const { importedAt, ...provenance } = report.provenance;
  return canonicalJson({ ...report, provenance });
}

/** Reimporting the same evidence is safe; an ID collision must not replace it. */
export function mergeWorkspaceReport(reports, report) {
  const existing = reports.find(item => item.id === report.id);
  if (existing && evidenceIdentity(existing) !== evidenceIdentity(report))
    throw new Error('A different comparison already uses this report ID. Your saved evidence was not replaced. Generate a report with a unique ID before importing it.');
  return [report, ...reports.filter(item => item.id !== report.id)].slice(0, 30);
}

export function saveWorkspace(reports, contract, options = {}, provided) {
  const storage = browserStorage(provided);
  if (!storage) return false;
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        reports: reports.slice(0, 30),
        contract,
        activeId: options.activeId ?? reports[0]?.id ?? '',
        onboardingDismissed: options.onboardingDismissed === true,
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function preserveRecovery(raw, provided) {
  const storage = browserStorage(provided);
  if (!storage || typeof raw !== 'string') return false;
  try {
    storage.setItem(RECOVERY_KEY, raw);
    return true;
  } catch {
    return false;
  }
}
export function readRecovery(provided) {
  try {
    return browserStorage(provided)?.getItem(RECOVERY_KEY) ?? null;
  } catch {
    return null;
  }
}
