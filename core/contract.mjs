import { DEFAULT_POLICY, assertPolicy, deepFreeze, isRecord, validateInput, validatePolicy } from './policy.mjs';
import { isJsonValue, jsonByteLength, MAX_OUTPUT_BYTES } from './json.mjs';
import { currencyMinorUnits, formatMoney, validateCurrency } from './money.mjs';
export { isJsonValue } from './json.mjs';

const percent = bps => `${bps / 100}%`;

function rulesFor(policy, currency = 'USD') {
  const money = amount => formatMoney(amount, currency);
  return [
    { id: 'shipping-threshold', title: 'Free-shipping threshold', category: 'shipping', severity: 'high',
      description: `Shipping is free ${policy.shippingThresholdInclusive ? 'at or above' : 'above'} ${money(policy.freeShippingThresholdCents)}.` },
    { id: 'shipping-fee', title: 'Standard shipping fee', category: 'shipping', severity: 'medium',
      description: `Orders that do not qualify for free shipping pay ${money(policy.shippingFeeCents)}. Empty carts have no shipping charge.` },
    { id: 'shipping-basis', title: policy.freeShippingBasis === 'subtotal' ? 'Discounts preserve shipping eligibility' : 'Shipping after discounts', category: 'shipping', severity: 'high',
      description: `Free shipping is evaluated against the ${policy.freeShippingBasis === 'subtotal' ? 'original subtotal, before discounts' : 'subtotal after discounts'}.` },
    { id: 'returns-window', title: 'Return eligibility window', category: 'returns', severity: 'high',
      description: `Returns are eligible ${policy.returnWindowInclusive ? 'through' : 'before'} day ${policy.returnWindowDays} after delivery.` },
    { id: 'restocking-fee', title: 'Restocking fee and refund', category: 'returns', severity: 'high',
      description: `Eligible returns deduct ${percent(policy.restockingFeeBps)} of the order total, rounded to the nearest ${currency === 'USD' ? 'cent' : 'currency minor unit'}.` },
    { id: 'coupon-rate', title: 'Coupon discount', category: 'discounts', severity: 'medium',
      description: `A valid coupon uses a ${percent(policy.couponDiscountBps)} discount rate, subject to the discount cap. No coupon means no discount.` },
    { id: 'coupon-cap', title: 'Maximum coupon discount', category: 'discounts', severity: 'medium',
      description: `The combined coupon discount cannot exceed ${money(policy.maxCouponDiscountCents)} or the subtotal.` },
    { id: 'coupon-stacking', title: 'Coupon stacking', category: 'discounts', severity: 'high',
      description: policy.allowCouponStacking ? 'Multiple coupons may be combined, subject to the discount cap.' : 'Only one coupon can apply to a single order.' },
  ];
}

