import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONTRACT, DEFAULT_POLICY, FIXTURES, evaluateStore, createContract, validateContract,
  validatePolicy, runComparison, runAdapterComparison, validateReport, verifyReport,
  contractDigest, canonicalJson,
  validateInput, validateCurrency, currencyMinorUnits, formatMoney,
  normalizeStoreSetup,
} from '../core/index.mjs';
import { reportToHtml, reportToMarkdown } from '../core/export.mjs';

const adapter = (policy = DEFAULT_POLICY, label = 'Adapter') => ({ label, policy, evaluate: input => evaluateStore(policy, input) });
const clone = value => structuredClone(value);

test('the frozen default contract has independent expectations and complete rule coverage', () => {
  assert.equal(validateContract(DEFAULT_CONTRACT).valid, true);
  assert.equal(DEFAULT_CONTRACT.rules.length, 8);
  assert.equal(DEFAULT_CONTRACT.scenarios.length, 16);
  assert.equal(DEFAULT_CONTRACT.scenarios.find(item => item.id === 'ship-exact').expected.shippingCents, 0);
  assert.throws(() => { DEFAULT_CONTRACT.scenarios[0].expected.shippingCents = 0; }, TypeError);
});

test('the redesign fixture catches three separate regressions with actual evidence', async () => {
  const report = await runComparison({ fixtureId: 'checkout-redesign', now: '2026-12-08T12:00:00Z' });
  assert.deepEqual(report.summary, { total: 16, passed: 13, regressions: 3, baselineDrift: 0, fixed: 0, errors: 0, changed: 3, rulesAffected: 3 });
  assert.deepEqual(report.results.filter(result => result.status === 'regression').map(result => result.id), ['ship-coupon', 'return-last', 'coupon-stack']);
  const shipping = report.results.find(result => result.id === 'ship-coupon');
  assert.equal(shipping.baseline.shippingCents, 0);
  assert.equal(shipping.candidate.shippingCents, 1500);
  assert.deepEqual(shipping.evidence.candidateMismatches, [{ field: 'shippingCents', expected: 0, actual: 1500 }]);
  assert.equal(shipping.evidence.policyChanges[0].field, 'freeShippingBasis');
  assert.equal(report.provenance.kind, 'controlled-fixture');
  assert.match(report.provenance.description, /not outcomes from a live AI/);
  assert.equal(report.createdAt, '2026-12-08T12:00:00.000Z');
  assert.equal((await verifyReport(report)).valid, true);
});

test('the safe presentation control passes all existing checks', async () => {
  const report = await runComparison({ fixtureId: 'safe-refactor' });
  assert.equal(report.summary.passed, 16);
  assert.equal(report.summary.changed, 0);
  assert.ok(report.results.every(result => result.status === 'pass'));
});

test('custom candidates carry truthful in-memory provenance rather than a seeded fixture identity', async () => {
  const policy = { ...DEFAULT_POLICY, shippingFeeCents: 2000 };
  const report = await runComparison({ fixtureId: 'safe-refactor', contract: DEFAULT_CONTRACT, candidatePolicy: policy });
  assert.equal(report.title, 'Custom policy comparison');
  assert.equal(report.fixtureId, null);
  assert.equal(report.candidate.label, 'Your candidate policy');
  assert.deepEqual(report.baseline.policy, DEFAULT_POLICY);
  assert.deepEqual(report.candidate.policy, policy);
  assert.equal(report.provenance.kind, 'controlled-fixture');
  assert.equal(report.provenance.baselineFixtureId, 'safe-refactor');
  assert.match(report.provenance.description, /user-configured policy experiment/);
  const changes = report.results.flatMap(result => result.evidence.policyChanges);
  assert.ok(changes.length > 0);
  assert.ok(changes.every(change => change.sourcePath === 'playground/policy.json (in-memory)'));
  assert.equal((await verifyReport(JSON.parse(JSON.stringify(report)))).valid, true);
  assert.ok(Object.isFrozen(report.contract));
  await assert.rejects(runComparison({ fixtureId: 'safe-refactor', candidatePolicy: null }), /Invalid candidate policy/);
});

test('the boundary control detects an inclusive-to-exclusive threshold mutation', async () => {
  const report = await runComparison({ fixtureId: 'boundary-bug' });
  assert.equal(report.summary.regressions, 1);
  const failure = report.results.find(result => result.status === 'regression');
  assert.equal(failure.id, 'ship-exact');
  assert.equal(failure.baseline.shippingCents, 0);
  assert.equal(failure.candidate.shippingCents, 1500);
});

test('returns fixture preserves evidence of multiple failed scenarios in the same rule', async () => {
  const report = await runComparison({ fixtureId: 'returns-update' });
  assert.equal(report.summary.regressions, 3);
  assert.equal(report.summary.rulesAffected, 2);
  assert.equal(report.summary.changed, 4, 'an unasserted output change is visible even in an otherwise passing scenario');
});

