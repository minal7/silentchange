import { createContract, validateContract } from './contract.mjs';
import { DEFAULT_POLICY, POLICY_FIELDS, deepFreeze, isRecord, validatePolicy } from './policy.mjs';
import { isJsonValue } from './json.mjs';
import { currencyMinorUnits, formatMoney, validateCurrency } from './money.mjs';

export const STORE_PRESETS = Object.freeze([
  Object.freeze({ id: 'retail', name: 'Physical goods', description: 'Shipping, discounts, returns, and restocking fees.', boundary: 'Free shipping at the threshold' }),
  Object.freeze({ id: 'digital', name: 'Digital products', description: 'Discounts and refunds without physical shipping.', boundary: 'The final refund day' }),
  Object.freeze({ id: 'subscription', name: 'Subscriptions', description: 'Renewal charges for active, cancelled, and trial subscriptions.', boundary: 'Cancelled subscriptions must not renew' }),
  Object.freeze({ id: 'custom', name: 'Custom store rules', description: 'A small inventory example with arbitrary JSON inputs and outputs.', boundary: 'Exactly enough inventory' }),
]);

/** Pure, shared setup validation. The UI and CLI consume the same preset names. */
export function normalizeStoreSetup(value = {}) {
  if (!isRecord(value) || !isJsonValue(value)) throw new Error('Store setup must be a plain JSON object.');
  const fields = ['schemaVersion', 'storeName', 'preset', 'currency', 'mode', 'policy'];
  for (const key of Object.keys(value)) if (!fields.includes(key)) throw new Error(`Unknown store setup field: ${key}.`);
  if (Object.hasOwn(value, 'schemaVersion') && value.schemaVersion !== 1) throw new Error('Store setup schemaVersion must be 1.');
  const preset = Object.hasOwn(value, 'preset') ? value.preset : 'retail';
  if (!STORE_PRESETS.some(item => item.id === preset)) throw new Error('Store preset must be retail, digital, subscription, or custom.');
  const currency = Object.hasOwn(value, 'currency') ? value.currency : 'USD';
  const currencyCheck = validateCurrency(currency);
  if (!currencyCheck.valid) throw new Error(currencyCheck.errors.join(' '));
  const storeName = Object.hasOwn(value, 'storeName') ? value.storeName : 'My store';
  if (typeof storeName !== 'string' || !storeName.trim() || storeName.length > 100 || /[\u0000-\u001f\u007f]/.test(storeName)) throw new Error('Store name must contain 1–100 characters without control characters.');
  const mode = Object.hasOwn(value, 'mode') ? value.mode : 'adapter';
  if (!['adapter', 'snapshot'].includes(mode)) throw new Error('Store mode must be adapter or snapshot.');
  const factor = 10 ** currencyMinorUnits(currency) / 100;
  const defaults = {
    ...DEFAULT_POLICY,
    freeShippingThresholdCents: Math.round(DEFAULT_POLICY.freeShippingThresholdCents * factor),
    shippingFeeCents: Math.round(DEFAULT_POLICY.shippingFeeCents * factor),
    maxCouponDiscountCents: Math.round(DEFAULT_POLICY.maxCouponDiscountCents * factor),
    ...(preset === 'digital' ? { freeShippingThresholdCents: 0, shippingFeeCents: 0, returnWindowDays: 14, restockingFeeBps: 0 } : {}),
  };
  const overrides = Object.hasOwn(value, 'policy') ? value.policy : {};
  if (!isRecord(overrides) || !isJsonValue(overrides, { maxDepth: 1 })) throw new Error('Store policy overrides must be a plain JSON object.');
  for (const key of Object.keys(overrides)) if (!POLICY_FIELDS.includes(key)) throw new Error(`Unknown policy field: ${key}.`);
  const policy = { ...defaults, ...overrides };
  const policyCheck = validatePolicy(policy);
  if (!policyCheck.valid) throw new Error(policyCheck.errors.join(' '));
  return { schemaVersion: 1, storeName: storeName.trim(), preset, currency, mode, policy };
}

