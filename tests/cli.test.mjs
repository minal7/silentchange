import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONTRACT, runComparison, validateReport, verifyReport } from '../core/index.mjs';
import { reportToHtml, reportToMarkdown } from '../core/export.mjs';
import { createLocalEvaluator } from '../cli/adapters.mjs';
import { writeReport } from '../cli/output.mjs';

const execute = promisify(execFile);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
async function cli(args) {
  try {
    const result = await execute(process.execPath, ['cli/silentchange.mjs', ...args], { cwd: root, maxBuffer: 4_000_000, timeout: 60_000 });
    return { ...result, code: 0 };
  } catch (error) {
    if (typeof error.code !== 'number') throw error;
    return { stdout: error.stdout, stderr: error.stderr, code: error.code };
  }
}

test('fixture CLI exits nonzero and writes parseable evidence for seeded regressions', async () => {
  const result = await cli(['--fixture', 'checkout-redesign']);
  assert.equal(result.code, 1, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.provenance.kind, 'controlled-fixture');
  assert.equal(report.summary.regressions, 3);
  assert.equal(validateReport(report).valid, true);
});

test('safe fixture CLI passes and lists available fixtures', async () => {
  const result = await cli(['--fixture', 'safe-refactor']);
  assert.equal(result.code, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.summary.regressions, 0);
  assert.equal(report.summary.errors, 0);
  const list = await cli(['--list']);
  assert.equal(list.code, 0);
  assert.match(list.stdout, /checkout-redesign/);
  assert.match(list.stdout, /safe-refactor/);
});

test('CLI rejects malformed options and unknown fixtures', async () => {
  for (const args of [
    ['--fixture', 'nonexistent'],
    ['--fixture', 'safe-refactor', '--format', 'pdf'],
    ['--baseline', 'examples/baseline.mjs'],
    ['--fixture', 'safe-refactor', '--timeout', 'NaN'],
    ['--fixture', 'safe-refactor', '--unexpected'],
    ['--format', 'json'],
    ['--contract', 'examples/contract.json'],
    ['--fixture', 'safe-refactor', '--format', 'json', '--format', 'html'],
    ['--fixture', 'safe-refactor', '--timeout', '1000', '--timeout', '2000'],
    ['--fixture', 'safe-refactor', '--force'],
    ['--fixture', 'safe-refactor', '--list'],
    ['--fixture', ''],
  ]) {
    const result = await cli(args);
    assert.equal(result.code, 2, `Expected error for ${args.join(' ')}`);
    assert.match(result.stderr, /SilentChange:/);
  }
});

test('installed-style version/help commands work independently', async () => {
  const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const result = await cli(['--version']);
  assert.equal(result.code, 0);
  assert.equal(result.stdout.trim(), version);
  assert.match((await cli(['--help'])).stdout, /silentchange --baseline/);
});

test('local adapter CLI compares actual modules to independent expected values', async () => {
  const result = await cli(['--baseline', 'examples/baseline.mjs', '--candidate', 'examples/candidate.mjs', '--contract', 'examples/contract.json']);
  assert.equal(result.code, 1, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.provenance.kind, 'local-adapter');
  assert.ok(report.summary.regressions > 0);
  assert.equal(report.summary.errors, 0);
  assert.equal(report.summary.baselineDrift, 0);
  assert.equal(validateReport(report).valid, true);
  assert.match(report.provenance.baselineSha256, /^[a-f0-9]{64}$/);
  assert.match(report.provenance.candidateSha256, /^[a-f0-9]{64}$/);
  const passing = await cli(['--baseline', 'examples/baseline.mjs', '--candidate', 'examples/baseline.mjs', '--contract', 'examples/contract.json']);
  assert.equal(passing.code, 0, passing.stderr);
  assert.equal(JSON.parse(passing.stdout).summary.regressions, 0);
});

