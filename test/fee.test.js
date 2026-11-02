import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MAX_SERVICE_FEE,
  MIN_SERVICE_FEE,
  serviceFee,
  sweepServiceFee,
} from '../app/src/lib/fee.js';

const limits = { min: 100n, max: 1000n };

test('serviceFee is 0.5% rounded down, not less than min and not more than max', () => {
  assert.equal(serviceFee(0n, limits), 100n);
  assert.equal(serviceFee(1999n, limits), 100n);
  assert.equal(serviceFee(20000n, limits), 100n);
  assert.equal(serviceFee(20399n, limits), 101n);
  assert.equal(serviceFee(200000n, limits), 1000n);
  assert.equal(serviceFee(300000n, limits), 1000n);
});

test('the limits are MIN_SERVICE_FEE and MAX_SERVICE_FEE by default', () => {
  assert.equal(serviceFee(0n), MIN_SERVICE_FEE);
  assert.equal(serviceFee(1000n * MAX_SERVICE_FEE), MAX_SERVICE_FEE);
  assert.equal(sweepServiceFee(0n).serviceFee, MIN_SERVICE_FEE);
  assert.equal(sweepServiceFee(1000n * MAX_SERVICE_FEE).serviceFee, MAX_SERVICE_FEE);
});

test('sweepServiceFee gives all the total to the amount and the service fee', () => {
  const { max } = limits;
  for (const min of [0n, limits.min]) {
    for (const total of [100n, 101n, 1005n, 20100n, 201n * max, 201n * max + 1n, 10n ** 15n]) {
      const split = sweepServiceFee(total, { min, max });
      assert.equal(split.amount + split.serviceFee, total);
      // The remainder of the rounding is at most 1 piconero over the formula.
      const over = split.serviceFee - serviceFee(split.amount, { min, max });
      assert.ok(over >= 0n && over <= 1n, `${total} ${min}`);
    }
  }
});

test('sweepServiceFee takes max from 201 times max', () => {
  assert.deepEqual(sweepServiceFee(200500n, limits), { amount: 199502n, serviceFee: 998n });
  assert.deepEqual(sweepServiceFee(201000n, limits), { amount: 200000n, serviceFee: 1000n });
  assert.deepEqual(sweepServiceFee(201500n, limits), { amount: 200500n, serviceFee: 1000n });
});

test('sweepServiceFee takes min below it', () => {
  assert.deepEqual(sweepServiceFee(1000n, limits), { amount: 900n, serviceFee: 100n });
  assert.deepEqual(sweepServiceFee(100n, limits), { amount: 0n, serviceFee: 100n });
});