/** Construct explicit sample expectations, never by executing a candidate. */
export function createStoreContract(value = {}) {
  const setup = normalizeStoreSetup(value);
  const contract = structuredClone(createContract(setup.policy, { id: `${setup.preset}-starter`, name: `${setup.storeName} — ${STORE_PRESETS.find(item => item.id === setup.preset).name}`, currency: setup.currency, version: 1 }));
  contract.description = `Controlled ${setup.preset} starter for ${setup.storeName}. Review these example promises and replace the examples with your own independently approved expectations. Amounts use integer ${setup.currency} minor units.`;
  if (setup.preset === 'retail') {
    const above = contract.scenarios.find(scenario => scenario.id === 'ship-above');
    above.input.subtotalCents = Math.min(100000000, setup.policy.freeShippingThresholdCents + 1);
    above.name = above.input.subtotalCents > setup.policy.freeShippingThresholdCents ? 'One minor unit above the threshold' : 'At the maximum supported subtotal';
    above.description = `An order of ${formatMoney(above.input.subtotalCents, setup.currency)} has ${formatMoney(above.expected.shippingCents, setup.currency)} shipping under the approved threshold.`;
  }
  if (setup.preset === 'digital') {
    contract.rules = contract.rules.filter(rule => rule.category !== 'shipping');
    contract.scenarios = contract.scenarios.filter(scenario => contract.rules.some(rule => rule.id === scenario.ruleId));
  } else if (setup.preset === 'subscription') {
    const amount = 10 * 10 ** currencyMinorUnits(setup.currency);
    contract.rules = [{ id: 'renewal-charge', title: 'Only active subscriptions renew', description: 'At renewal, active subscriptions are charged once; cancelled and trial subscriptions are not charged.', category: 'custom', severity: 'high' }];
    contract.scenarios = [
      { id: 'renew-active', ruleId: 'renewal-charge', name: 'An active subscription renews', description: 'A paid active subscription is charged its plan amount.', input: { kind: 'custom', data: { subscriptionStatus: 'active', planAmountMinorUnits: amount } }, expected: { chargeMinorUnits: amount, renewalScheduled: true }, displayKey: 'chargeMinorUnits' },
      { id: 'renew-cancelled', ruleId: 'renewal-charge', name: 'A cancelled subscription is not charged', description: 'Cancellation takes effect before this renewal.', input: { kind: 'custom', data: { subscriptionStatus: 'cancelled', planAmountMinorUnits: amount } }, expected: { chargeMinorUnits: 0, renewalScheduled: false }, displayKey: 'chargeMinorUnits' },
      { id: 'renew-trial', ruleId: 'renewal-charge', name: 'A trial remains uncharged', description: 'A trial that has not converted is not a paid renewal.', input: { kind: 'custom', data: { subscriptionStatus: 'trial', planAmountMinorUnits: amount } }, expected: { chargeMinorUnits: 0, renewalScheduled: false }, displayKey: 'chargeMinorUnits' },
    ];
  } else if (setup.preset === 'custom') {
    contract.rules = [{ id: 'inventory-boundary', title: 'Available stock can fulfill an order', description: 'An order can be fulfilled when available quantity is at least the requested quantity.', category: 'custom', severity: 'high' }];
    contract.scenarios = [0, 1, 2].map(availableQuantity => ({
      id: `stock-${availableQuantity}`, ruleId: 'inventory-boundary',
      name: availableQuantity === 0 ? 'Out of stock' : availableQuantity === 1 ? 'Exactly enough stock' : 'Stock remains after fulfillment',
      description: `A request for one item with ${availableQuantity} available.`,
      input: { kind: 'custom', data: { sku: 'DEMO-001', availableQuantity, requestedQuantity: 1 } },
      expected: { canFulfill: availableQuantity >= 1 }, displayKey: 'canFulfill',
    }));
  }
  const validation = validateContract(contract);
  if (!validation.valid) throw new Error(validation.errors.join(' '));
  return deepFreeze(contract);
}