// Independent expected values, written as examples of the approved contract.
// No evaluated application code is used to produce these assertions.
const DEFAULT_SCENARIOS = [
  { id: 'ship-below', ruleId: 'shipping-threshold', name: 'One cent below the threshold', description: 'A $249.99 order still pays standard shipping.', input: { kind: 'cart', subtotalCents: 24999, couponCount: 0 }, expected: { shippingCents: 1500 }, displayKey: 'shippingCents' },
  { id: 'ship-exact', ruleId: 'shipping-threshold', name: 'Exactly at the threshold', description: 'A $250.00 order qualifies for free shipping.', input: { kind: 'cart', subtotalCents: 25000, couponCount: 0 }, expected: { shippingCents: 0 }, displayKey: 'shippingCents' },
  { id: 'ship-above', ruleId: 'shipping-threshold', name: 'Above the threshold', description: 'A $350.00 order qualifies for free shipping.', input: { kind: 'cart', subtotalCents: 35000, couponCount: 0 }, expected: { shippingCents: 0 }, displayKey: 'shippingCents' },
  { id: 'ship-flat', ruleId: 'shipping-fee', name: 'Standard shipping stays fixed', description: 'A $100.00 order pays a $15.00 shipping fee.', input: { kind: 'cart', subtotalCents: 10000, couponCount: 0 }, expected: { shippingCents: 1500, totalCents: 11500 }, displayKey: 'shippingCents' },
  { id: 'ship-empty', ruleId: 'shipping-fee', name: 'An empty cart has no charges', description: 'A zero-value cart cannot accrue a shipping fee.', input: { kind: 'cart', subtotalCents: 0, couponCount: 0 }, expected: { shippingCents: 0, totalCents: 0 }, displayKey: 'totalCents' },
  { id: 'ship-coupon', ruleId: 'shipping-basis', name: 'A coupon keeps free shipping', description: 'A $270.00 order remains eligible after a 10% coupon reduces it to $243.00.', input: { kind: 'cart', subtotalCents: 27000, couponCount: 1 }, expected: { shippingCents: 0 }, displayKey: 'shippingCents' },
  { id: 'return-last', ruleId: 'returns-window', name: 'Return on the final allowed day', description: 'Day 30 is included in the return window.', input: { kind: 'return', orderTotalCents: 20000, daysSinceDelivery: 30 }, expected: { eligible: true }, displayKey: 'eligible' },
  { id: 'return-after', ruleId: 'returns-window', name: 'Return after the window', description: 'A day-31 return is ineligible and has no refund.', input: { kind: 'return', orderTotalCents: 20000, daysSinceDelivery: 31 }, expected: { eligible: false, refundCents: 0 }, displayKey: 'eligible' },
  { id: 'return-first', ruleId: 'returns-window', name: 'Return on delivery day', description: 'An eligible order can be returned on day zero.', input: { kind: 'return', orderTotalCents: 20000, daysSinceDelivery: 0 }, expected: { eligible: true }, displayKey: 'eligible' },
  { id: 'restock-standard', ruleId: 'restocking-fee', name: 'Restocking fee is 10%', description: 'A $200.00 eligible return incurs a $20.00 fee and a $180.00 refund.', input: { kind: 'return', orderTotalCents: 20000, daysSinceDelivery: 10 }, expected: { restockingFeeCents: 2000, refundCents: 18000 }, displayKey: 'restockingFeeCents' },
  { id: 'restock-round', ruleId: 'restocking-fee', name: 'Fees round to a whole cent', description: 'A $99.99 eligible return rounds the 10% fee to $10.00.', input: { kind: 'return', orderTotalCents: 9999, daysSinceDelivery: 10 }, expected: { restockingFeeCents: 1000, refundCents: 8999 }, displayKey: 'restockingFeeCents' },
  { id: 'coupon-one', ruleId: 'coupon-rate', name: 'A single coupon takes 10% off', description: 'One valid coupon discounts a $100.00 order by $10.00.', input: { kind: 'cart', subtotalCents: 10000, couponCount: 1 }, expected: { discountCents: 1000 }, displayKey: 'discountCents' },
  { id: 'coupon-none', ruleId: 'coupon-rate', name: 'No coupon means no discount', description: 'The full subtotal is retained when no coupon is supplied.', input: { kind: 'cart', subtotalCents: 10000, couponCount: 0 }, expected: { discountCents: 0 }, displayKey: 'discountCents' },
  { id: 'coupon-above-cap', ruleId: 'coupon-cap', name: 'A large order respects the cap', description: 'The 10% discount on $800.00 is capped at $50.00.', input: { kind: 'cart', subtotalCents: 80000, couponCount: 1 }, expected: { discountCents: 5000 }, displayKey: 'discountCents' },
  { id: 'coupon-at-cap', ruleId: 'coupon-cap', name: 'A discount can equal its cap', description: 'A $500.00 order receives a $50.00 discount.', input: { kind: 'cart', subtotalCents: 50000, couponCount: 1 }, expected: { discountCents: 5000 }, displayKey: 'discountCents' },
  { id: 'coupon-stack', ruleId: 'coupon-stacking', name: 'Two coupons do not stack', description: 'A second coupon cannot increase the $10.00 discount on a $100.00 order.', input: { kind: 'cart', subtotalCents: 10000, couponCount: 2 }, expected: { discountCents: 1000, couponsApplied: 1 }, displayKey: 'discountCents' },
];

export const DEFAULT_CONTRACT = deepFreeze({
  id: 'storefront-policy', name: 'Storefront business rules', version: 1,
  description: 'An explicit, reviewable policy contract for the sample storefront. All monetary values use integer cents. Fixtures are controlled examples, not observed AI runs.',
  policy: { ...DEFAULT_POLICY }, rules: rulesFor(DEFAULT_POLICY), scenarios: DEFAULT_SCENARIOS,
});

