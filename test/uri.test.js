import assert from 'node:assert/strict';
import test from 'node:test';

import { parseUri } from '../app/src/lib/uri.js';

const ADDRESS = '421UDLHBjZC8k66xKSc8Po7PPvSPTGtXsdSSVuBmpkDvMAtGG5mKSn7YFcN3rCQs1HM7pMXDc3N6G64dVd395F2bECzxWEE';

test('parseUri reads the address and the amount in XMR', () => {
  assert.deepEqual(parseUri(`monero:${ADDRESS}`), { address: ADDRESS, amount: null });
  assert.deepEqual(parseUri(`monero:${ADDRESS}?`), { address: ADDRESS, amount: null });
  assert.deepEqual(parseUri(`monero:${ADDRESS}?tx_amount=0.5`), { address: ADDRESS, amount: 500000000000n });
});

test('parseUri ignores the name, the description and unknown parameters', () => {
  const uri = `monero:${ADDRESS}?recipient_name=Shop&tx_description=Order%201&tx_amount=1&other=x`;
  assert.deepEqual(parseUri(uri), { address: ADDRESS, amount: 1000000000000n });
});

test('parseUri rejects text that is not a valid Monero URI', () => {
  assert.throws(() => parseUri(ADDRESS), TypeError);
  assert.throws(() => parseUri(`bitcoin:${ADDRESS}`), TypeError);
  assert.throws(() => parseUri('monero:'), TypeError);
  assert.throws(() => parseUri('monero:?tx_amount=1'), TypeError);
  assert.throws(() => parseUri(`monero:${ADDRESS}?tx_payment_id=${'0'.repeat(64)}`), TypeError);
  assert.throws(() => parseUri(`monero:${ADDRESS}?tx_amount=1,5`), TypeError);
  assert.throws(() => parseUri(`monero:${ADDRESS}?tx_amount=0.0000000000001`), TypeError);
  assert.throws(() => parseUri(`monero:${ADDRESS}?tx_amount=1&tx_amount=2`), TypeError);
  assert.throws(() => parseUri(`monero:${ADDRESS}?tx_amount`), TypeError);
  assert.throws(() => parseUri(`monero:${ADDRESS}?tx_amount=1=2`), TypeError);
});
