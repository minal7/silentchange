import { validateContract, validateReport } from '../core/index.mjs';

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

/** Read only. Recovery never replaces the stored payload without an explicit user action. */
export function readWorkspace(provided) {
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
    state.reports = parsed.reports.slice(0, 30).filter((report) => {
      if (!validateReport(report).valid || seen.has(report.id)) return false;
      seen.add(report.id);
      return true;
    });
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
      state.reports.length !== Math.min(parsed.reports.length, 30) ||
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