/** Rebuild example assertions after a human deliberately approves policy changes.
 * This function never reads candidate behavior. Its output is a NEW contract version.
 * Boundary arithmetic here is only a convenience for constructing an editable spec.
 */
export function createContract(policy, options = {}) {
  assertPolicy(policy);
  const currency = options.currency === undefined ? 'USD' : options.currency;
  const currencyValidation = validateCurrency(currency);
  if (!currencyValidation.valid) throw new Error(currencyValidation.errors.join(' '));
  const money = amount => formatMoney(amount, currency);
  const approved = { ...policy };
  const unit = 10 ** currencyMinorUnits(currency);
  const bounded = amount => Math.min(100000000, amount);
  const standardSubtotal = 100 * unit;
  const threshold = approved.freeShippingThresholdCents;
  const thresholdRule = (amount, originalSubtotal = amount) => originalSubtotal === 0 ? 0 : (approved.shippingThresholdInclusive ? amount >= threshold : amount > threshold) ? 0 : approved.shippingFeeCents;
  const discountFor = (subtotal, count) => Math.min(subtotal, approved.maxCouponDiscountCents,
    Math.round(subtotal * approved.couponDiscountBps * (approved.allowCouponStacking ? count : Math.min(count, 1)) / 10000));
  const eligibleAt = day => approved.returnWindowInclusive ? day <= approved.returnWindowDays : day < approved.returnWindowDays;
  const withinDay = Math.max(0, Math.min(10, approved.returnWindowDays - 1));
  const preferredCouponSubtotal = bounded(threshold + 20 * unit);
  const crossesShippingBoundary = subtotal => thresholdRule(subtotal, subtotal)
    !== thresholdRule(subtotal - discountFor(subtotal, 1), subtotal);
  // A fixed amount above the threshold can remain eligible after a small coupon,
  // leaving a before/after-discount shipping change completely untested.
  const couponSubtotal = crossesShippingBoundary(preferredCouponSubtotal) ? preferredCouponSubtotal
    : bounded(Math.max(1, threshold + (approved.shippingThresholdInclusive ? 0 : 1)));
  const scenarios = structuredClone(DEFAULT_SCENARIOS);
  const byId = id => scenarios.find(scenario => scenario.id === id);
  for (const scenario of scenarios) {
    if (scenario.input.kind === 'return') scenario.input.orderTotalCents = scenario.id === 'restock-round' ? 100 * unit - 1 : 200 * unit;
    if (scenario.id.startsWith('coupon-') || scenario.id === 'ship-flat') scenario.input.subtotalCents = standardSubtotal;
  }
  // Keep the cap checks at the approved store's actual boundary. Fixed sample
  // subtotals can sit below a larger cap and silently miss a cap regression.
  const capSubtotal = approved.couponDiscountBps === 0 ? 500 * unit
    : Number((BigInt(approved.maxCouponDiscountCents) * 10000n + BigInt(approved.couponDiscountBps) - 1n) / BigInt(approved.couponDiscountBps));
  byId('coupon-at-cap').input.subtotalCents = bounded(capSubtotal);
  byId('coupon-above-cap').input.subtotalCents = bounded(capSubtotal + 300 * unit);
  for (const [id, subtotal] of [['ship-below', Math.max(0, threshold - 1)], ['ship-exact', threshold], ['ship-above', bounded(threshold + 100 * unit)]]) {
    const scenario = byId(id);
    scenario.input.subtotalCents = subtotal;
    scenario.expected = { shippingCents: thresholdRule(subtotal) };
    if (id === 'ship-below' && currency !== 'USD') scenario.name = 'One minor unit below the threshold';
    if (id === 'ship-below' && subtotal === threshold) scenario.name = 'An empty cart at a zero threshold';
    if (id === 'ship-above' && subtotal === threshold) scenario.name = 'At the maximum supported subtotal';
    scenario.description = `An order of ${money(subtotal)} has ${money(scenario.expected.shippingCents)} shipping under the approved threshold.`;
  }
  byId('ship-flat').expected = { shippingCents: thresholdRule(standardSubtotal), totalCents: standardSubtotal + thresholdRule(standardSubtotal) };
  byId('ship-flat').name = `Shipping for a ${money(standardSubtotal)} order`;
  byId('ship-flat').description = `A ${money(standardSubtotal)} order has ${money(thresholdRule(standardSubtotal))} shipping and a ${money(standardSubtotal + thresholdRule(standardSubtotal))} total.`;
  byId('ship-coupon').input.subtotalCents = couponSubtotal;
  const shippingBasis = approved.freeShippingBasis === 'subtotal' ? couponSubtotal : couponSubtotal - discountFor(couponSubtotal, 1);
  byId('ship-coupon').expected = { shippingCents: thresholdRule(shippingBasis, couponSubtotal) };
  byId('ship-coupon').name = 'Shipping eligibility with a coupon';
  byId('ship-coupon').description = `A ${money(couponSubtotal)} order with a ${money(discountFor(couponSubtotal, 1))} coupon discount has ${money(byId('ship-coupon').expected.shippingCents)} shipping, evaluated ${approved.freeShippingBasis === 'subtotal' ? 'before' : 'after'} discounts.`;
  for (const [id, day] of [['return-last', approved.returnWindowDays], ['return-after', approved.returnWindowDays + 1], ['return-first', 0]]) {
    const scenario = byId(id);
    scenario.input.daysSinceDelivery = day;
    scenario.expected = id === 'return-after' ? { eligible: false, refundCents: 0 } : { eligible: eligibleAt(day) };
    if (id === 'return-last') scenario.name = 'Return at the window boundary';
    scenario.description = `A return on day ${day} is ${scenario.expected.eligible ? 'eligible' : 'ineligible'} under the approved ${approved.returnWindowDays}-day window.`;
  }
  for (const id of ['restock-standard', 'restock-round']) {
    const scenario = byId(id);
    scenario.input.daysSinceDelivery = withinDay;
    const eligible = eligibleAt(withinDay);
    const fee = eligible ? Math.round(scenario.input.orderTotalCents * approved.restockingFeeBps / 10000) : 0;
    scenario.expected = { restockingFeeCents: fee, refundCents: eligible ? scenario.input.orderTotalCents - fee : 0 };
    scenario.name = `Restocking fee for a ${money(scenario.input.orderTotalCents)} return`;
    scenario.description = `A ${money(scenario.input.orderTotalCents)} return on day ${withinDay} ${eligible ? `has a ${money(fee)} fee and a ${money(scenario.expected.refundCents)} refund` : 'is ineligible, with no restocking fee or refund'}.`;
  }
  for (const id of ['coupon-one', 'coupon-none', 'coupon-above-cap', 'coupon-at-cap', 'coupon-stack']) {
    const scenario = byId(id);
    scenario.expected = { discountCents: discountFor(scenario.input.subtotalCents, scenario.input.couponCount) };
    scenario.description = `${scenario.input.couponCount} ${scenario.input.couponCount === 1 ? 'coupon' : 'coupons'} on a ${money(scenario.input.subtotalCents)} order ${scenario.input.couponCount === 1 ? 'produces' : 'produce'} a ${money(scenario.expected.discountCents)} discount under the approved rate, cap, and stacking rule.`;
    if (id === 'coupon-stack') {
      scenario.name = approved.allowCouponStacking ? 'Two coupons can stack' : 'Two coupons do not stack';
      scenario.expected.couponsApplied = approved.allowCouponStacking ? 2 : 1;
    }
    if (id === 'coupon-one') scenario.name = `One coupon on a ${money(standardSubtotal)} order`;
    if (id === 'coupon-above-cap' || id === 'coupon-at-cap') scenario.name = `Coupon discount on a ${money(scenario.input.subtotalCents)} order`;
  }
  const contract = {
    id: options.id === undefined ? DEFAULT_CONTRACT.id : options.id,
    name: options.name === undefined ? DEFAULT_CONTRACT.name : options.name,
    version: options.version === undefined ? DEFAULT_CONTRACT.version + 1 : options.version,
    description: 'Human-edited business policy. Assertions were regenerated from the approved terms; review the example inputs and expected outputs before using this contract.',
    ...(options.currency !== undefined ? { currency } : {}),
    policy: approved, rules: rulesFor(approved, currency), scenarios,
  };
  const validation = validateContract(contract);
  if (!validation.valid) throw new Error(validation.errors.join(' '));
  return deepFreeze(contract);
}

