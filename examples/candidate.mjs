import { evaluate as baseline } from './baseline.mjs';

/** Controlled mutation, hand-authored for the demo. Not an actual AI-produced change. */
export function evaluate(input) {
  const output = baseline(input);
  if (input.kind === 'cart' && input.subtotalCents === 25000) {
    // A one-character change from >= to > now charges shipping at the threshold.
    output.shippingCents = 1500;
    output.totalCents += 1500;
  }
  return output;
}
