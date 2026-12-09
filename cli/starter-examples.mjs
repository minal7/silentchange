import { canonicalJson } from '../core/index.mjs';

// Deliberately self-contained so generated adapters have no runtime imports.
// Contract expectations live separately in core/store-presets.mjs.
function evaluateExample(input, setup, candidate) {
  if (setup.preset === 'subscription') {
    if (input.kind !== 'custom') throw new Error('This starter expects custom subscription inputs.');
    const active = input.data.subscriptionStatus === 'active' || (candidate && input.data.subscriptionStatus === 'cancelled');
    return { chargeMinorUnits: active ? input.data.planAmountMinorUnits : 0, renewalScheduled: active };
  }
  if (setup.preset === 'custom') {
    if (input.kind !== 'custom') throw new Error('This starter expects custom inventory inputs.');
    return { canFulfill: candidate ? input.data.availableQuantity > input.data.requestedQuantity : input.data.availableQuantity >= input.data.requestedQuantity };
  }
  const policy = setup.policy;
  if (input.kind === 'cart') {
    const count = input.couponCount ?? 0;
    const couponsApplied = policy.allowCouponStacking ? count : Math.min(count, 1);
    const discountCents = Math.min(input.subtotalCents, policy.maxCouponDiscountCents, Math.floor((input.subtotalCents * policy.couponDiscountBps * couponsApplied + 5000) / 10000));
    const basis = policy.freeShippingBasis === 'discounted' ? input.subtotalCents - discountCents : input.subtotalCents;
    const inclusive = candidate && setup.preset === 'retail' ? !policy.shippingThresholdInclusive : policy.shippingThresholdInclusive;
    const qualifies = inclusive ? basis >= policy.freeShippingThresholdCents : basis > policy.freeShippingThresholdCents;
    let shippingCents = input.subtotalCents === 0 || qualifies ? 0 : policy.shippingFeeCents;
    // Even an all-free-shipping policy gets an observable negative control.
    if (candidate && setup.preset === 'retail' && input.subtotalCents === policy.freeShippingThresholdCents) {
      const baselineQualifies = policy.shippingThresholdInclusive ? basis >= policy.freeShippingThresholdCents : basis > policy.freeShippingThresholdCents;
      const baselineShipping = input.subtotalCents === 0 || baselineQualifies ? 0 : policy.shippingFeeCents;
      if (shippingCents === baselineShipping) shippingCents += 1;
    }
    return { subtotalCents: input.subtotalCents, discountCents, shippingCents, totalCents: input.subtotalCents - discountCents + shippingCents, couponsApplied };
  }
  if (input.kind !== 'return') throw new Error('This starter expects cart or return inputs.');
  const inclusive = candidate && setup.preset === 'digital' ? !policy.returnWindowInclusive : policy.returnWindowInclusive;
  const eligible = inclusive ? input.daysSinceDelivery <= policy.returnWindowDays : input.daysSinceDelivery < policy.returnWindowDays;
  const restockingFeeCents = eligible ? Math.floor((input.orderTotalCents * policy.restockingFeeBps + 5000) / 10000) : 0;
  return { eligible, restockingFeeCents, refundCents: eligible ? input.orderTotalCents - restockingFeeCents : 0 };
}

export function starterAdapterSource(setup, candidate = false) {
  return `/** Controlled ${candidate ? 'negative' : 'passing'} example, not an integration with your store.\n * Replace this evaluate(input) function with your real ${candidate ? 'candidate' : 'baseline'} implementation.\n * Expected values must remain independently reviewed in contract.json.\n */\nconst setup = ${JSON.stringify(setup, null, 2)};\nconst evaluateExample = ${evaluateExample.toString()};\nexport function evaluate(input) { return evaluateExample(input, setup, ${candidate}); }\n`;
}

export function starterSnapshot(contract, setup, candidate = false) {
  const inputs = new Map(contract.scenarios.map(scenario => [canonicalJson(scenario.input), scenario.input]));
  return { schemaVersion: 1, observations: [...inputs.values()].map(input => ({ input: structuredClone(input), output: evaluateExample(input, setup, candidate) })) };
}