test('cent arithmetic handles boundaries, rounding, capping, and empty orders', () => {
  assert.equal(evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents: 24999 }).shippingCents, 1500);
  assert.equal(evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents: 25000 }).shippingCents, 0);
  assert.equal(evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents: 0, couponCount: 2 }).totalCents, 0);
  assert.equal(evaluateStore(DEFAULT_POLICY, { kind: 'return', orderTotalCents: 9999, daysSinceDelivery: 1 }).restockingFeeCents, 1000);
  assert.equal(evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents: 80000, couponCount: 1 }).discountCents, 5000);
  assert.equal(evaluateStore({ ...DEFAULT_POLICY, allowCouponStacking: true, maxCouponDiscountCents: 100000 }, { kind: 'cart', subtotalCents: 1000, couponCount: 20 }).discountCents, 1000);
  assert.equal(evaluateStore(DEFAULT_POLICY, { kind: 'return', orderTotalCents: 20000, daysSinceDelivery: 31 }).refundCents, 0);
});

test('money calculations agree with an exact-integer oracle at the supported bounds', () => {
  const roundRate = (amount, rate, count = 1) => Number((BigInt(amount) * BigInt(rate) * BigInt(count) + 5000n) / 10000n);
  for (const rate of [0, 1, 3333, 5000, 9999, 10000]) {
    const policy = { ...DEFAULT_POLICY, restockingFeeBps: rate, couponDiscountBps: rate, allowCouponStacking: true, maxCouponDiscountCents: 100000000, shippingFeeCents: 100000000, freeShippingThresholdCents: 100000000, freeShippingBasis: 'discounted' };
    for (const amount of [0, 1, 5, 9999, 99999999, 100000000]) {
      const returned = evaluateStore(policy, { kind: 'return', orderTotalCents: amount, daysSinceDelivery: 30 });
      assert.equal(returned.restockingFeeCents, roundRate(amount, rate));
      assert.equal(returned.refundCents + returned.restockingFeeCents, amount);
      for (const count of [0, 1, 2, 20]) {
        const cart = evaluateStore(policy, { kind: 'cart', subtotalCents: amount, couponCount: count });
        const discount = Math.min(amount, roundRate(amount, rate, count));
        const shipping = amount === 0 || amount - discount >= 100000000 ? 0 : 100000000;
        assert.equal(cart.discountCents, discount);
        assert.equal(cart.totalCents, Number(BigInt(amount) - BigInt(discount) + BigInt(shipping)));
        assert.ok(Number.isSafeInteger(cart.totalCents));
      }
    }
  }
});

test('invalid numeric inputs and unsupported policy fields fail explicitly', () => {
  for (const subtotalCents of [-1, 1.1, NaN, Infinity, '10000', 100000001]) {
    assert.throws(() => evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents }));
  }
  assert.throws(() => evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents: 100, couponCount: 0.5 }));
  assert.throws(() => evaluateStore(DEFAULT_POLICY, { kind: 'return', orderTotalCents: 100, daysSinceDelivery: -1 }));
  assert.equal(validatePolicy({ ...DEFAULT_POLICY, guessedFlag: true }).valid, false);
  assert.equal(validatePolicy({ ...DEFAULT_POLICY, couponDiscountBps: 10001 }).valid, false);
});

test('policy and store inputs reject non-JSON properties without reading accessors', async () => {
  let reads = 0;
  const policy = { ...DEFAULT_POLICY };
  Object.defineProperty(policy, 'shippingFeeCents', { enumerable: true, get() { reads += 1; return 1500; } });
  assert.equal(validatePolicy(policy).valid, false);
  await assert.rejects(runComparison({ candidatePolicy: policy }), /Invalid candidate policy/);
  const input = { kind: 'cart' };
  Object.defineProperty(input, 'subtotalCents', { enumerable: true, get() { reads += 1; return 10000; } });
  assert.throws(() => evaluateStore(DEFAULT_POLICY, input), /JSON data/);
  assert.equal(reads, 0);
  assert.throws(() => evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents: 10000, couponCount: null }), /couponCount/);
  assert.equal(evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents: 10000 }).discountCents, 0);
  assert.equal(validatePolicy({ ...DEFAULT_POLICY, [Symbol('hidden')]: 1 }).valid, false);
  const hidden = { ...DEFAULT_POLICY };
  Object.defineProperty(hidden, 'metadata', { value: 1 });
  assert.equal(validatePolicy(hidden).valid, false);
});

test('store inputs cannot gain required fields or coupons from the object prototype', () => {
  const fields = { kind: 'cart', subtotalCents: 10000, couponCount: 2 };
  const previous = Object.fromEntries(Object.keys(fields).map(key => [key, Object.getOwnPropertyDescriptor(Object.prototype, key)]));
  try {
    for (const [key, value] of Object.entries(fields)) Object.defineProperty(Object.prototype, key, { value, configurable: true });
    assert.throws(() => evaluateStore(DEFAULT_POLICY, {}), /kind is required/);
    assert.throws(() => evaluateStore(DEFAULT_POLICY, { kind: 'cart' }), /subtotalCents is required/);
    assert.equal(evaluateStore(DEFAULT_POLICY, { kind: 'cart', subtotalCents: 10000 }).discountCents, 0);
  } finally {
    for (const key of Object.keys(fields)) {
      if (previous[key]) Object.defineProperty(Object.prototype, key, previous[key]);
      else delete Object.prototype[key];
    }
  }
});

