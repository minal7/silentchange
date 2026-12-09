#!/usr/bin/env node
/** Exercise the real npm tarball locally, without a registry or publishing. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'silentchange package '));
const npmCommand = process.env.npm_execpath ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npmPrefix = process.env.npm_execpath ? [process.env.npm_execpath] : [];
const environment = { ...process.env, npm_config_cache: join(temporary, 'cache'), npm_config_offline: 'true', npm_config_audit: 'false', npm_config_fund: 'false' };

async function npm(args, cwd) {
  try {
    return { ...await execute(npmCommand, [...npmPrefix, ...args], { cwd, env: environment, maxBuffer: 4_000_000, timeout: 120_000 }), code: 0 };
  } catch (error) {
    if (typeof error.code !== 'number') throw error;
    return { stdout: error.stdout, stderr: error.stderr, code: error.code };
  }
}

try {
  const packed = await npm(['pack', '--json', '--ignore-scripts', '--pack-destination', temporary], root);
  assert.equal(packed.code, 0, packed.stderr);
  const [metadata] = JSON.parse(packed.stdout);
  const paths = metadata.files.map(file => file.path);
  for (const required of ['package.json', 'cli/silentchange.mjs', 'cli/adapter-worker.mjs', 'cli/output.mjs', 'cli/onboarding.mjs', 'cli/contract-file.mjs', 'cli/project-config.mjs', 'cli/snapshots.mjs', 'cli/starter-examples.mjs', 'core/index.mjs', 'core/index.d.mts', 'core/json.mjs', 'core/money.mjs', 'core/store-presets.mjs', 'examples/contract.json', 'docs/CLI.md', 'docs/STORES.md', 'LICENSE']) {
    assert.ok(paths.includes(required), `Published CLI package is missing ${required}`);
  }
  assert.ok(paths.every(path => !path.split('/').some(part => ['.git', '.openai', 'node_modules', 'dist', 'downloads', 'reports'].includes(part)) && !path.split('/').at(-1).startsWith('.env')));
  const tarball = join(temporary, metadata.filename);
  await writeFile(join(temporary, 'package.json'), JSON.stringify({ name: 'silentchange-consumer-smoke', private: true, type: 'module' }));
  const oneShot = await npm(['exec', '--offline', '--yes', '--package', tarball, '--', 'silentchange', '--version'], temporary);
  assert.equal(oneShot.code, 0, oneShot.stderr);
  assert.equal(oneShot.stdout.trim(), metadata.version);
  const installed = await npm(['install', '--ignore-scripts', '--no-package-lock', '--no-audit', '--no-fund', tarball], temporary);
  assert.equal(installed.code, 0, installed.stderr);
  const packageJson = JSON.parse(await readFile(join(temporary, 'node_modules/silentchange/package.json'), 'utf8'));
  assert.deepEqual(packageJson.dependencies ?? {}, {}, 'The installed CLI must have no runtime dependencies.');
  assert.equal(packageJson.bin.silentchange, 'cli/silentchange.mjs');

  const version = await npm(['exec', '--offline', '--', 'silentchange', '--version'], temporary);
  assert.equal(version.code, 0, version.stderr);
  assert.equal(version.stdout.trim(), packageJson.version);
  const passing = await npm(['exec', '--offline', '--', 'silentchange', '--fixture', 'safe-refactor'], temporary);
  assert.equal(passing.code, 0, passing.stderr);
  assert.equal(JSON.parse(passing.stdout).summary.passed, 16);
  const regression = await npm(['exec', '--offline', '--', 'silentchange', '--fixture', 'checkout-redesign'], temporary);
  assert.equal(regression.code, 1, regression.stderr);
  assert.equal(JSON.parse(regression.stdout).summary.regressions, 3);
  const invalid = await npm(['exec', '--offline', '--', 'silentchange', '--format', 'json'], temporary);
  assert.equal(invalid.code, 2, invalid.stderr);

  const initialized = await npm(['exec', '--offline', '--', 'silentchange', 'init'], temporary);
  assert.equal(initialized.code, 0, initialized.stderr);
  const doctor = await npm(['exec', '--offline', '--', 'silentchange', 'doctor'], temporary);
  assert.equal(doctor.code, 0, doctor.stderr);
  const starterArgs = ['exec', '--offline', '--', 'silentchange', '--baseline', '.silentchange/baseline.mjs', '--candidate', '.silentchange/candidate.mjs', '--contract', '.silentchange/contract.json'];
  const starterRegression = await npm(starterArgs, temporary);
  assert.equal(starterRegression.code, 1, starterRegression.stderr);
  const starterSummary = JSON.parse(starterRegression.stdout).summary;
  assert.equal(starterSummary.total, 16);
  assert.ok(starterSummary.regressions > 0);
  assert.equal(starterSummary.errors, 0);
  const candidateIndex = starterArgs.indexOf('--candidate') + 1;
  starterArgs[candidateIndex] = '.silentchange/baseline.mjs';
  const starterPassing = await npm(starterArgs, temporary);
  assert.equal(starterPassing.code, 0, starterPassing.stderr);
  assert.equal(JSON.parse(starterPassing.stdout).summary.passed, 16);

  // Exercise the installed package's new route, including non-USD custom input.
  // This catches missing modules and generated path errors that source tests miss.
  const snapshotInit = await npm(['exec', '--offline', '--', 'silentchange', 'init', 'subscription-checks', '--preset', 'subscription', '--currency', 'KWD', '--mode', 'snapshot'], temporary);
  assert.equal(snapshotInit.code, 0, snapshotInit.stderr);
  const snapshotDoctor = await npm(['exec', '--offline', '--', 'silentchange', 'doctor', 'subscription-checks'], temporary);
  assert.equal(snapshotDoctor.code, 0, snapshotDoctor.stderr);
  const snapshotRun = await npm(['exec', '--offline', '--', 'silentchange', 'run', 'subscription-checks'], temporary);
  assert.equal(snapshotRun.code, 1, snapshotRun.stderr);
  const snapshotReport = JSON.parse(snapshotRun.stdout);
  assert.equal(snapshotReport.contract.currency, 'KWD');
  assert.equal(snapshotReport.provenance.kind, 'json-snapshot');
  assert.equal(snapshotReport.summary.regressions, 1);
  assert.equal(snapshotReport.summary.errors, 0);

  const consumer = await execute(process.execPath, ['--input-type=module', '-e', 'const core = await import("silentchange"); const exports = await import("silentchange/export"); const report = await core.runComparison({ fixtureId: "safe-refactor" }); if (!(await core.verifyReport(report)).valid || !(await exports.reportToHtml(report)).startsWith("<!doctype html>")) process.exit(1);'], { cwd: temporary, env: environment, timeout: 30_000 });
  assert.equal(consumer.stderr, '');
  console.log(`Package smoke passed: ${metadata.filename}; offline install; installed executable; version; pass/regression/error exits; init/doctor; retail controls; KWD subscription snapshots; saved run config; ESM core and export imports.`);
} catch (error) {
  console.error(`Package smoke failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await rm(temporary, { recursive: true, force: true });
}
