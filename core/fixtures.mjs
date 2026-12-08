import { DEFAULT_POLICY, deepFreeze } from './policy.mjs';

const common = {
  baselineLabel: 'Approved storefront', baselinePolicy: { ...DEFAULT_POLICY },
  sourcePath: 'core/fixtures.mjs',
};

export const FIXTURES = deepFreeze([
  { ...common, id: 'checkout-redesign', name: 'Checkout redesign', accent: 'danger',
    description: 'A seeded UI-redesign fixture with three independent business-rule regressions.',
    request: 'Improve the checkout layout and mobile presentation. Preserve the existing pricing, shipping, and returns policies.',
    candidateLabel: 'Redesigned checkout',
    candidatePolicy: { ...DEFAULT_POLICY, freeShippingBasis: 'discounted', returnWindowInclusive: false, allowCouponStacking: true },
  },
  { ...common, id: 'safe-refactor', name: 'Safe layout refresh', accent: 'success',
    description: 'A passing control: presentation changes preserve every tested business rule.',
    request: 'Refresh the storefront layout while preserving all business behavior.',
    candidateLabel: 'Layout-only refresh', candidatePolicy: { ...DEFAULT_POLICY },
  },
  { ...common, id: 'boundary-bug', name: 'One-cent boundary', accent: 'warning',
    description: 'A seeded inclusive-to-exclusive shipping threshold error.',
    request: 'Simplify the shipping eligibility condition without changing its behavior.',
    candidateLabel: 'Simplified shipping',
    candidatePolicy: { ...DEFAULT_POLICY, shippingThresholdInclusive: false },
  },
  { ...common, id: 'returns-update', name: 'Returns simplification', accent: 'danger',
    description: 'A seeded policy change shortens the return window and increases the restocking fee.',
    request: 'Make the returns form simpler to understand. Keep the existing return policy.',
    candidateLabel: 'Updated returns flow',
    candidatePolicy: { ...DEFAULT_POLICY, returnWindowDays: 14, restockingFeeBps: 1500 },
  },
]);

export function getFixture(id) {
  const fixture = FIXTURES.find(item => item.id === id);
  if (!fixture) throw new Error(`Unknown fixture: ${String(id)}.`);
  return fixture;
}
