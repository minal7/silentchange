import { isJsonValue, jsonByteLength, MAX_OUTPUT_BYTES } from './json.mjs';

/** Pure store behavior. Money is always integer cents; rates are basis points. */
export const POLICY_FIELDS = Object.freeze([
  'freeShippingThresholdCents', 'shippingFeeCents', 'shippingThresholdInclusive',
  'freeShippingBasis', 'returnWindowDays', 'returnWindowInclusive',
  'restockingFeeBps', 'couponDiscountBps', 'maxCouponDiscountCents', 'allowCouponStacking',
]);

export const DEFAULT_POLICY = Object.freeze({
  freeShippingThresholdCents: 25000,
  shippingFeeCents: 1500,
  shippingThresholdInclusive: true,
  freeShippingBasis: 'subtotal',
  returnWindowDays: 30,
  returnWindowInclusive: true,
  restockingFeeBps: 1000,
  couponDiscountBps: 1000,
  maxCouponDiscountCents: 5000,
  allowCouponStacking: false,
});

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

export function integer(value, name, max = 100000000) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) {
    throw new Error(`${name} must be a whole number between 0 and ${max}.`);
  }
}

export function validatePolicy(policy) {
  const errors = [];
  if (!isJsonValue(policy, { maxDepth: 1 }) || !isRecord(policy)) return { valid: false, errors: ['Policy must be a plain JSON data object.'] };
  for (const key of POLICY_FIELDS) if (!Object.hasOwn(policy, key)) errors.push(`Policy is missing ${key}.`);
  for (const key of Object.keys(policy)) if (!POLICY_FIELDS.includes(key)) errors.push(`Unknown policy field: ${key}.`);
  for (const key of ['freeShippingThresholdCents', 'shippingFeeCents', 'maxCouponDiscountCents']) {
    try { integer(policy[key], key, 100000000); } catch (error) { errors.push(error.message); }
  }
  try { integer(policy.returnWindowDays, 'returnWindowDays', 3650); } catch (error) { errors.push(error.message); }
  for (const key of ['restockingFeeBps', 'couponDiscountBps']) {
    try { integer(policy[key], key, 10000); } catch (error) { errors.push(error.message); }
  }
  for (const key of ['shippingThresholdInclusive', 'returnWindowInclusive', 'allowCouponStacking']) {
    if (typeof policy[key] !== 'boolean') errors.push(`${key} must be true or false.`);
  }
  if (!['subtotal', 'discounted'].includes(policy.freeShippingBasis)) errors.push('freeShippingBasis must be subtotal or discounted.');
  return { valid: errors.length === 0, errors };
}

export function assertPolicy(policy) {
  const validation = validatePolicy(policy);
  if (!validation.valid) throw new Error(validation.errors.join(' '));
}

export function validateInput(input) {
  if (!isJsonValue(input, { maxDepth: 12 }) || !isRecord(input)) throw new Error('Store input must be a bounded plain JSON data object.');
  if (jsonByteLength(input) > MAX_OUTPUT_BYTES) throw new Error('Store input exceeds 100 KB of JSON.');
  if (!Object.hasOwn(input, 'kind')) throw new Error('Store input kind is required.');
  if (Object.hasOwn(input, 'context') && !isRecord(input.context)) throw new Error('Store input context must be a plain JSON object.');
  if (input.kind === 'cart') {
    if (!Object.hasOwn(input, 'subtotalCents')) throw new Error('Cart subtotalCents is required.');
    integer(input.subtotalCents, 'subtotalCents');
    integer(Object.hasOwn(input, 'couponCount') ? input.couponCount : 0, 'couponCount', 20);
    for (const key of Object.keys(input)) if (!['kind', 'subtotalCents', 'couponCount', 'context'].includes(key)) throw new Error(`Unknown cart input field: ${key}.`);
  } else if (input.kind === 'return') {
    if (!Object.hasOwn(input, 'orderTotalCents') || !Object.hasOwn(input, 'daysSinceDelivery')) throw new Error('Return orderTotalCents and daysSinceDelivery are required.');
    integer(input.orderTotalCents, 'orderTotalCents');
    integer(input.daysSinceDelivery, 'daysSinceDelivery', 100000);
    for (const key of Object.keys(input)) if (!['kind', 'orderTotalCents', 'daysSinceDelivery', 'context'].includes(key)) throw new Error(`Unknown return input field: ${key}.`);
  } else if (input.kind === 'custom') {
    if (!Object.hasOwn(input, 'data') || !isRecord(input.data)) throw new Error('Custom input data must be a plain JSON object.');
    for (const key of Object.keys(input)) if (!['kind', 'data'].includes(key)) throw new Error(`Unknown custom input field: ${key}.`);
  } else throw new Error('Store input kind must be cart, return, or custom.');
}

function rateOf(cents, basisPoints) {
  // Multiplication remains within Number's exact integer range at the input limits.
  return Math.floor((cents * basisPoints + 5000) / 10000);
}

export function evaluateStore(policy, input) {
  assertPolicy(policy);
  validateInput(input);
  if (input.kind === 'custom' || Object.hasOwn(input, 'context')) throw new Error('The sample store evaluator does not implement custom inputs or context. Supply a store adapter or recorded JSON outputs.');
  if (input.kind === 'cart') {
    const couponCount = Object.hasOwn(input, 'couponCount') ? input.couponCount : 0;
    const couponsApplied = policy.allowCouponStacking ? couponCount : Math.min(couponCount, 1);
    const discountCents = Math.min(input.subtotalCents, policy.maxCouponDiscountCents,
      rateOf(input.subtotalCents, policy.couponDiscountBps * couponsApplied));
    const qualifyingAmount = policy.freeShippingBasis === 'discounted'
      ? input.subtotalCents - discountCents : input.subtotalCents;
    const qualifies = policy.shippingThresholdInclusive
      ? qualifyingAmount >= policy.freeShippingThresholdCents : qualifyingAmount > policy.freeShippingThresholdCents;
    const shippingCents = input.subtotalCents === 0 || qualifies ? 0 : policy.shippingFeeCents;
    return { kind: 'cart', subtotalCents: input.subtotalCents, discountCents, shippingCents,
      totalCents: input.subtotalCents - discountCents + shippingCents, couponsApplied };
  }
  const eligible = policy.returnWindowInclusive
    ? input.daysSinceDelivery <= policy.returnWindowDays : input.daysSinceDelivery < policy.returnWindowDays;
  const restockingFeeCents = eligible ? rateOf(input.orderTotalCents, policy.restockingFeeBps) : 0;
  return { kind: 'return', eligible, restockingFeeCents,
    refundCents: eligible ? input.orderTotalCents - restockingFeeCents : 0 };
}

export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
