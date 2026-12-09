import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDecimalUnits } from '../src/amount-input.mjs';

test('amount inputs preserve exact currency units across zero, two, and three decimal currencies', () => {
  assert.equal(parseDecimalUnits('250', 100000000, 'amount', 0), 250);
  assert.equal(parseDecimalUnits('249.99', 100000000, 'amount', 2), 24999);
  assert.equal(parseDecimalUnits('12.345', 100000000, 'amount', 3), 12345);
  assert.equal(parseDecimalUnits('.001', 100000000, 'amount', 3), 1);
  assert.equal(parseDecimalUnits('1.01', 100000000, 'amount', 3), 1010);
});

test('amount inputs reject fractions that cannot be represented without rounding', () => {
  for (const [value, digits] of [['1.5', 0], ['0.001', 2], ['1.2345', 3]])
    assert.throws(() => parseDecimalUnits(value, 100000000, 'amount', digits), /decimal places/);
  for (const value of ['-1', 'Infinity', '1e2', 'NaN', '', '9007199254740993'])
    assert.throws(() => parseDecimalUnits(value, 100000000, 'amount', 2));
  assert.throws(() => parseDecimalUnits('1000.001', 1000000, 'amount', 3), /between/);
});
