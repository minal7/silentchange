import { DEFAULT_CONTRACT, isJsonValue, validateContract } from './contract.mjs';
import { getFixture } from './fixtures.mjs';
import { deepFreeze, evaluateStore, isRecord, POLICY_FIELDS, validatePolicy } from './policy.mjs';
import { jsonByteLength, MAX_OUTPUT_BYTES, MAX_REPORT_BYTES } from './json.mjs';

export const ENGINE_VERSION = '1.1.0';
export const SCHEMA_VERSION = 1;
const STATUS_FIELDS = { pass: 'passed', regression: 'regressions', 'baseline-drift': 'baselineDrift', fixed: 'fixed', error: 'errors' };
const RULE_FIELDS = {
  'shipping-threshold': ['freeShippingThresholdCents', 'shippingThresholdInclusive'],
  'shipping-fee': ['shippingFeeCents', 'freeShippingThresholdCents', 'shippingThresholdInclusive'],
  'shipping-basis': ['freeShippingBasis', 'freeShippingThresholdCents', 'shippingThresholdInclusive', 'couponDiscountBps', 'maxCouponDiscountCents'],
  'returns-window': ['returnWindowDays', 'returnWindowInclusive'],
  'restocking-fee': ['restockingFeeBps', 'returnWindowDays', 'returnWindowInclusive'],
  'coupon-rate': ['couponDiscountBps', 'maxCouponDiscountCents'],
  'coupon-cap': ['maxCouponDiscountCents', 'couponDiscountBps'],
  'coupon-stacking': ['allowCouponStacking', 'couponDiscountBps', 'maxCouponDiscountCents'],
};
const ruleFields = id => Object.hasOwn(RULE_FIELDS, id) ? RULE_FIELDS[id] : [];

// Check the entire untrusted envelope before recursive comparison or schema diagnostics.
// These limits also cover unknown extension fields, not just fields rendered by the UI.
function isBoundedReportJson(root) {
  // Match the browser import cap, including UTF-8 bytes and the formatted JSON
  // produced by the CLI. Otherwise a valid run can export evidence it cannot reopen.
  return isJsonValue(root, { maxDepth: 32 }) && jsonByteLength(root, { pretty: true }) + 1 <= MAX_REPORT_BYTES;
}

export function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
}

/** SHA-256 identifies the contract contents; it is not a signature or proof of provenance. */
export async function contractDigest(contract) {
  const validation = validateContract(contract);
  if (!validation.valid) throw new Error(`Cannot hash an invalid contract: ${validation.errors.join(' ')}`);
  if (!globalThis.crypto?.subtle) throw new Error('SHA-256 requires a secure browser context or Node.js 20+.');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalJson(contract)));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function compareExpected(expected, actual) {
  return Object.entries(expected).filter(([key, value]) => actual === null || !Object.hasOwn(actual, key) || canonicalJson(actual[key]) !== canonicalJson(value))
    .map(([field, value]) => ({ field, expected: value, ...(actual !== null && Object.hasOwn(actual, field) ? { actual: actual[field] } : {}) }));
}

function errorText(error) {
  try {
    const descriptor = error instanceof Error ? Object.getOwnPropertyDescriptor(error, 'message') : null;
    const message = typeof error === 'string' ? error : descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : null;
    return typeof message === 'string' && message.trim() ? message.slice(0, 2000) : 'Adapter failed.';
  } catch { return 'Adapter failed.'; }
}

async function capture(evaluate, input) {
  try {
    const returned = evaluate(structuredClone(input));
    // Snapshot synchronous JSON before yielding. Store functions may reuse an
    // output object, and awaiting a plain value gives later work a chance to
    // rewrite the evidence before we copy it.
    const actual = isRecord(returned) ? returned : await returned;
    if (!isRecord(actual) || !isJsonValue(actual)) throw new Error('Adapter must return a plain, finite JSON object.');
    if (jsonByteLength(actual) > MAX_OUTPUT_BYTES) throw new Error('Adapter output exceeds 100 KB of UTF-8 JSON.');
    return { actual: structuredClone(actual) };
  } catch (error) { return { actual: null, error: errorText(error) }; }
}

