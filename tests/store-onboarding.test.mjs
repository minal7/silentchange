import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { verifyReport } from '../core/index.mjs';
import { normalizeStoreSetup, createStoreContract } from '../core/store-presets.mjs';

const execute = promisify(execFile);
const entry = fileURLToPath(new URL('../cli/silentchange.mjs', import.meta.url));
async function cli(cwd, args) {
  try { return { ...await execute(process.execPath, [entry, ...args], { cwd, timeout: 30_000, maxBuffer: 4_000_000 }), code: 0 }; }
  catch (error) {
    if (typeof error.code !== 'number') throw error;
    return { stdout: error.stdout, stderr: error.stderr, code: error.code };
  }
}

for (const mode of ['snapshot', 'adapter']) {
  for (const [preset, count] of [['retail', 16], ['digital', 10], ['subscription', 3], ['custom', 3]]) {
    test(`${preset} ${mode} starter runs passing and negative controls from saved configuration`, async () => {
      const directory = await mkdtemp(join(tmpdir(), 'silentchange-store-'));
      try {
        const extension = mode === 'snapshot' ? 'json' : 'mjs';
        const initialized = await cli(directory, ['init', 'checks', '--preset', preset, '--mode', mode, '--currency', 'EUR', '--store-name', 'Example shop']);
        assert.equal(initialized.code, 0, initialized.stderr);
        assert.equal((await cli(directory, ['doctor', 'checks'])).code, 0);
        const negative = await cli(directory, ['run', 'checks']);
        assert.equal(negative.code, 1, negative.stderr);
        const report = JSON.parse(negative.stdout);
        assert.equal((await verifyReport(report)).valid, true);
        assert.equal(report.contract.currency, 'EUR');
        assert.match(report.contract.name, /Example shop/);
        assert.deepEqual([report.summary.total, report.summary.regressions, report.summary.baselineDrift, report.summary.errors], [count, 1, 0, 0]);
        assert.equal(report.provenance.kind, mode === 'snapshot' ? 'json-snapshot' : 'local-adapter');
        const positive = await cli(directory, ['--baseline', `checks/baseline.${extension}`, '--candidate', `checks/baseline.${extension}`, '--contract', 'checks/contract.json']);
        assert.equal(positive.code, 0, positive.stderr);
        assert.equal(JSON.parse(positive.stdout).summary.passed, count);
        if (mode === 'snapshot') assert.ok(!(await readdir(join(directory, 'checks'))).some(file => file.endsWith('.mjs')));
      } finally { await rm(directory, { recursive: true, force: true }); }
    });
  }
}

