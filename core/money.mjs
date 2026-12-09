/** Currency metadata affects display only. All comparison amounts remain exact integer minor units. */
const currencyCodes = new Set(Intl.supportedValuesOf('currency'));
const formatters = new Map();

export function validateCurrency(currency) {
  const valid = typeof currency === 'string' && /^[A-Z]{3}$/.test(currency) && currencyCodes.has(currency);
  return { valid, errors: valid ? [] : ['Currency must be a supported uppercase ISO 4217 code, such as USD, EUR, JPY, or KWD.'] };
}

function formatter(currency) {
  const validation = validateCurrency(currency);
  if (!validation.valid) throw new Error(validation.errors[0]);
  if (!formatters.has(currency)) formatters.set(currency, new Intl.NumberFormat('en-US', { style: 'currency', currency }));
  return formatters.get(currency);
}

export function currencyMinorUnits(currency = 'USD') {
  return formatter(currency).resolvedOptions().maximumFractionDigits;
}

export function formatMoney(minorUnits, currency = 'USD') {
  if (!Number.isSafeInteger(minorUnits)) throw new Error('Money must be a safe integer number of currency minor units.');
  const output = formatter(currency);
  const precision = output.resolvedOptions().maximumFractionDigits;
  const amount = BigInt(minorUnits);
  const factor = 10n ** BigInt(precision);
  const whole = amount / factor;
  const fraction = ((amount < 0n ? -amount : amount) % factor).toString().padStart(precision, '0');
  // Dividing a large integer by 100 can round away the last cent before Intl sees
  // it. Format the whole amount as BigInt and insert the exact remaining digits.
  return output.formatToParts(minorUnits < 0 && whole === 0n ? -0 : whole)
    .map(part => part.type === 'fraction' ? fraction : part.value).join('');
}