function comparisonTimestamp(now) {
  let date;
  if (now === undefined) date = new Date();
  else if (typeof now === 'string') date = new Date(now);
  else if (now instanceof Date) date = new Date(Date.prototype.getTime.call(now));
  if (!date || !Number.isFinite(date.getTime())) throw new Error('Comparison now must be a valid date string or Date.');
  return date.toISOString();
}

function classification(baselinePassed, candidatePassed, hasErrors) {
  if (hasErrors) return 'error';
  if (baselinePassed && candidatePassed) return 'pass';
  if (baselinePassed && !candidatePassed) return 'regression';
  if (!baselinePassed && candidatePassed) return 'fixed';
  return 'baseline-drift';
}

export function summarizeResults(results) {
  const summary = { total: results.length, passed: 0, regressions: 0, baselineDrift: 0, fixed: 0, errors: 0, changed: 0, rulesAffected: 0 };
  const affected = new Set();
  for (const result of results) {
    if (typeof result.status === 'string' && Object.hasOwn(STATUS_FIELDS, result.status)) summary[STATUS_FIELDS[result.status]] += 1;
    if (result.changed) summary.changed += 1;
    if (result.status !== 'pass') affected.add(result.ruleId);
  }
  summary.rulesAffected = affected.size;
  return summary;
}

function policyChanges(baseline, candidate, sourcePath) {
  if (!baseline || !candidate) return [];
  return POLICY_FIELDS.filter(field => baseline[field] !== candidate[field]).map(field => ({
    field, before: baseline[field], after: candidate[field], sourcePath,
    beforeCode: `${field}: ${JSON.stringify(baseline[field])}`,
    afterCode: `${field}: ${JSON.stringify(candidate[field])}`,
  }));
}