export function validateContract(contract) {
  const errors = [];
  if (!isJsonValue(contract, { maxDepth: 16 }) || !isRecord(contract)) return { valid: false, errors: ['Contract must contain bounded, plain JSON data.'] };
  for (const key of ['id', 'name', 'description']) if (typeof contract[key] !== 'string' || !contract[key].trim() || contract[key].length > 4000) errors.push(`Contract ${key} must be a nonempty string (at most 4000 characters).`);
  if (!Number.isSafeInteger(contract.version) || contract.version < 1) errors.push('Contract version must be a positive integer.');
  if (Object.hasOwn(contract, 'currency')) errors.push(...validateCurrency(contract.currency).errors);
  errors.push(...validatePolicy(contract.policy).errors);
  if (!Array.isArray(contract.rules) || !contract.rules.length || contract.rules.length > 100) errors.push('Contract needs between 1 and 100 rules.');
  if (!Array.isArray(contract.scenarios) || !contract.scenarios.length || contract.scenarios.length > 1000) errors.push('Contract needs between 1 and 1000 scenarios.');
  if (!Array.isArray(contract.rules) || !Array.isArray(contract.scenarios) || contract.rules.length > 100 || contract.scenarios.length > 1000) return { valid: false, errors };
  const ruleIds = new Set();
  for (const rule of Array.isArray(contract.rules) ? contract.rules : []) {
    if (!isRecord(rule)) { errors.push('Each rule must be an object.'); continue; }
    for (const key of ['id', 'title', 'description']) if (typeof rule[key] !== 'string' || !rule[key].trim() || rule[key].length > 4000) errors.push(`Rule ${key} must be a nonempty string.`);
    if (typeof rule.id !== 'string') continue;
    if (ruleIds.has(rule.id)) errors.push(`Duplicate rule id: ${rule.id}.`);
    ruleIds.add(rule.id);
    if (!['shipping', 'returns', 'discounts', 'custom'].includes(rule.category)) errors.push(`Unknown category for rule ${rule.id}.`);
    if (!['high', 'medium', 'low'].includes(rule.severity)) errors.push(`Unknown severity for rule ${rule.id}.`);
  }
  const scenarioIds = new Set();
  const covered = new Set();
  for (const scenario of Array.isArray(contract.scenarios) ? contract.scenarios : []) {
    if (!isRecord(scenario)) { errors.push('Each scenario must be an object.'); continue; }
    for (const key of ['id', 'name', 'description', 'displayKey']) if (typeof scenario[key] !== 'string' || !scenario[key].trim() || scenario[key].length > 4000) errors.push(`Scenario ${key} must be a nonempty string.`);
    if (typeof scenario.id !== 'string') continue;
    if (scenarioIds.has(scenario.id)) errors.push(`Duplicate scenario id: ${scenario.id}.`);
    scenarioIds.add(scenario.id);
    if (!ruleIds.has(scenario.ruleId)) errors.push(`Scenario ${scenario.id} refers to an unknown rule.`);
    covered.add(scenario.ruleId);
    try { validateInput(scenario.input); } catch (error) { errors.push(`${scenario.id}: ${error.message}`); }
    if (!isRecord(scenario.expected) || !Object.keys(scenario.expected).length || !isJsonValue(scenario.expected)) errors.push(`${scenario.id}: expected values must be a nonempty JSON object.`);
    else {
      if (jsonByteLength(scenario.expected) > MAX_OUTPUT_BYTES) errors.push(`${scenario.id}: expected values exceed the 100 KB adapter-output limit.`);
      if (typeof scenario.displayKey !== 'string' || !Object.hasOwn(scenario.expected, scenario.displayKey)) errors.push(`${scenario.id}: displayKey must name an expected field.`);
    }
  }
  for (const id of ruleIds) if (!covered.has(id)) errors.push(`Rule ${id} has no scenarios.`);
  return { valid: errors.length === 0, errors };
}
