import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalJson, createStoreContract, normalizeStoreSetup, runAdapterComparison, verifyReport } from '../core/index.mjs';
import { starterSnapshot } from '../cli/starter-examples.mjs';

test('store presets retain real passing and failing controls at policy and currency boundaries', async () => {
  const policies = [
    {},
    { freeShippingThresholdCents: 0, shippingFeeCents: 0, couponDiscountBps: 0, maxCouponDiscountCents: 0, returnWindowDays: 0, restockingFeeBps: 0 },
    { freeShippingThresholdCents: 1, shippingFeeCents: 1, couponDiscountBps: 1, maxCouponDiscountCents: 1, returnWindowDays: 0, returnWindowInclusive: false, shippingThresholdInclusive: false },
    { freeShippingThresholdCents: 100000000, shippingFeeCents: 100000000, maxCouponDiscountCents: 100000000, couponDiscountBps: 10000, returnWindowDays: 3650, restockingFeeBps: 10000, allowCouponStacking: true },
    { freeShippingBasis: 'discounted', shippingThresholdInclusive: false, couponDiscountBps: 1, maxCouponDiscountCents: 1 },
    { couponDiscountBps: 9999, maxCouponDiscountCents: 1, returnWindowInclusive: false, allowCouponStacking: true },
  ];
  for (const preset of ['retail', 'digital', 'subscription', 'custom']) {
    for (const currency of ['USD', 'JPY', 'KWD']) {
      for (const policy of policies) {
        const setup = normalizeStoreSetup({ preset, currency, mode: 'snapshot', policy });
        const contract = createStoreContract(setup);
        const label = `${preset}/${currency}/${JSON.stringify(policy)}`;
        const evaluator = negative => {
          const outputs = new Map(starterSnapshot(contract, setup, negative).observations.map(observation => [canonicalJson(observation.input), observation.output]));
          return input => outputs.get(canonicalJson(input));
        };
        const baseline = { label: 'Baseline', evaluate: evaluator(false) };
        const candidate = { label: 'Candidate', evaluate: evaluator(true) };
        const passing = await runAdapterComparison({ contract, baseline, candidate: baseline });
        const negative = await runAdapterComparison({ contract, baseline, candidate });
        assert.equal(passing.summary.passed, contract.scenarios.length, label);
        assert.ok(negative.summary.regressions >= 1, label);
        assert.equal(negative.summary.baselineDrift, 0, label);
        assert.equal(negative.summary.errors, 0, label);
        assert.equal((await verifyReport(passing)).valid, true, label);
        assert.equal((await verifyReport(negative)).valid, true, label);
      }
    }
  }
});