export async function runAdapterComparison({ contract = DEFAULT_CONTRACT, baseline, candidate,
  provenance = { kind: 'local-adapter', description: 'Outputs supplied by user-run local adapters. No model identity is inferred.' },
  title = 'Local adapter comparison', fixtureId = null, sourcePath = '', now } = {}) {
  const start = performance.now();
  const validation = validateContract(contract);
  if (!validation.valid) throw new Error(`Invalid contract: ${validation.errors.join(' ')}`);
  for (const [name, adapter] of [['baseline', baseline], ['candidate', candidate]]) {
    if (!adapter || typeof adapter.evaluate !== 'function' || typeof adapter.label !== 'string' || !adapter.label.trim() || adapter.label.length > 4000) throw new Error(`A ${name} label of at most 4000 characters and evaluate function are required.`);
    if (adapter.policy !== undefined && !validatePolicy(adapter.policy).valid) throw new Error(`Invalid ${name} policy.`);
  }
  if (!isJsonValue(provenance) || !isRecord(provenance) || !['controlled-fixture', 'local-adapter', 'json-snapshot'].includes(provenance.kind) || typeof provenance.description !== 'string') throw new Error('Invalid comparison provenance.');
  if (typeof title !== 'string' || !title.trim() || title.length > 4000) throw new Error('Comparison title must be nonempty and at most 4000 characters.');
  if (!(fixtureId === null || typeof fixtureId === 'string') || typeof sourcePath !== 'string') throw new Error('Comparison source metadata must use strings.');
  // Validate and copy the caller's clock before executing either adapter.
  const createdAt = comparisonTimestamp(now);
  const snapshot = deepFreeze(structuredClone(contract));
  const provenanceSnapshot = structuredClone(provenance);
  const baselineLabel = baseline.label;
  const candidateLabel = candidate.label;
  const baselineEvaluate = baseline.evaluate;
  const candidateEvaluate = candidate.evaluate;
  const baselinePolicy = baseline.policy ? structuredClone(baseline.policy) : null;
  const candidatePolicy = candidate.policy ? structuredClone(candidate.policy) : null;
  const differences = policyChanges(baselinePolicy, candidatePolicy, sourcePath);
  const results = [];
  for (const scenario of snapshot.scenarios) {
    // Both outputs use the exact same independently copied input.
    // Local API adapters can share a module or mutable cache. Finish capturing
    // one version before starting the other so their outputs cannot interleave.
    const before = await capture(baselineEvaluate, scenario.input);
    const after = await capture(candidateEvaluate, scenario.input);
    const baselineMismatches = compareExpected(scenario.expected, before.actual);
    const candidateMismatches = compareExpected(scenario.expected, after.actual);
    const baselinePassed = !before.error && baselineMismatches.length === 0;
    const candidatePassed = !after.error && candidateMismatches.length === 0;
    const rule = snapshot.rules.find(item => item.id === scenario.ruleId);
    const errors = { ...(before.error ? { baseline: before.error } : {}), ...(after.error ? { candidate: after.error } : {}) };
    results.push({
      id: scenario.id, ruleId: scenario.ruleId, name: scenario.name, description: scenario.description,
      category: rule.category, severity: rule.severity, input: structuredClone(scenario.input),
      expected: structuredClone(scenario.expected), displayKey: scenario.displayKey,
      baseline: before.actual, candidate: after.actual,
      status: classification(baselinePassed, candidatePassed, !!before.error || !!after.error),
      baselinePassed, candidatePassed,
      changed: canonicalJson(before.actual) !== canonicalJson(after.actual),
      evidence: { baselineMismatches, candidateMismatches,
        policyChanges: differences.filter(change => ruleFields(scenario.ruleId).includes(change.field)) },
      ...(Object.keys(errors).length ? { errors } : {}),
    });
  }
  const report = {
    schemaVersion: SCHEMA_VERSION, engineVersion: ENGINE_VERSION,
    id: `SC-${createdAt.slice(0, 10).replaceAll('-', '')}-${globalThis.crypto.randomUUID().slice(0, 8)}`,
    createdAt, title, fixtureId,
    provenance: provenanceSnapshot, contract: snapshot,
    contractHash: await contractDigest(snapshot),
    baseline: { label: baselineLabel, policy: baselinePolicy }, candidate: { label: candidateLabel, policy: candidatePolicy },
    results, summary: summarizeResults(results), durationMs: Math.round((performance.now() - start) * 100) / 100,
  };
  const reportValidation = validateReport(report);
  if (!reportValidation.valid) throw new Error(`Comparison could not produce a portable report: ${reportValidation.errors.join(' ')} Reduce the number of scenarios or the output and metadata size.`);
  return deepFreeze(report);
}

export async function runComparison({ fixtureId = 'checkout-redesign', contract = DEFAULT_CONTRACT, candidatePolicy, now } = {}) {
  const fixture = getFixture(fixtureId);
  const customCandidate = candidatePolicy !== undefined;
  const before = structuredClone(fixture.baselinePolicy);
  const requestedPolicy = customCandidate ? candidatePolicy : fixture.candidatePolicy;
  const policyValidation = validatePolicy(requestedPolicy);
  if (!policyValidation.valid) throw new Error(`Invalid candidate policy: ${policyValidation.errors.join(' ')}`);
  const after = structuredClone(requestedPolicy);
  return runAdapterComparison({
    contract, fixtureId: customCandidate ? null : fixtureId,
    title: customCandidate ? 'Custom policy comparison' : fixture.name,
    baseline: { label: fixture.baselineLabel, policy: before, evaluate: input => evaluateStore(before, input) },
    candidate: { label: customCandidate ? 'Your candidate policy' : fixture.candidateLabel, policy: after, evaluate: input => evaluateStore(after, input) },
    provenance: customCandidate
      ? { kind: 'controlled-fixture', description: 'A user-configured policy experiment, evaluated against the selected fixture baseline. The candidate policy was supplied in memory; this is not an observed change from a live AI coding agent.', request: 'Compare your candidate policy against the approved business-rule contract.', baselineFixtureId: fixture.id }
      : { kind: 'controlled-fixture', description: 'Deterministic, hand-authored sample policies executed in this app. These are seeded examples, not outcomes from a live AI coding agent.', request: fixture.request },
    sourcePath: customCandidate ? 'playground/policy.json (in-memory)' : fixture.sourcePath, now,
  });
}