test('a changed contract exposes baseline drift instead of fabricating a regression', async () => {
  const contract = createContract({ ...DEFAULT_POLICY, shippingFeeCents: 2000 }, { version: 2 });
  const report = await runComparison({ fixtureId: 'safe-refactor', contract });
  assert.ok(report.summary.baselineDrift > 0);
  assert.equal(report.summary.regressions, 0);
  assert.ok(report.results.filter(result => result.status === 'baseline-drift').every(result => !result.baselinePassed && !result.candidatePassed));
});

test('a candidate that meets a new contract is classified as a fix', async () => {
  const policy = { ...DEFAULT_POLICY, shippingFeeCents: 2000 };
  const contract = createContract(policy);
  const report = await runComparison({ fixtureId: 'safe-refactor', contract, candidatePolicy: policy });
  assert.ok(report.summary.fixed > 0);
  assert.equal(report.summary.regressions, 0);
  assert.equal(report.summary.baselineDrift, 0);
});

test('human-edited policies regenerate consistent assertions at difficult boundaries', async () => {
  const policyCases = [
    { ...DEFAULT_POLICY, freeShippingThresholdCents: 0 },
    { ...DEFAULT_POLICY, freeShippingThresholdCents: 1, shippingThresholdInclusive: false },
    { ...DEFAULT_POLICY, couponDiscountBps: 10000, maxCouponDiscountCents: 100000, freeShippingBasis: 'discounted' },
    { ...DEFAULT_POLICY, returnWindowDays: 0, returnWindowInclusive: false },
    { ...DEFAULT_POLICY, returnWindowDays: 1, restockingFeeBps: 3333, allowCouponStacking: true },
    { ...DEFAULT_POLICY, freeShippingThresholdCents: 100000000, shippingFeeCents: 100000000, couponDiscountBps: 9999, maxCouponDiscountCents: 100000000, freeShippingBasis: 'discounted', returnWindowDays: 3650, restockingFeeBps: 9999 },
  ];
  for (const policy of policyCases) {
    const contract = createContract(policy);
    const report = await runAdapterComparison({ contract, baseline: adapter(policy), candidate: adapter(policy) });
    assert.equal(report.summary.passed, 16, JSON.stringify(policy));
  }
});

test('regenerating default terms preserves the independently written inputs and assertions', () => {
  const evidence = contract => contract.scenarios.map(({ id, input, expected, displayKey }) => ({ id, input, expected, displayKey }));
  assert.deepEqual(evidence(createContract(DEFAULT_POLICY)), evidence(DEFAULT_CONTRACT));
});

test('human-edited contract labels describe the actual examples after policy changes', () => {
  const contract = createContract({ ...DEFAULT_POLICY, freeShippingBasis: 'discounted', returnWindowInclusive: false, maxCouponDiscountCents: 10000 });
  const scenario = id => contract.scenarios.find(item => item.id === id);
  assert.equal(scenario('ship-coupon').name, 'Shipping eligibility with a coupon');
  assert.match(scenario('ship-coupon').description, /\$15\.00 shipping, evaluated after discounts/);
  assert.equal(scenario('return-last').name, 'Return at the window boundary');
  assert.match(scenario('return-last').description, /day 30 is ineligible/);
  assert.equal(scenario('coupon-at-cap').name, 'Coupon discount on a $1,000.00 order');
  assert.equal(scenario('coupon-at-cap').expected.discountCents, contract.policy.maxCouponDiscountCents);
  const zero = createContract({ ...DEFAULT_POLICY, freeShippingThresholdCents: 0, returnWindowDays: 0, returnWindowInclusive: false });
  assert.equal(zero.scenarios.find(item => item.id === 'ship-below').name, 'An empty cart at a zero threshold');
  assert.match(zero.scenarios.find(item => item.id === 'restock-standard').description, /is ineligible, with no restocking fee or refund/);
  const maximum = createContract({ ...DEFAULT_POLICY, freeShippingThresholdCents: 100000000 });
  assert.equal(maximum.scenarios.find(item => item.id === 'ship-above').name, 'At the maximum supported subtotal');
  assert.equal(DEFAULT_CONTRACT.scenarios.find(item => item.id === 'ship-coupon').name, 'A coupon keeps free shipping');
  assert.equal(DEFAULT_CONTRACT.scenarios.find(item => item.id === 'coupon-at-cap').name, 'A discount can equal its cap');
});

