import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONTRACT, runComparison, validateReport, verifyReport } from '../core/index.mjs';
import { MAX_REPORT_BYTES, jsonByteLength } from '../core/json.mjs';
import { STORAGE_KEY, RECOVERY_KEY, readWorkspace, saveWorkspace, preserveRecovery, readRecovery, parseReportBytes, prepareImportedReport, mergeWorkspaceReport } from '../src/workspace.mjs';

function memoryStorage(initial = {}) {
  const entries = new Map(Object.entries(initial));
  return { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value), entries };
}

test('report decoding rejects malformed UTF-8 before replacement can alter verifiable evidence', async () => {
  const report = { ...structuredClone(await runComparison({ fixtureId: 'safe-refactor' })), title: 'BAD_BYTE_MARKER' };
  const source = JSON.stringify(report);
  const original = Buffer.from(source, 'utf8');
  const offset = original.indexOf('BAD_BYTE_MARKER');
  const malformed = Buffer.from(original);
  malformed[offset] = 0xff;
  const silentlyChanged = JSON.parse(await new Blob([malformed]).text());
  assert.ok(silentlyChanged.title.includes('\ufffd'));
  assert.equal((await verifyReport(silentlyChanged)).valid, true, 'ordinary text decoding would admit altered metadata');
  assert.throws(() => parseReportBytes(malformed), /not valid UTF-8/);
  for (const suffix of [[0xc3], [0xe2, 0x82], [0xc0, 0xaf], [0xff, 0xfe]])
    assert.throws(() => parseReportBytes(Buffer.concat([original, Buffer.from(suffix)])), /not valid UTF-8/);
  assert.deepEqual(parseReportBytes(original), report);
});

test('report decoding accepts one UTF-8 BOM and real Unicode while preserving JSON error handling', () => {
  const data = { title: '日本語 · Türkçe · \ufffd', reports: [], version: 1 };
  const utf8 = Buffer.from(JSON.stringify(data), 'utf8');
  const bom = Buffer.from([0xef, 0xbb, 0xbf]);
  assert.deepEqual(parseReportBytes(Buffer.concat([bom, utf8])), data);
  assert.deepEqual(parseReportBytes(Uint8Array.from(utf8).buffer), data);
  assert.throws(() => parseReportBytes(Buffer.concat([bom, bom, utf8])), /not valid JSON/);
  assert.throws(() => parseReportBytes(Buffer.from('{bad json')), /not valid JSON/);
});

test('workspace restores the selected comparison and an older workspace without new preferences', async () => {
  const first = await runComparison({ fixtureId: 'safe-refactor' });
  const second = await runComparison({ fixtureId: 'checkout-redesign' });
  const storage = memoryStorage();
  assert.equal(saveWorkspace([second, first], DEFAULT_CONTRACT, { activeId: first.id, onboardingDismissed: true }, storage), true);
  const restored = await readWorkspace(storage);
  assert.equal(restored.activeId, first.id);
  assert.equal(restored.onboardingDismissed, true);
  assert.equal(restored.reports.length, 2);
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, reports: [first], contract: DEFAULT_CONTRACT }));
  assert.equal((await readWorkspace(storage)).activeId, first.id);
  assert.equal((await readWorkspace(storage)).onboardingDismissed, false);
});

test('malformed and future workspace formats retain the original bytes without writes', async () => {
  for (const original of ['{bad json', JSON.stringify({ version: 99, reports: [] })]) {
    const storage = memoryStorage({ [STORAGE_KEY]: original });
    const recovered = await readWorkspace(storage);
    assert.ok(recovered.error);
    assert.equal(recovered.raw, original);
    assert.equal(storage.getItem(STORAGE_KEY), original);
    assert.equal(storage.entries.size, 1);
  }
});

test('invalid contracts and duplicate or invalid records trigger recoverable state without erasing data', async () => {
  const report = await runComparison({ fixtureId: 'safe-refactor' });
  const original = JSON.stringify({ version: 1, reports: [report, report, { id: 'invalid' }], contract: { policy: {} } });
  const storage = memoryStorage({ [STORAGE_KEY]: original });
  const recovered = await readWorkspace(storage);
  assert.equal(recovered.reports.length, 1);
  assert.equal(recovered.contract, null);
  assert.ok(recovered.error);
  assert.equal(storage.getItem(STORAGE_KEY), original);
  assert.equal(preserveRecovery(original, storage), true);
  assert.equal(readRecovery(storage), original);
  assert.equal(storage.getItem(RECOVERY_KEY), original);
});

