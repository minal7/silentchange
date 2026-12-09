import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONTRACT, runComparison } from '../core/index.mjs';
import { STORAGE_KEY, RECOVERY_KEY, readWorkspace, saveWorkspace, preserveRecovery, readRecovery } from '../src/workspace.mjs';

function memoryStorage(initial = {}) {
  const entries = new Map(Object.entries(initial));
  return { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value), entries };
}

test('workspace restores the selected comparison and an older workspace without new preferences', async () => {
  const first = await runComparison({ fixtureId: 'safe-refactor' });
  const second = await runComparison({ fixtureId: 'checkout-redesign' });
  const storage = memoryStorage();
  assert.equal(saveWorkspace([second, first], DEFAULT_CONTRACT, { activeId: first.id, onboardingDismissed: true }, storage), true);
  const restored = readWorkspace(storage);
  assert.equal(restored.activeId, first.id);
  assert.equal(restored.onboardingDismissed, true);
  assert.equal(restored.reports.length, 2);
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, reports: [first], contract: DEFAULT_CONTRACT }));
  assert.equal(readWorkspace(storage).activeId, first.id);
  assert.equal(readWorkspace(storage).onboardingDismissed, false);
});

test('malformed and future workspace formats retain the original bytes without writes', () => {
  for (const original of ['{bad json', JSON.stringify({ version: 99, reports: [] })]) {
    const storage = memoryStorage({ [STORAGE_KEY]: original });
    const recovered = readWorkspace(storage);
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
  const recovered = readWorkspace(storage);
  assert.equal(recovered.reports.length, 1);
  assert.equal(recovered.contract, null);
  assert.ok(recovered.error);
  assert.equal(storage.getItem(STORAGE_KEY), original);
  assert.equal(preserveRecovery(original, storage), true);
  assert.equal(readRecovery(storage), original);
  assert.equal(storage.getItem(RECOVERY_KEY), original);
});

test('unavailable or full storage reports failure while preserving the prior payload', () => {
  const unavailable = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(readWorkspace(unavailable).unavailable, true);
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
    const recovered = readWorkspace(storage);
    assert.equal(recovered.activeId, second.id);
    assert.ok(recovered.reports.some(report => report.id === second.id));
    assert.ok(recovered.error);
    assert.equal(storage.getItem(STORAGE_KEY), original);
  }
});