test('a report snapshots its contract and inputs before adapters can mutate them', async () => {
  const contract = clone(DEFAULT_CONTRACT);
  const report = await runAdapterComparison({ contract,
    baseline: adapter(),
    candidate: { label: 'Mutating adapter', evaluate: input => { const output = evaluateStore(DEFAULT_POLICY, input); input.subtotalCents = 999999; return output; } },
  });
  contract.name = 'Changed later';
  assert.equal(report.contract.name, DEFAULT_CONTRACT.name);
  assert.equal(report.results[0].input.subtotalCents, 24999);
  assert.equal(report.summary.passed, 16);
  assert.ok(Object.isFrozen(report));
  assert.ok(Object.isFrozen(report.results[0]));
});

test('adapter metadata and evaluate functions are snapshotted before execution', async () => {
  const provenance = { kind: 'local-adapter', description: 'Approved source description' };
  const candidate = { label: 'Approved candidate', evaluate: input => {
    provenance.description = 'Changed during execution';
    candidate.label = 'Changed during execution';
    candidate.evaluate = () => { throw new Error('Replaced callback'); };
    return evaluateStore(DEFAULT_POLICY, input);
  } };
  const report = await runAdapterComparison({ baseline: adapter(), candidate, provenance });
  assert.equal(report.summary.passed, 16);
  assert.equal(report.candidate.label, 'Approved candidate');
  assert.equal(report.provenance.description, 'Approved source description');
  await assert.rejects(runAdapterComparison({ baseline: adapter(), candidate: { ...adapter(), policy: null } }), /Invalid candidate policy/);
});

test('reused adapter output objects cannot rewrite captured baseline evidence', async () => {
  const contract = clone(DEFAULT_CONTRACT);
  contract.rules = [contract.rules[0]];
  contract.scenarios = [{ ...contract.scenarios[0], input: { kind: 'custom', data: {} }, expected: { value: 0 }, displayKey: 'value' }];
  for (const asynchronous of [false, true]) {
    const shared = { value: 0 };
    const evaluate = value => asynchronous
      ? async () => { await Promise.resolve(); shared.value = value; return shared; }
      : () => { shared.value = value; return shared; };
    const report = await runAdapterComparison({ contract,
      baseline: { label: 'Before', evaluate: evaluate(0) },
      candidate: { label: 'After', evaluate: evaluate(1) },
    });
    assert.deepEqual(report.results[0].baseline, { value: 0 });
    assert.deepEqual(report.results[0].candidate, { value: 1 });
    assert.equal(report.results[0].status, 'regression');
    assert.equal((await verifyReport(JSON.parse(JSON.stringify(report)))).valid, true);
  }
  const report = await runAdapterComparison({ contract,
    baseline: { label: 'Before', evaluate: () => {
      const output = { value: 0 };
      queueMicrotask(() => { output.value = 999; });
      return output;
    } },
    candidate: { label: 'After', evaluate: () => ({ value: 1 }) },
  });
  assert.deepEqual(report.results[0].baseline, { value: 0 }, 'synchronous outputs are copied before queued mutations');
  assert.equal(report.results[0].status, 'regression');
});

test('comparison timestamps reject malformed input before execution and snapshot mutable dates', async () => {
  let calls = 0;
  const counting = { label: 'Counting adapter', evaluate: input => { calls += 1; return evaluateStore(DEFAULT_POLICY, input); } };
  for (const now of ['', 'not a date', new Date(NaN), null, 0, {}]) {
    await assert.rejects(runAdapterComparison({ baseline: counting, candidate: counting, now }), /Comparison now must be a valid date/);
  }
  assert.equal(calls, 0, 'invalid run metadata must not execute application logic');
  const now = new Date('2026-12-08T12:00:00Z');
  const report = await runAdapterComparison({ now, baseline: adapter(), candidate: {
    label: 'Mutates caller date', evaluate: input => { now.setUTCFullYear(2040); return evaluateStore(DEFAULT_POLICY, input); },
  } });
  assert.equal(report.createdAt, '2026-12-08T12:00:00.000Z');
  assert.equal(report.summary.passed, 16);
});

test('explicit null setup fields cannot silently select a different store or currency', () => {
  for (const [field, message] of [['currency', /Currency/], ['mode', /Store mode/], ['preset', /Store preset/], ['storeName', /Store name/], ['policy', /Store policy/]]) {
    assert.throws(() => normalizeStoreSetup({ [field]: null }), message);
  }
  const defaults = normalizeStoreSetup();
  assert.equal(defaults.currency, 'USD');
  assert.equal(defaults.mode, 'adapter');
  assert.equal(defaults.preset, 'retail');
  assert.equal(defaults.storeName, 'My store');
  for (const field of ['id', 'name', 'version', 'currency']) assert.throws(() => createContract(DEFAULT_POLICY, { [field]: null }));
  assert.equal(createContract(DEFAULT_POLICY, { currency: undefined }).currency, undefined, 'optional undefined remains compatible with historical contracts');
});

