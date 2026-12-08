/**
 * A small, independent application adapter.
 * Replace this function with a call into your own checkout/returns implementation.
 * The business contract and its expected outputs live in contract.json, separately.
 */
export function evaluate(input) {
  if (input.kind === 'cart') {
    const couponsApplied = Math.min(input.couponCount ?? 0, 1);
    const discountCents = Math.min(input.subtotalCents, 5000,
      Math.floor((input.subtotalCents * 1000 * couponsApplied + 5000) / 10000));
    const shippingCents = input.subtotalCents === 0 || input.subtotalCents >= 25000 ? 0 : 1500;
    return { kind: 'cart', subtotalCents: input.subtotalCents, discountCents, shippingCents,
      totalCents: input.subtotalCents - discountCents + shippingCents, couponsApplied };
  }
  if (input.kind === 'return') {
    const eligible = input.daysSinceDelivery <= 30;
    const restockingFeeCents = eligible ? Math.floor((input.orderTotalCents * 1000 + 5000) / 10000) : 0;
    return { kind: 'return', eligible, restockingFeeCents,
      refundCents: eligible ? input.orderTotalCents - restockingFeeCents : 0 };
  }
  throw new Error(`Unsupported input kind: ${input.kind}`);
}