const same = (a, b) => canonicalJson(a) === canonicalJson(b);

/** Synchronous schema + consistency check. Use verifyReport for the content hash too.
 * A valid imported report is still a user-supplied claim, never an authenticated run.
 */
export function validateReport(report) {
  try {
    if (!isRecord(report)) return { valid: false, errors: ['Report must be an object.'] };
    if (!isBoundedReportJson(report)) return { valid: false, errors: ['Report contains invalid JSON values or exceeds supported nesting or size limits.'] };
    return validateReportContents(report);
  } catch {
    // Malformed JSON objects can shadow coercion methods used by schema diagnostics.
    // Validation is a trust boundary: such values must reject the import, not crash it.
    return { valid: false, errors: ['Report contains malformed values and could not be validated.'] };
  }
}

function validateReportContents(report) {
  const errors = [];
  if (report.schemaVersion !== SCHEMA_VERSION) errors.push('Unsupported report schemaVersion. Expected 1.');
  for (const key of ['id', 'engineVersion', 'title']) if (typeof report[key] !== 'string' || !report[key].trim() || report[key].length > 4000) errors.push(`Report ${key} must be a nonempty string.`);
  if (typeof report.createdAt !== 'string' || !Number.isFinite(Date.parse(report.createdAt))) errors.push('Report createdAt must be a valid date string.');
  if (!(report.fixtureId === null || typeof report.fixtureId === 'string')) errors.push('Report fixtureId must be a string or null.');
  if (!Number.isFinite(report.durationMs) || report.durationMs < 0) errors.push('Report durationMs must be a nonnegative number.');
  if (typeof report.contractHash !== 'string' || !/^[a-f0-9]{64}$/.test(report.contractHash)) errors.push('Report contractHash must be a SHA-256 hex digest.');
  if (!isRecord(report.provenance) || !['controlled-fixture', 'local-adapter', 'json-snapshot'].includes(report.provenance.kind) || typeof report.provenance.description !== 'string' || !isJsonValue(report.provenance)) errors.push('Report provenance is invalid.');
  const contractValidation = validateContract(report.contract);
  errors.push(...contractValidation.errors.map(error => `Contract: ${error}`));
  for (const key of ['baseline', 'candidate']) {
    if (!isRecord(report[key]) || typeof report[key].label !== 'string' || !report[key].label.trim()) errors.push(`Report ${key} metadata is invalid.`);
    else if (report[key].policy !== null && !validatePolicy(report[key].policy).valid) errors.push(`Report ${key} policy is invalid.`);
  }
  if (!Array.isArray(report.results) || report.results.length > 1000) errors.push('Report results must be an array of at most 1000 scenarios.');
  if (!contractValidation.valid || !Array.isArray(report.results)) return { valid: false, errors };
  if (report.results.length !== report.contract.scenarios.length) errors.push('Result count does not match the contract.');
  const seen = new Set();
  for (const result of report.results) {
    if (!isRecord(result)) { errors.push('Every result must be an object.'); continue; }
    if (typeof result.id !== 'string' || !result.id.trim() || result.id.length > 4000) { errors.push('Every result must have a nonempty string id.'); continue; }
    if (seen.has(result.id)) errors.push(`Duplicate result: ${result.id}.`);
    seen.add(result.id);
    const scenario = report.contract.scenarios.find(item => item.id === result.id);
    if (!scenario) { errors.push(`Unknown result scenario: ${String(result.id)}.`); continue; }
    const rule = report.contract.rules.find(item => item.id === scenario.ruleId);
    for (const key of ['ruleId', 'name', 'description', 'displayKey', 'input', 'expected']) if (!same(result[key], scenario[key])) errors.push(`${scenario.id}: ${key} differs from the contract.`);
    for (const key of ['category', 'severity']) if (result[key] !== rule[key]) errors.push(`${scenario.id}: ${key} differs from the rule.`);
    let outputOkay = true;
    for (const key of ['baseline', 'candidate']) {
      if (!(result[key] === null || (isRecord(result[key]) && isJsonValue(result[key])))) {
        errors.push(`${scenario.id}: ${key} output must be a JSON object or null.`); outputOkay = false;
      } else if (result[key] !== null && jsonByteLength(result[key]) > MAX_OUTPUT_BYTES) {
        errors.push(`${scenario.id}: ${key} output exceeds 100 KB.`); outputOkay = false;
      }
    }
    if (!outputOkay) continue;
    if (result.errors !== undefined && (!isRecord(result.errors) || !Object.keys(result.errors).length || Object.keys(result.errors).some(key => !['baseline', 'candidate'].includes(key)) || Object.values(result.errors).some(value => typeof value !== 'string' || !value))) errors.push(`${scenario.id}: adapter errors are invalid.`);
    const beforeError = typeof result.errors?.baseline === 'string';
    const afterError = typeof result.errors?.candidate === 'string';
    if ((result.baseline === null) !== beforeError || (result.candidate === null) !== afterError) errors.push(`${scenario.id}: null output must have a corresponding adapter error.`);
    const beforeMismatches = compareExpected(scenario.expected, result.baseline);
    const afterMismatches = compareExpected(scenario.expected, result.candidate);
    const beforePassed = !beforeError && beforeMismatches.length === 0;
    const afterPassed = !afterError && afterMismatches.length === 0;
    if (result.baselinePassed !== beforePassed || result.candidatePassed !== afterPassed) errors.push(`${scenario.id}: pass flags do not match actual outputs.`);
    if (result.status !== classification(beforePassed, afterPassed, beforeError || afterError)) errors.push(`${scenario.id}: status does not match actual outputs.`);
    if (result.changed !== !same(result.baseline, result.candidate)) errors.push(`${scenario.id}: changed flag does not match actual outputs.`);
    if (!isRecord(result.evidence) || !same(result.evidence.baselineMismatches, beforeMismatches) || !same(result.evidence.candidateMismatches, afterMismatches) || !Array.isArray(result.evidence.policyChanges)) errors.push(`${scenario.id}: evidence does not match actual outputs.`);
    else {
      const possibleChanges = policyChanges(report.baseline?.policy, report.candidate?.policy, '').filter(change => ruleFields(scenario.ruleId).includes(change.field));
      if (result.evidence.policyChanges.length !== possibleChanges.length) errors.push(`${scenario.id}: policy-change evidence count is inconsistent.`);
      const changedFields = new Set();
      for (const change of result.evidence.policyChanges) {
        if (!isRecord(change) || typeof change.sourcePath !== 'string') { errors.push(`${scenario.id}: policy-change evidence is invalid.`); continue; }
        if (changedFields.has(change.field)) errors.push(`${scenario.id}: policy-change evidence contains a duplicate field.`);
        changedFields.add(change.field);
        const actual = possibleChanges.find(item => item.field === change.field);
        if (!actual || !['before', 'after', 'beforeCode', 'afterCode'].every(key => same(change[key], actual[key]))) errors.push(`${scenario.id}: policy-change evidence is inconsistent.`);
      }
    }
  }
  const expectedSummary = summarizeResults(report.results.filter(isRecord));
  if (!isRecord(report.summary) || !same(report.summary, expectedSummary)) errors.push('Report summary does not match its results.');
  return { valid: errors.length === 0, errors };
}

export async function verifyReport(report) {
  const validation = validateReport(report);
  if (!validation.valid) return validation;
  const hash = await contractDigest(report.contract);
  return hash === report.contractHash ? validation : { valid: false, errors: ['Contract contents do not match the report contractHash.'] };
}