test('store setup cannot inherit configuration from the object prototype', () => {
  const expected = normalizeStoreSetup();
  const inherited = { currency: 'KWD', mode: 'snapshot', preset: 'digital', storeName: 'Injected', policy: { shippingFeeCents: 1 } };
  const previous = Object.fromEntries(Object.keys(inherited).map(key => [key, Object.getOwnPropertyDescriptor(Object.prototype, key)]));
  try {
    for (const [key, value] of Object.entries(inherited)) Object.defineProperty(Object.prototype, key, { value, configurable: true });
    assert.deepEqual(normalizeStoreSetup({}), expected);
  } finally {
    for (const key of Object.keys(inherited)) {
      if (previous[key]) Object.defineProperty(Object.prototype, key, previous[key]);
      else delete Object.prototype[key];
    }
  }
});

test('Markdown metadata keeps carriage-return and newline input within its table cell', async () => {
  const report = clone(await runComparison({ fixtureId: 'safe-refactor' }));
  report.baseline.label = 'Before\r| forged |\nnext\r\nlast';
  const markdown = await reportToMarkdown(report);
  assert.equal(markdown.includes('\r'), false);
  assert.equal(markdown.split('\n').find(line => line.startsWith('| Baseline |')), '| Baseline | Before \\| forged \\| next last |');
});

test('adapter exceptions and malformed output are errors, never passes or policy regressions', async () => {
  const report = await runAdapterComparison({ baseline: adapter(), candidate: { label: 'Broken adapter', evaluate: () => { throw new Error('Timed out after 100 ms'); } } });
  assert.equal(report.summary.errors, 16);
  assert.equal(report.summary.regressions, 0);
  assert.ok(report.results.every(result => result.status === 'error' && result.candidate === null));
  assert.equal((await verifyReport(report)).valid, true);
  for (const invalid of [undefined, NaN, [], { total: Infinity }]) {
    const invalidReport = await runAdapterComparison({ baseline: adapter(), candidate: { label: 'Invalid adapter', evaluate: () => invalid } });
    assert.equal(invalidReport.summary.errors, 16);
  }
});

test('empty adapter error messages retain error classification and verify after export', async () => {
  for (const thrown of [new Error(''), '', new Error('   ')]) {
    const report = await runAdapterComparison({ baseline: adapter(), candidate: { label: 'Broken adapter', evaluate: () => { throw thrown; } } });
    assert.equal(report.summary.errors, 16);
    assert.equal(report.summary.regressions, 0);
    assert.ok(report.results.every(result => result.errors.candidate === 'Adapter failed.'));
    assert.equal((await verifyReport(JSON.parse(JSON.stringify(report)))).valid, true);
  }
});

test('capture rejects runtime objects that JSON would silently normalize', async () => {
  let reads = 0;
  const accessor = Object.defineProperty({}, 'shippingCents', { enumerable: true, get() { reads += 1; return 1500; } });
  const sparse = Array(1);
  const extended = Object.assign([1], { metadata: 2 });
  const hidden = Object.defineProperty({}, 'shippingCents', { value: 1500 });
  const invalid = [accessor, { values: sparse }, { values: extended }, hidden, { [Symbol('hidden')]: 1 }];
  for (const value of invalid) {
    const report = await runAdapterComparison({ baseline: adapter(), candidate: { label: 'Malformed output', evaluate: () => value } });
    assert.equal(report.summary.errors, 16);
    assert.equal((await verifyReport(JSON.parse(JSON.stringify(report)))).valid, true);
  }
  const failure = new Error('original');
  Object.defineProperty(failure, 'message', { get() { reads += 1; throw new Error('Getter executed'); } });
  const report = await runAdapterComparison({ baseline: adapter(), candidate: { label: 'Malformed error', evaluate: () => { throw failure; } } });
  assert.equal(report.summary.errors, 16);
  assert.equal(reads, 0);
});

test('missing asserted output fields cause a failure and survive JSON export/import', async () => {
  const report = await runAdapterComparison({ baseline: adapter(), candidate: { label: 'Empty adapter', evaluate: () => ({}) } });
  assert.equal(report.summary.regressions, 16);
  assert.equal((await verifyReport(JSON.parse(JSON.stringify(report)))).valid, true);
});

test('content hashes are stable under key reordering and identify contract changes', async () => {
  const reordered = Object.fromEntries(Object.entries(DEFAULT_CONTRACT).reverse());
  assert.equal(await contractDigest(reordered), await contractDigest(DEFAULT_CONTRACT));
  assert.notEqual(await contractDigest({ ...DEFAULT_CONTRACT, version: 2 }), await contractDigest(DEFAULT_CONTRACT));
  assert.equal(canonicalJson({ b: 1, a: [2, 3] }), '{"a":[2,3],"b":1}');
});