test('reports export safely with hostile title text and include raw evidence', async () => {
  const original = await runComparison({ fixtureId: 'checkout-redesign' });
  const report = { ...structuredClone(original), title: '<img src=x onerror="alert(1)"> [steal](https://example.invalid)\n# injected' };
  const html = await reportToHtml(report);
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<script'));
  assert.ok(html.includes('&lt;img src=x'));
  assert.ok(html.includes(report.contractHash));
  assert.ok(html.includes('Contract expects'));
  assert.ok(html.includes('Candidate observed'));
  const markdown = await reportToMarkdown(report);
  assert.ok(!markdown.includes('<img src=x'));
  assert.ok(!markdown.includes('\n# injected'));
  assert.ok(markdown.includes('Frozen business contract'));
  const invalid = { ...report, summary: { ...report.summary, regressions: 0 } };
  await assert.rejects(reportToHtml(invalid), /invalid report/);
  const staleHash = structuredClone(original);
  staleHash.contractHash = '0'.repeat(64);
  await assert.rejects(reportToHtml(staleHash), /hash|digest/i);
  await assert.rejects(reportToMarkdown(staleHash), /hash|digest/i);
});

test('output failures preserve previous evidence and cannot replace inputs or symlink targets', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-output-'));
  try {
    const report = join(directory, 'report.json');
    await writeFile(report, 'original evidence');
    await assert.rejects(writeReport(report, {}, { force: true }), /string|Buffer|TypedArray|DataView/i);
    assert.equal(await readFile(report, 'utf8'), 'original evidence');
    const contractPath = join(directory, 'contract.json');
    const contractText = JSON.stringify(DEFAULT_CONTRACT);
    await writeFile(contractPath, contractText);
    const protectedOutput = await cli(['--fixture', 'safe-refactor', '--contract', contractPath, '--out', contractPath, '--force']);
    assert.equal(protectedOutput.code, 2);
    assert.match(protectedOutput.stderr, /replace a comparison input/);
    assert.equal(await readFile(contractPath, 'utf8'), contractText);
    const alias = join(directory, 'alias.json');
    await symlink(report, alias);
    const linkedOutput = await cli(['--fixture', 'safe-refactor', '--out', alias, '--force']);
    assert.equal(linkedOutput.code, 2);
    assert.match(linkedOutput.stderr, /symbolic link/);
    assert.equal(await readFile(report, 'utf8'), 'original evidence');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('out-file protection and explicit replacement preserve evidence', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-cli-'));
  try {
    const path = join(directory, 'evidence.html');
    const first = await cli(['--fixture', 'safe-refactor', '--format', 'html', '--out', path]);
    assert.equal(first.code, 0, first.stderr);
    assert.ok((await readFile(path, 'utf8')).includes('<!doctype html>'));
    const duplicate = await cli(['--fixture', 'safe-refactor', '--format', 'html', '--out', path]);
    assert.equal(duplicate.code, 2);
    assert.match(duplicate.stderr, /already exists/);
    const forced = await cli(['--fixture', 'safe-refactor', '--format', 'html', '--out', path, '--force']);
    assert.equal(forced.code, 0, forced.stderr);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('child adapter timeouts, early exits, and bad outputs fail closed', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-adapters-'));
  try {
    const hangs = join(directory, 'hangs.mjs');
    await writeFile(hangs, 'export function evaluate() { while (true) {} }');
    await assert.rejects(createLocalEvaluator(hangs, 250)({ kind: 'cart', subtotalCents: 100 }), /timeout/);
    const exits = join(directory, 'exits.mjs');
    await writeFile(exits, 'export function evaluate() { process.exit(0); }');
    await assert.rejects(createLocalEvaluator(exits, 2000)({ kind: 'cart', subtotalCents: 100 }), /before returning/);
    const bad = join(directory, 'bad.mjs');
    await writeFile(bad, 'export function evaluate() { return undefined; }');
    await assert.rejects(createLocalEvaluator(bad, 2000)({ kind: 'cart', subtotalCents: 100 }), /undefined/);
    const nonfinite = join(directory, 'nonfinite.mjs');
    await writeFile(nonfinite, 'export function evaluate() { return { amount: NaN }; }');
    await assert.rejects(createLocalEvaluator(nonfinite, 2000)({ kind: 'cart', subtotalCents: 100 }), /finite/);
    for (const [name, source] of [
      ['getter', 'return { get value() { throw new Error("getter should not run"); } };'],
      ['sparse', 'return { values: new Array(2) };'],
      ['hidden', 'return Object.defineProperty({}, "hidden", { value: 1 });'],
      ['symbol', 'return { [Symbol("private")]: 1 };'],
    ]) {
      const adapter = join(directory, `${name}.mjs`);
      await writeFile(adapter, `export function evaluate() { ${source} }`);
      await assert.rejects(createLocalEvaluator(adapter, 2000)({ kind: 'cart', subtotalCents: 100 }), /plain JSON/);
    }
    const asyncAdapter = join(directory, 'async.mjs');
    await writeFile(asyncAdapter, 'export async function evaluate(input) { return { kind: input.kind, value: 42 }; }');
    assert.deepEqual(await createLocalEvaluator(asyncAdapter, 2000)({ kind: 'cart' }), { kind: 'cart', value: 42 });
    const multibyte = join(directory, 'multibyte.mjs');
    await writeFile(multibyte, 'export function evaluate() { return { value: "界".repeat(350000) }; }');
    await assert.rejects(createLocalEvaluator(multibyte, 2000)({ kind: 'cart' }), /exceeds 100 KB/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

async function actionWorkspace() {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-action-'));
  const contract = structuredClone(DEFAULT_CONTRACT);
  contract.scenarios = [contract.scenarios[0]];
  contract.rules = contract.rules.filter(rule => rule.id === contract.scenarios[0].ruleId);
  await writeFile(join(directory, 'contract.json'), JSON.stringify(contract));
  const observed = JSON.stringify(contract.scenarios[0].expected);
  await writeFile(join(directory, 'baseline.mjs'), `export function evaluate() { return ${observed}; }`);
  await writeFile(join(directory, 'candidate file;$(literal).mjs'), `export function evaluate() { return { ...${observed}, workflowOutputAvailable: Boolean(process.env.GITHUB_OUTPUT) }; }`);
  return { directory, contract };
}

let actionSequence = 0;
async function action(directory, overrides = {}, args = []) {
  actionSequence += 1;
  const outputPath = join(directory, `runner-output-${actionSequence}`);
  const summaryPath = join(directory, `runner-summary-${actionSequence}`);
  const env = {
    ...process.env,
    GITHUB_WORKSPACE: directory,
    GITHUB_OUTPUT: outputPath,
    GITHUB_STEP_SUMMARY: summaryPath,
    SILENTCHANGE_BASELINE: 'baseline.mjs',
    SILENTCHANGE_CANDIDATE: 'candidate file;$(literal).mjs',
    SILENTCHANGE_CONTRACT: 'contract.json',
    SILENTCHANGE_REPORT_DIRECTORY: `report with spaces ${actionSequence}`,
    SILENTCHANGE_TIMEOUT: '5000',
    SILENTCHANGE_FAIL_ON_FINDINGS: 'true',
    ...overrides,
  };
  let result;
  try {
    result = { ...await execute(process.execPath, [join(root, 'scripts/github-action.mjs'), ...args], { cwd: directory, env, timeout: 30_000, maxBuffer: 4_000_000 }), code: 0 };
  } catch (error) {
    if (typeof error.code !== 'number') throw error;
    result = { stdout: error.stdout, stderr: error.stderr, code: error.code };
  }
  const output = await readFile(outputPath, 'utf8').catch(() => '');
  const outputs = Object.fromEntries(output.trim().split('\n').filter(Boolean).map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  return { ...result, outputs, summaryPath };
}

test('Action executes literal adapter paths, exports valid evidence, and exposes outcomes before gating', async () => {
  const { directory, contract } = await actionWorkspace();
  try {
    const pass = await action(directory);
    assert.equal(pass.code, 0, pass.stderr);
    assert.equal(pass.outputs.status, 'passed');
    assert.equal(pass.outputs['exit-code'], '0');
    assert.equal(pass.outputs.total, '1');
    const evidence = JSON.parse(await readFile(join(directory, pass.outputs['report-path']), 'utf8'));
    assert.equal((await verifyReport(evidence)).valid, true);
    assert.equal(evidence.results[0].candidate.workflowOutputAvailable, false);
    assert.ok((await readFile(join(directory, pass.outputs['html-path']), 'utf8')).startsWith('<!doctype html>'));
    assert.match(await readFile(join(directory, pass.outputs['markdown-path']), 'utf8'), /Frozen business contract/);
    assert.match(await readFile(pass.summaryPath, 'utf8'), /SilentChange: passed/);

    const expected = contract.scenarios[0].expected;
    const key = contract.scenarios[0].displayKey;
    await writeFile(join(directory, 'candidate file;$(literal).mjs'), `export function evaluate() { return ${JSON.stringify({ ...expected, [key]: Number(expected[key]) + 1 })}; }`);
    const findings = await action(directory, { SILENTCHANGE_FAIL_ON_FINDINGS: 'false' });
    assert.equal(findings.code, 0, findings.stderr);
    assert.equal(findings.outputs.status, 'findings');
    assert.equal(findings.outputs['exit-code'], '1');
    assert.equal(findings.outputs.regressions, '1');

    await writeFile(join(directory, 'candidate file;$(literal).mjs'), 'export function evaluate() { throw new Error("controlled failure"); }');
    const error = await action(directory);
    assert.equal(error.code, 0, error.stderr);
    assert.equal(error.outputs.status, 'error');
    assert.equal(error.outputs['exit-code'], '2');
    assert.equal(error.outputs.errors, '1');
    assert.ok(error.outputs['report-path']);
    assert.ok(error.outputs['html-path']);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('Action rejects missing inputs, escaping paths, symlinks, invalid policies, and existing reports', async () => {
  const { directory } = await actionWorkspace();
  try {
    for (const invalid of [
      { SILENTCHANGE_BASELINE: '' },
      { SILENTCHANGE_BASELINE: '../baseline.mjs' },
      { SILENTCHANGE_BASELINE: join(directory, 'baseline.mjs') },
      { SILENTCHANGE_REPORT_DIRECTORY: '.git/output' },
      { SILENTCHANGE_REPORT_DIRECTORY: '../outside' },
      { SILENTCHANGE_REPORT_DIRECTORY: 'report\nforged=output' },
      { SILENTCHANGE_TIMEOUT: '0' },
      { SILENTCHANGE_FAIL_ON_FINDINGS: 'sometimes' },
    ]) {
      const result = await action(directory, invalid);
      assert.equal(result.code, 2, JSON.stringify(invalid));
      assert.equal(result.outputs.status, 'error');
      assert.equal(result.outputs['report-path'], '');
    }
    await symlink(join(directory, 'baseline.mjs'), join(directory, 'linked.mjs'));
    const linked = await action(directory, { SILENTCHANGE_BASELINE: 'linked.mjs' });
    assert.equal(linked.code, 2);
    assert.match(linked.stderr, /symbolic links/);
    const first = await action(directory, { SILENTCHANGE_REPORT_DIRECTORY: 'existing-report' });
    assert.equal(first.code, 0, first.stderr);
    const before = await readFile(join(directory, first.outputs['report-path']), 'utf8');
    const duplicate = await action(directory, { SILENTCHANGE_REPORT_DIRECTORY: 'existing-report' });
    assert.equal(duplicate.code, 2);
    assert.match(duplicate.stderr, /already exist/);
    assert.equal(await readFile(join(directory, first.outputs['report-path']), 'utf8'), before);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('Action accepts no-code JSON snapshots and preserves their provenance', async () => {
  const { directory, contract } = await actionWorkspace();
  try {
    const snapshot = { schemaVersion: 1, observations: [{ input: contract.scenarios[0].input, output: contract.scenarios[0].expected }] };
    await writeFile(join(directory, 'before.json'), JSON.stringify(snapshot));
    await writeFile(join(directory, 'after.json'), JSON.stringify(snapshot));
    const result = await action(directory, { SILENTCHANGE_BASELINE: 'before.json', SILENTCHANGE_CANDIDATE: 'after.json' });
    assert.equal(result.code, 0, result.stderr);
    assert.equal(result.outputs.status, 'passed');
    const report = JSON.parse(await readFile(join(directory, result.outputs['report-path']), 'utf8'));
    assert.equal(report.provenance.kind, 'json-snapshot');
    assert.equal((await verifyReport(report)).valid, true);
    assert.match(await readFile(join(directory, result.outputs['html-path']), 'utf8'), /JSON/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('Action gate never waives execution errors and makes findings policy explicit', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-gate-'));
  try {
    for (const [code, policy, expected] of [
      ['0', 'true', 0], ['0', 'false', 0], ['1', 'true', 1],
      ['1', 'false', 0], ['2', 'true', 1], ['2', 'false', 1],
      ['unknown', 'false', 2], ['0', 'sometimes', 2],
    ]) {
      const result = await action(directory, { SILENTCHANGE_EXIT_CODE: code, SILENTCHANGE_FAIL_ON_FINDINGS: policy }, ['--gate']);
      assert.equal(result.code, expected, `${code}/${policy}: ${result.stderr}`);
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});