test('unavailable or full storage reports failure while preserving the prior payload', async () => {
  const unavailable = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal((await readWorkspace(unavailable)).unavailable, true);
  assert.equal(saveWorkspace([], DEFAULT_CONTRACT, {}, unavailable), false);
  const original = 'keep me';
  const full = { getItem: () => original, setItem() { throw new Error('quota'); } };
  assert.equal(preserveRecovery(original, full), false);
  assert.equal(saveWorkspace([], DEFAULT_CONTRACT, {}, full), false);
  assert.equal(full.getItem(STORAGE_KEY), original);
});

test('workspace recovery finds valid evidence after thirty damaged or duplicate entries', async () => {
  const first = await runComparison({ fixtureId: 'safe-refactor' });
  const second = await runComparison({ fixtureId: 'checkout-redesign' });
  for (const prefix of [Array(30).fill({ invalid: true }), Array(30).fill(first)]) {
    const original = JSON.stringify({ version: 1, reports: [...prefix, second], contract: DEFAULT_CONTRACT, activeId: second.id });
    const storage = memoryStorage({ [STORAGE_KEY]: original });
    const recovered = await readWorkspace(storage);
    assert.equal(recovered.activeId, second.id);
    assert.ok(recovered.reports.some(report => report.id === second.id));
    assert.ok(recovered.error);
    assert.equal(storage.getItem(STORAGE_KEY), original);
  }
});

test('invalid fingerprints cannot shadow a valid duplicate or consume the history limit', async () => {
  const report = await runComparison({ fixtureId: 'safe-refactor' });
  const corrupt = { ...structuredClone(report), contractHash: '0'.repeat(64) };
  assert.equal(validateReport(corrupt).valid, true, 'the structure alone cannot authenticate the contract hash');
  for (const prefix of [[corrupt], Array.from({ length: 30 }, (_, i) => ({ ...corrupt, id: `corrupt-${i}` }))]) {
    const original = JSON.stringify({ version: 1, reports: [...prefix, report], contract: DEFAULT_CONTRACT, activeId: report.id });
    const storage = memoryStorage({ [STORAGE_KEY]: original });
    const recovered = await readWorkspace(storage);
    assert.deepEqual(recovered.reports, [report]);
    assert.equal(recovered.activeId, report.id);
    assert.ok(recovered.error);
    assert.equal(storage.getItem(STORAGE_KEY), original);
  }
});

test('imported report IDs cannot silently replace different evidence, while exact reimports remain safe', async () => {
  const original = await runComparison({ fixtureId: 'safe-refactor' });
  const collision = { ...structuredClone(await runComparison({ fixtureId: 'checkout-redesign' })), id: original.id };
  const before = [original];
  const imported = await prepareImportedReport(collision);
  assert.equal((await verifyReport(imported)).valid, true);
  assert.throws(() => mergeWorkspaceReport(before, imported), /different comparison.*report ID/);
  assert.deepEqual(before, [original]);
  const again = await prepareImportedReport(original);
  const reordered = Object.fromEntries(Object.entries(again).reverse());
  const merged = mergeWorkspaceReport(before, reordered);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, original.id);
  assert.ok(merged[0].provenance.importedAt);
  assert.equal((await verifyReport(merged[0])).valid, true);
  assert.equal(Object.hasOwn(original.provenance, 'importedAt'), false);
});

test('import preparation snapshots evidence and rejects metadata that would invalidate a limit-sized report', async () => {
  const report = structuredClone(await runComparison({ fixtureId: 'safe-refactor' }));
  const preparing = prepareImportedReport(report);
  report.title = 'Changed during verification';
  const imported = await preparing;
  assert.notEqual(imported.title, report.title);
  assert.equal((await verifyReport(imported)).valid, true);

  const full = structuredClone(imported);
  delete full.provenance.importedAt;
  full.padding = '';
  full.padding = 'x'.repeat(MAX_REPORT_BYTES - jsonByteLength(full, { pretty: true }) - 1);
  assert.equal(jsonByteLength(full, { pretty: true }) + 1, MAX_REPORT_BYTES);
  assert.equal((await verifyReport(full)).valid, true);
  await assert.rejects(prepareImportedReport(full), /supported limits after adding import metadata/);
  assert.equal(Object.hasOwn(full.provenance, 'importedAt'), false);
});
