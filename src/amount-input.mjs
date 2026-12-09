/** Convert a human amount to integer minor units without floating-point rounding. */
export function parseDecimalUnits(raw, maximum, label, fractionDigits = 2) {
  if (!Number.isInteger(fractionDigits) || fractionDigits < 0 || fractionDigits > 6)
    throw new Error('Unsupported currency precision.');
  const value = raw.trim();
  const pattern = fractionDigits === 0
    ? /^\d+$/
    : new RegExp(`^(?:\\d+(?:\\.\\d{0,${fractionDigits}})?|\\.\\d{1,${fractionDigits}})$`);
  if (!value || !pattern.test(value)) {
    throw new Error(fractionDigits === 0
      ? `Enter ${label} as a whole amount; this currency has no decimal places.`
      : `Enter ${label} with no more than ${fractionDigits === 2 ? 'two' : fractionDigits} decimal places.`);
  }
  const [whole, fraction = ''] = value.split('.');
  const scale = 10 ** fractionDigits;
  const units = Number(whole || '0') * scale + Number(fraction.padEnd(fractionDigits, '0'));
  if (!Number.isSafeInteger(units) || units < 0 || units > maximum)
    throw new Error(`${label} must be between 0 and ${(maximum / scale).toLocaleString('en-US', { maximumFractionDigits: fractionDigits })}.`);
  return units;
}