test('report import rejects invented pass flags, summaries, omitted cases, and altered expectations', async () => {
  const original = await runComparison({ fixtureId: 'checkout-redesign' });
  const mutations = [
    report => { report.summary.regressions = 0; },
    report => { report.results.find(result => result.status === 'regression').status = 'pass'; },
    report => { report.results[0].baselinePassed = false; },
    report => { report.results.pop(); },
    report => { report.results[0].expected.shippingCents = 0; },
    report => { report.results[0].changed = true; },
    report => { report.results[0].evidence.baselineMismatches = [{ field: 'x', expected: 1 }]; },
    report => { report.results[0].candidate = null; },
    report => { report.schemaVersion = 2; },
    report => { report.contract.scenarios[0].ruleId = 'unknown'; },
  ];
  for (const mutate of mutations) {
    const report = clone(original); mutate(report);
    assert.equal(validateReport(report).valid, false, mutate.toString());
  }
  const changedHash = clone(original);
  changedHash.contract.name = 'Tampered contract';
  assert.equal(validateReport(changedHash).valid, true, 'structural validation alone is not a hash check');
  assert.equal((await verifyReport(changedHash)).valid, false);
});

test('report import bounds untrusted JSON and rejects malformed values without throwing', async () => {
  const original = await runComparison({ fixtureId: 'safe-refactor' });
  const mutations = [
    report => { report.results[0].input = JSON.parse('{"value":'.repeat(10000) + '0' + '}'.repeat(10000)); },
    report => { report.extra = { text: 'x'.repeat(5 * 1024 * 1024) }; },
    report => { report.results = Array(1001).fill(report.results[0]); },
    report => { report.extra = Object.fromEntries(Array.from({ length: 101 }, (_, index) => [`key${index}`, index])); },
    report => { report.contract.scenarios[0].id = { toString: null }; },
    report => { report.results[0].id = { toString: null }; },
    report => { report.results[0].status = { toString: null }; },
    report => { report.results[0].errors = { candidate: 42 }; },
    report => { report.results[0].baseline.padding = report.results[0].candidate.padding = 'x'.repeat(100001); },
    report => { report.extra = report; },
  ];
  for (const mutate of mutations) {
    const report = clone(original); mutate(report);
    assert.equal(validateReport(report).valid, false, mutate.toString());
    assert.equal((await verifyReport(report)).valid, false, mutate.toString());
  }
  const imported = clone(original);
  imported.provenance.importedAt = '2026-12-08T13:15:00.000Z';
  assert.equal((await verifyReport(JSON.parse(JSON.stringify(imported)))).valid, true, 'import markers do not alter the contract hash');
});

test('policy-change evidence must include each changed field exactly once', async () => {
  const report = clone(await runComparison({ fixtureId: 'safe-refactor', candidatePolicy: { ...DEFAULT_POLICY, shippingFeeCents: 2000, freeShippingThresholdCents: 30000 } }));
  const result = report.results.find(item => item.evidence.policyChanges.length > 1);
  assert.ok(result);
  result.evidence.policyChanges[1] = clone(result.evidence.policyChanges[0]);
  assert.equal((await verifyReport(report)).valid, false);
});

test('valid rule ids cannot accidentally resolve inherited policy-field mappings', async () => {
  const contract = clone(DEFAULT_CONTRACT);
  contract.rules.find(rule => rule.id === 'shipping-threshold').id = 'toString';
  for (const scenario of contract.scenarios) if (scenario.ruleId === 'shipping-threshold') scenario.ruleId = 'toString';
  const report = await runAdapterComparison({ contract, baseline: adapter(), candidate: adapter({ ...DEFAULT_POLICY, shippingThresholdInclusive: false }) });
  assert.equal(report.summary.regressions, 1);
  assert.equal((await verifyReport(JSON.parse(JSON.stringify(report)))).valid, true);
});

test('contract validation rejects duplicates, uncovered rules, and malformed assertions', () => {
  const mutations = [
    contract => { contract.scenarios[1].id = contract.scenarios[0].id; },
    contract => { contract.rules[1].id = contract.rules[0].id; },
    contract => { contract.rules.push({ id: 'unused', title: 'Unused', description: 'Not checked', category: 'shipping', severity: 'high' }); },
    contract => { contract.scenarios[0].expected = {}; },
    contract => { contract.scenarios[0].displayKey = 'absent'; },
    contract => { contract.scenarios[0].displayKey = 'toString'; },
    contract => { contract.scenarios[0].displayKey = { toString: null }; },
    contract => { contract.scenarios[0].id = { toString: null }; },
    contract => { contract.rules[0].id = { toString: null }; },
    contract => { contract.scenarios[0].input.subtotalCents = -100; },
  ];
  for (const mutate of mutations) {
    const contract = clone(DEFAULT_CONTRACT); mutate(contract);
    assert.equal(validateContract(contract).valid, false);
  }
});