test('store currency and policy overrides retain explicit values and real controls', async () => {
  assert.equal(normalizeStoreSetup({ currency: 'JPY' }).policy.freeShippingThresholdCents, 250);
  assert.equal(normalizeStoreSetup({ currency: 'KWD' }).policy.freeShippingThresholdCents, 250000);
  for (const currency of ['USD', 'EUR', 'JPY', 'KWD']) {
    const contract = createStoreContract({ currency, preset: 'subscription' });
    assert.equal(contract.scenarios[0].expected.chargeMinorUnits, currency === 'JPY' ? 10 : currency === 'KWD' ? 10000 : 1000);
  }
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-store-config-'));
  try {
    await writeFile(join(directory, 'settings.json'), JSON.stringify({ schemaVersion: 1, storeName: 'Original name', preset: 'retail', currency: 'JPY', mode: 'snapshot', policy: { freeShippingThresholdCents: 0, shippingFeeCents: 0 } }));
    const init = await cli(directory, ['init', '--config', 'settings.json', '--store-name', 'Overridden name']);
    assert.equal(init.code, 0, init.stderr);
    const contract = JSON.parse(await readFile(join(directory, '.silentchange/contract.json'), 'utf8'));
    assert.match(contract.name, /Overridden name/);
    assert.equal(contract.currency, 'JPY');
    assert.equal(contract.policy.shippingFeeCents, 0);
    const negative = await cli(directory, ['run']);
    assert.equal(negative.code, 1, negative.stderr);
    assert.equal(JSON.parse(negative.stdout).summary.errors, 0);
    const configuration = await readFile(join(directory, '.silentchange/silentchange.json'), 'utf8');
    const protectedRun = await cli(directory, ['run', '--out', '.silentchange/silentchange.json', '--force']);
    assert.equal(protectedRun.code, 2);
    assert.equal(await readFile(join(directory, '.silentchange/silentchange.json'), 'utf8'), configuration);
    const runElsewhere = await cli(tmpdir(), ['run', join(directory, '.silentchange')]);
    assert.equal(runElsewhere.code, 1, runElsewhere.stderr);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('snapshots reject malformed/ambiguous evidence and missing observations never pass', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-snapshot-'));
  try {
    assert.equal((await cli(directory, ['init', '--preset', 'custom', '--mode', 'snapshot'])).code, 0);
    const baselinePath = join(directory, '.silentchange/baseline.json');
    const candidatePath = join(directory, '.silentchange/candidate.json');
    const original = JSON.parse(await readFile(baselinePath, 'utf8'));
    const missing = structuredClone(original);
    missing.observations.pop();
    await writeFile(candidatePath, JSON.stringify(missing));
    const failed = await cli(directory, ['run']);
    assert.equal(failed.code, 2);
    const report = JSON.parse(failed.stdout);
    assert.equal(report.summary.errors, 1);
    assert.match(report.results.find(item => item.status === 'error').errors.candidate, /no observation for this exact input/);
    assert.equal((await verifyReport(report)).valid, true);
    const doctor = await cli(directory, ['doctor']);
    assert.equal(doctor.code, 2);
    assert.match(doctor.stdout, /FAIL Candidate file/);
    const duplicate = structuredClone(original);
    duplicate.observations.push(structuredClone(duplicate.observations[0]));
    const nullOutput = structuredClone(original);
    nullOutput.observations[0].output = null;
    const oversized = structuredClone(original);
    oversized.observations[0].output = { value: '界'.repeat(34000) };
    for (const value of [duplicate, nullOutput, oversized, { ...original, unrecognized: true }, { schemaVersion: 1, observations: [] }]) {
      await writeFile(candidatePath, JSON.stringify(value));
      const invalid = await cli(directory, ['run']);
      assert.equal(invalid.code, 2);
      assert.match(invalid.stderr, /Snapshot/);
      assert.equal(invalid.stdout, '');
    }
    // JSON key order does not change an observation's identity.
    original.observations = original.observations.map(item => ({ input: { data: Object.fromEntries(Object.entries(item.input.data).reverse()), kind: 'custom' }, output: item.output }));
    await writeFile(candidatePath, JSON.stringify(original));
    const ordered = await cli(directory, ['run']);
    assert.equal(ordered.code, 0, ordered.stderr);
    assert.equal(JSON.parse(ordered.stdout).summary.passed, 3);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('mixed adapter and snapshot evidence identifies each input mode', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-mixed-'));
  try {
    assert.equal((await cli(directory, ['init', 'json', '--mode', 'snapshot', '--preset', 'subscription'])).code, 0);
    assert.equal((await cli(directory, ['init', 'code', '--mode', 'adapter', '--preset', 'subscription'])).code, 0);
    const result = await cli(directory, ['--baseline', 'json/baseline.json', '--candidate', 'code/baseline.mjs', '--contract', 'json/contract.json']);
    assert.equal(result.code, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.provenance.kind, 'local-adapter');
    assert.deepEqual(report.provenance.inputModes, { baseline: 'json-snapshot', candidate: 'local-adapter' });
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('invalid setup options and saved configurations fail before execution', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-invalid-setup-'));
  try {
    for (const args of [
      ['init', '--preset', 'unknown'], ['init', '--currency', 'not-money'], ['init', '--mode', 'automatic'],
      ['init', '--preset', 'retail', '--preset', 'digital'], ['init', '--store-name', 'bad\nname'],
      ['run', '--fixture', 'safe-refactor'], ['run', '--baseline', 'something.mjs'],
    ]) assert.equal((await cli(directory, args)).code, 2, args.join(' '));
    assert.deepEqual(await readdir(directory), []);
    await writeFile(join(directory, 'settings.json'), JSON.stringify({ schemaVersion: 1, policy: { wrongName: 10 } }));
    assert.equal((await cli(directory, ['init', '--config', 'settings.json'])).code, 2);
    assert.equal((await cli(directory, ['init', '--mode', 'snapshot'])).code, 0);
    await writeFile(join(directory, '.silentchange/silentchange.json'), JSON.stringify({ schemaVersion: 1, baseline: 'baseline.json', candidate: 'candidate.json', contract: 'contract.json', timeout: 0 }));
    assert.equal((await cli(directory, ['run'])).code, 2);
    const doctor = await cli(directory, ['doctor']);
    assert.equal(doctor.code, 2);
    assert.match(doctor.stdout, /FAIL Project configuration/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('malformed UTF-8 cannot silently change snapshot inputs, contracts, or setup paths', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-invalid-encoding-'));
  try {
    assert.equal((await cli(directory, ['init', 'checks', '--preset', 'custom', '--mode', 'snapshot'])).code, 0);
    const contract = structuredClone(createStoreContract({ preset: 'custom', storeName: 'Store \ufffd' }));
    contract.scenarios.forEach(scenario => { scenario.input.data.sku = '\ufffd'; });
    const snapshot = { schemaVersion: 1, observations: contract.scenarios.map(scenario => ({ input: scenario.input, output: scenario.expected })) };
    const configuration = { schemaVersion: 1, baseline: 'baseline.json', candidate: 'candidate-\ufffd.json', contract: 'contract.json' };
    const originals = new Map([
      ['checks/contract.json', Buffer.from(JSON.stringify(contract))],
      ['checks/baseline.json', Buffer.from(JSON.stringify(snapshot))],
      ['checks/candidate-\ufffd.json', Buffer.from(JSON.stringify(snapshot))],
      ['checks/silentchange.json', Buffer.from(JSON.stringify(configuration))],
      ['settings.json', Buffer.from(JSON.stringify({ storeName: 'Store \ufffd', preset: 'custom', mode: 'snapshot' }))],
    ]);
    for (const [path, bytes] of originals) await writeFile(join(directory, path), bytes);
    const valid = await cli(directory, ['run', 'checks']);
    assert.equal(valid.code, 0, valid.stderr); // A real replacement character is valid data.

    const marker = Buffer.from('\ufffd');
    for (const [path, bytes] of originals) {
      const at = bytes.indexOf(marker);
      assert.ok(at >= 0);
      const malformed = Buffer.concat([bytes.subarray(0, at), Buffer.from([0xff]), bytes.subarray(at + marker.length)]);
      await writeFile(join(directory, path), malformed);
      const result = await cli(directory, path === 'settings.json' ? ['init', 'invalid-setup', '--config', path] : ['run', 'checks']);
      assert.equal(result.code, 2, `${path}: ${result.stderr}`);
      assert.match(result.stderr, /valid UTF-8 JSON/);
      assert.equal(result.stdout, '');
      await writeFile(join(directory, path), bytes);
    }
    assert.ok(!(await readdir(directory)).includes('invalid-setup'));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('UTF-8 BOM files from editors work across setup, configuration, contracts, and snapshots', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-bom-'));
  const bom = Buffer.from([0xef, 0xbb, 0xbf]);
  try {
    await writeFile(join(directory, 'settings.json'), Buffer.concat([bom, Buffer.from(JSON.stringify({ preset: 'subscription', mode: 'snapshot', currency: 'KWD' }))]));
    const initialized = await cli(directory, ['init', 'checks', '--config', 'settings.json']);
    assert.equal(initialized.code, 0, initialized.stderr);
    for (const file of ['silentchange.json', 'contract.json', 'baseline.json', 'candidate.json']) {
      const path = join(directory, 'checks', file);
      await writeFile(path, Buffer.concat([bom, await readFile(path)]));
    }
    const doctor = await cli(directory, ['doctor', 'checks']);
    assert.equal(doctor.code, 0, doctor.stderr || doctor.stdout);
    const comparison = await cli(directory, ['run', 'checks']);
    assert.equal(comparison.code, 1, comparison.stderr);
    const report = JSON.parse(comparison.stdout);
    assert.equal((await verifyReport(report)).valid, true);
    assert.equal(report.summary.regressions, 1);
    const originalBytes = await readFile(join(directory, 'checks/baseline.json'));
    assert.equal(report.provenance.baselineSha256, createHash('sha256').update(originalBytes).digest('hex'));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('a broken saved configuration cannot silently fall back to legacy adapter paths', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'silentchange-config-link-'));
  try {
    assert.equal((await cli(directory, ['init', 'checks', '--preset', 'custom'])).code, 0);
    const starter = join(directory, 'checks');
    const source = await readFile(join(starter, 'baseline.mjs'), 'utf8');
    await writeFile(join(starter, 'candidate.mjs'), source);
    await rm(join(starter, 'silentchange.json'));
    const legacy = await cli(directory, ['run', 'checks']);
    assert.equal(legacy.code, 0, legacy.stderr);
    assert.equal(JSON.parse(legacy.stdout).summary.passed, 3);

    await writeFile(join(starter, 'baseline.mjs'), `import { writeFileSync } from 'node:fs';\nwriteFileSync(new URL('./executed', import.meta.url), 'unexpected');\n${source}`);
    await symlink(join(directory, 'missing-configuration.json'), join(starter, 'silentchange.json'));
    const failed = await cli(directory, ['run', 'checks']);
    assert.equal(failed.code, 2, failed.stderr);
    assert.equal(failed.stdout, '');
    const doctor = await cli(directory, ['doctor', 'checks']);
    assert.equal(doctor.code, 2);
    assert.match(doctor.stdout, /FAIL Project configuration/);
    assert.ok(!(await readdir(starter)).includes('executed'));
  } finally { await rm(directory, { recursive: true, force: true }); }
});
