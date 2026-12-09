import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContract, verifyReport } from '../core/index.mjs';

const execute = promisify(execFile);
const entry = fileURLToPath(new URL('../cli/silentchange.mjs', import.meta.url));

async function cli(cwd, args) {
  try {
    return { ...await execute(process.execPath, [entry, ...args], { cwd, timeout: 30_000, maxBuffer: 4_000_000 }), code: 0 };
  } catch (error) {
    if (typeof error.code !== 'number') throw error;
    return { stdout: error.stdout, stderr: error.stderr, code: error.code };
  }
}

test('init creates a self-contained starter with working negative and positive controls', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange starter '));
  try {
    const initialized = await cli(directory, ['init']);
    assert.equal(initialized.code, 0, initialized.stderr);
    assert.match(initialized.stdout, /Controlled retail example: 8 rules, 16 scenarios/);
    const starter = join(directory, '.silentchange');
    assert.deepEqual((await readdir(starter)).sort(), ['.gitignore', 'README.md', 'baseline.mjs', 'candidate.mjs', 'contract.json', 'github-action.example.yml', 'silentchange.json', 'store.json']);
    const contract = JSON.parse(await readFile(join(starter, 'contract.json'), 'utf8'));
    assert.equal(validateContract(contract).valid, true);
    assert.equal(contract.rules.length, 8);
    assert.equal(contract.scenarios.length, 16);
    assert.deepEqual(contract.scenarios.slice(0, 3).map(scenario => scenario.input.subtotalCents), [24999, 25000, 25001]);
    const args = ['--baseline', join(starter, 'baseline.mjs'), '--candidate', join(starter, 'candidate.mjs'), '--contract', join(starter, 'contract.json')];
    const negative = await cli(directory, args);
    assert.equal(negative.code, 1, negative.stderr);
    assert.match(negative.stderr, /16 scenarios · 15 passed · 1 regression ·/);
    const report = JSON.parse(negative.stdout);
    assert.equal((await verifyReport(report)).valid, true);
    assert.deepEqual([report.summary.total, report.summary.passed, report.summary.regressions, report.summary.errors], [16, 15, 1, 0]);
    assert.equal(report.results.find(result => result.status === 'regression').id, 'ship-exact');
    args[3] = join(starter, 'baseline.mjs');
    const positive = await cli(directory, args);
    assert.equal(positive.code, 0, positive.stderr);
    assert.equal(JSON.parse(positive.stdout).summary.passed, 16);
    const doctor = await cli(directory, ['doctor']);
    assert.equal(doctor.code, 0, doctor.stderr);
    assert.match(doctor.stdout, /PASS Contract: 8 rules, 16 scenarios/);
    const workflow = await readFile(join(starter, 'github-action.example.yml'), 'utf8');
    assert.match(workflow, /uses: minal7\/silentchange@v0\.3\.0/);
    assert.match(workflow, /baseline: "\.silentchange\/baseline\.mjs"/);
    assert.match(workflow, /always\(\)/);
    assert.doesNotMatch(workflow, /pull_request_target/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('init never replaces an existing directory, file, or symbolic link', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange preserve '));
  try {
    const existing = join(directory, 'existing');
    await mkdir(existing);
    await writeFile(join(existing, 'contract.json'), 'user contract');
    const file = join(directory, 'file');
    await writeFile(file, 'user file');
    const link = join(directory, 'linked');
    await symlink(existing, link, 'dir');
    const dangling = join(directory, 'dangling');
    await symlink(join(directory, 'absent'), dangling, 'dir');
    for (const target of [existing, file, link, dangling]) {
      const result = await cli(directory, ['init', target]);
      assert.equal(result.code, 2, target);
      assert.match(result.stderr, /already exists/);
    }
    assert.equal(await readFile(join(existing, 'contract.json'), 'utf8'), 'user contract');
    assert.deepEqual(await readdir(existing), ['contract.json']);
    assert.equal(await readFile(file, 'utf8'), 'user file');
    assert.equal((await lstat(link)).isSymbolicLink(), true);
    assert.equal((await lstat(dangling)).isSymbolicLink(), true);
    const forced = await cli(directory, ['init', existing, '--force']);
    assert.equal(forced.code, 2);
    assert.equal(await readFile(join(existing, 'contract.json'), 'utf8'), 'user contract');
    const missingParent = await cli(directory, ['init', 'missing/child']);
    assert.equal(missingParent.code, 2);
    assert.match(missingParent.stderr, /parent directory does not exist/);
    assert.ok(!(await readdir(directory)).includes('missing'));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('doctor reports configuration problems without executing either adapter', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange doctor '));
  try {
    assert.equal((await cli(directory, ['init'])).code, 0);
    const starter = join(directory, '.silentchange');
    await writeFile(join(starter, 'candidate.mjs'), 'import { writeFileSync } from "node:fs"; writeFileSync(new URL("./executed", import.meta.url), "bad"); throw new Error("must not run");');
    const healthyFiles = await cli(directory, ['doctor']);
    assert.equal(healthyFiles.code, 0, healthyFiles.stderr);
    assert.match(healthyFiles.stdout, /No adapter code was executed/);
    assert.ok(!(await readdir(starter)).includes('executed'));
    await writeFile(join(starter, 'contract.json'), '{}');
    await rm(join(starter, 'baseline.mjs'));
    const invalid = await cli(directory, ['doctor']);
    assert.equal(invalid.code, 2);
    assert.match(invalid.stdout, /FAIL Contract:/);
    assert.match(invalid.stdout, /FAIL Baseline file:/);
    assert.match(invalid.stdout, /PASS Candidate file:/);
    assert.ok(!(await readdir(starter)).includes('executed'));
    for (const args of [['init', ''], ['doctor', '--force'], ['init', 'line\nbreak'], ['init', '${{ expression }}']]) {
      assert.equal((await cli(directory, args)).code, 2);
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('custom starter paths and printed POSIX commands preserve literal shell characters', { skip: process.platform === 'win32' }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange literal '));
  try {
    const target = "starter's ;$(touch NEVER_RUN)";
    const result = await cli(directory, ['init', target]);
    assert.equal(result.code, 0, result.stderr);
    const command = result.stdout.split('\n').find(line => line.startsWith('node ') && line.includes('passing.html'));
    assert.ok(command);
    const passing = await execute('sh', ['-c', command], { cwd: directory, timeout: 30_000, maxBuffer: 1_000_000 });
    assert.match(passing.stderr, /16 scenarios · 16 passed · 0 regressions/);
    assert.ok((await readFile(join(directory, target, 'reports/passing.html'), 'utf8')).startsWith('<!doctype html>'));
    assert.ok(!(await readdir(directory)).includes('NEVER_RUN'));
    const workflow = await readFile(join(directory, target, 'github-action.example.yml'), 'utf8');
    assert.match(workflow, /baseline: "starter's ;\$\(touch NEVER_RUN\)\/baseline\.mjs"/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