test('exports verify hashes, preserve snapshots, and clearly label supplied evidence', async () => {
  const report = clone(await runComparison({ fixtureId: 'safe-refactor', candidatePolicy: DEFAULT_POLICY }));
  const html = await reportToHtml(report);
  assert.match(html, /Controlled policy experiment/);
  assert.doesNotMatch(html, /Controlled fixture · seeded example/);
  report.provenance.importedAt = '2026-12-08T13:15:00.000Z';
  assert.match(await reportToHtml(report), /Imported report · user-supplied evidence/);
  const pending = reportToMarkdown(report);
  report.title = 'Changed after export started';
  const markdown = await pending;
  assert.match(markdown, /Custom policy comparison/);
  assert.doesNotMatch(markdown, /Changed after export started/);
  report.contract.name = 'Changed contract without a new digest';
  await assert.rejects(reportToHtml(report), /contractHash/);
  await assert.rejects(reportToMarkdown(report), /contractHash/);
});

test('Markdown fencing handles many backtick runs without exceeding argument limits', async () => {
  const report = clone(await runComparison({ fixtureId: 'safe-refactor' }));
  report.provenance.description = '`x'.repeat(150000);
  const markdown = await reportToMarkdown(report);
  assert.match(markdown, /## Provenance/);
  assert.ok(markdown.includes('```json\n'));
  assert.ok(markdown.endsWith('machine-readable evidence.\n'));
});

test('every included fixture produces a verifiable, serializable report', async () => {
  for (const fixture of FIXTURES) {
    const report = await runComparison({ fixtureId: fixture.id });
    assert.equal((await verifyReport(JSON.parse(JSON.stringify(report)))).valid, true);
  }
  await assert.rejects(runComparison({ fixtureId: 'not-real' }), /Unknown fixture/);
});

test('custom store scenarios and cart context preserve nested inputs and independent assertions', async () => {
  const contract = {
    id: 'inventory-contract', name: 'Inventory checks', version: 1,
    description: 'Independent inventory expectations for a synthetic store.', currency: 'JPY',
    policy: { ...DEFAULT_POLICY },
    rules: [{ id: 'available-stock', title: 'Do not oversell', description: 'The last available item may be reserved.', category: 'custom', severity: 'high' }],
    scenarios: [{ id: 'last-unit', ruleId: 'available-stock', name: 'Reserve the last unit', description: 'One unit is available and one is requested.',
      input: { kind: 'custom', data: { sku: 'DEMO-1', inventory: { available: 1 }, requested: 1 } },
      expected: { accepted: true, remaining: 0 }, displayKey: 'accepted' }],
  };
  assert.equal(validateContract(contract).valid, true);
  const report = await runAdapterComparison({ contract,
    baseline: { label: 'Before', evaluate(input) { input.data.inventory.available = 99; return { accepted: true, remaining: 0 }; } },
    candidate: { label: 'After', evaluate: input => ({ accepted: input.data.inventory.available > input.data.requested, remaining: 1 }) },
    provenance: { kind: 'json-snapshot', description: 'Synthetic saved observations for validation.' },
  });
  assert.equal(report.summary.regressions, 1);
  assert.equal(report.results[0].input.data.inventory.available, 1);
  assert.equal(report.results[0].candidate.accepted, false, 'baseline cannot mutate candidate input');
  assert.equal((await verifyReport(JSON.parse(JSON.stringify(report)))).valid, true);
  assert.match(await reportToMarkdown(report), /Recorded JSON comparison/);
  assert.match(await reportToMarkdown(report), /JPY · integer minor units/);
  assert.match(await reportToHtml(report), /JPY · integer minor units/);

  const cart = { kind: 'cart', subtotalCents: 10000, context: { country: 'GB', customer: { tier: 'trade' }, lines: [{ sku: 'SYNTHETIC', quantity: 1 }] } };
  assert.doesNotThrow(() => validateInput(cart));
  assert.throws(() => evaluateStore(DEFAULT_POLICY, cart), /does not implement custom inputs or context/);
  assert.throws(() => evaluateStore(DEFAULT_POLICY, contract.scenarios[0].input), /does not implement custom inputs or context/);
});

test('custom input and context validation reject malformed, oversized, and executable data', () => {
  for (const input of [
    { kind: 'custom' }, { kind: 'custom', data: [] }, { kind: 'custom', data: null },
    { kind: 'custom', data: {}, ignored: true },
    { kind: 'cart', subtotalCents: 100, context: [] },
    { kind: 'return', orderTotalCents: 100, daysSinceDelivery: 1, context: null },
    { kind: 'custom', data: { text: 'é'.repeat(60000) } },
  ]) assert.throws(() => validateInput(input));
  let reads = 0;
  const data = Object.defineProperty({}, 'sku', { enumerable: true, get() { reads += 1; return 'DEMO'; } });
  assert.throws(() => validateInput({ kind: 'custom', data }));
  assert.equal(reads, 0);
});

test('currency metadata preserves integer precision for two-, zero-, and three-decimal stores', async () => {
  assert.equal(currencyMinorUnits(), 2);
  assert.equal(currencyMinorUnits('EUR'), 2);
  assert.equal(currencyMinorUnits('JPY'), 0);
  assert.equal(currencyMinorUnits('KWD'), 3);
  assert.equal(formatMoney(25000), '$250.00');
  assert.equal(formatMoney(25000, 'EUR'), '€250.00');
  assert.equal(formatMoney(25000, 'JPY'), '¥25,000');
  assert.match(formatMoney(25000, 'KWD'), /25\.000/);
  assert.equal(formatMoney(-1), '-$0.01');
  assert.equal(formatMoney(Number.MAX_SAFE_INTEGER), '$90,071,992,547,409.91');
  assert.throws(() => formatMoney(0.5), /safe integer/);
  assert.throws(() => formatMoney(Number.MAX_SAFE_INTEGER + 1), /safe integer/);
  for (const code of ['usd', 'ZZZ', '', null, 123, 'USD<script>']) assert.equal(validateCurrency(code).valid, false);
  for (const currency of ['USD', 'EUR', 'JPY', 'KWD']) {
    const contract = createContract(DEFAULT_POLICY, { currency });
    assert.equal(contract.currency, currency);
    assert.equal(validateContract(contract).valid, true);
    const report = await runAdapterComparison({ contract, baseline: adapter(), candidate: adapter() });
    assert.equal(report.summary.passed, 16);
    assert.equal((await verifyReport(report)).valid, true);
    if (currency !== 'USD') assert.ok(contract.rules.every(rule => !rule.description.includes('$')));
  }
  assert.equal(createContract(DEFAULT_POLICY).currency, undefined, 'historical USD contracts remain compatible');
  assert.throws(() => createContract(DEFAULT_POLICY, { currency: 'ZZZ' }), /Currency/);
});

test('assertion and adapter output limits count UTF-8 bytes consistently', async () => {
  const contract = clone(DEFAULT_CONTRACT);
  contract.scenarios[0].expected = { text: 'é'.repeat(60000) };
  contract.scenarios[0].displayKey = 'text';
  assert.equal(validateContract(contract).valid, false);
  assert.match(validateContract(contract).errors.join(' '), /100 KB adapter-output limit/);
  const report = await runAdapterComparison({ baseline: adapter(), candidate: { label: 'Too large', evaluate: () => ({ text: 'é'.repeat(60000) }) } });
  assert.equal(report.summary.errors, 16);
  assert.match(report.results[0].errors.candidate, /UTF-8 JSON/);
  assert.equal((await verifyReport(report)).valid, true);
});

test('the engine does not return reports that cannot fit the supported JSON import size', async () => {
  await assert.rejects(runAdapterComparison({ baseline: adapter(), candidate: adapter(),
    provenance: { kind: 'local-adapter', description: 'é'.repeat(2700000) },
  }), /could not produce a portable report/);
  const report = clone(await runComparison({ fixtureId: 'safe-refactor' }));
  report.provenance.description = 'é'.repeat(2700000);
  assert.equal(validateReport(report).valid, false);
});

test('regenerated store contracts exercise the approved coupon cap instead of fixed sample amounts', async () => {
  for (const [currency, unit] of [['USD', 100], ['JPY', 1], ['KWD', 1000]]) {
    const policy = { ...DEFAULT_POLICY, maxCouponDiscountCents: 100 * unit };
    const contract = createContract(policy, { currency });
    const atCap = contract.scenarios.find(scenario => scenario.id === 'coupon-at-cap');
    const aboveCap = contract.scenarios.find(scenario => scenario.id === 'coupon-above-cap');
    assert.equal(atCap.input.subtotalCents, 1000 * unit);
    assert.equal(atCap.expected.discountCents, 100 * unit);
    assert.ok(aboveCap.input.subtotalCents > atCap.input.subtotalCents);
    const control = await runAdapterComparison({ contract, baseline: adapter(policy), candidate: adapter(policy) });
    assert.equal(control.summary.passed, 16);
    const mutation = await runAdapterComparison({ contract, baseline: adapter(policy), candidate: adapter({ ...policy, maxCouponDiscountCents: 200 * unit }) });
    assert.ok(mutation.summary.regressions >= 1, `${currency}: a relaxed cap must be caught`);
    assert.equal(mutation.results.find(result => result.id === 'coupon-above-cap').status, 'regression');
  }
});

test('shipping interaction examples cross the threshold even for small or capped coupons', async () => {
  for (const shippingThresholdInclusive of [true, false]) {
    for (const maxCouponDiscountCents of [1, 5000]) {
      const policy = { ...DEFAULT_POLICY, couponDiscountBps: 1, maxCouponDiscountCents, shippingThresholdInclusive };
      const contract = createContract(policy);
      const control = await runAdapterComparison({ contract, baseline: adapter(policy), candidate: adapter(policy) });
      assert.equal(control.summary.passed, 16);
      const mutation = await runAdapterComparison({ contract, baseline: adapter(policy), candidate: adapter({ ...policy, freeShippingBasis: 'discounted' }) });
      const finding = mutation.results.find(result => result.id === 'ship-coupon');
      assert.equal(finding.status, 'regression');
      assert.equal(finding.baseline.shippingCents, 0);
      assert.equal(finding.candidate.shippingCents, 1500);
    }
  }
});
