import assert from 'node:assert/strict';
import test from 'node:test';

import { buildHistory } from '../app/src/lib/history.js';

/**
 * @param {string} hash
 * @param {bigint} received - total_received
 * @param {{amount: bigint}[]} [spends]
 * @param {import('../app/src/lib/transaction.js').ParsedTx | null} [parsed]
 */
function lwsTx(hash, received, spends = [], parsed = null) {
  return {
    hash,
    mempool: false,
    height: 100,
    timestamp: '2026-10-26T12:00:00Z',
    total_received: String(received),
    spends,
    parsed,
  };
}

test('buildHistory gives a send with its parsed data', () => {
  /** @type {import('../app/src/lib/transaction.js').ParsedTx} */
  const parsed = {
    inputs: ['ki'],
    outputs: [
      {
        type: 'own',
        amount: 7000000n,
        publicKey: 'pk',
        keyImage: 'ki2',
      },
      {
        type: 'serviceFee',
        amount: 5000n,
        address: 'fee',
      },
      { type: 'unknown' },
    ],
    networkFee: 20000n,
    serviceFee: 5000n,
    fee: 25000n,
    amount: 1000000n,
  };
  const spends = [{ amount: 8025000n }];
  const [item] = buildHistory([lwsTx('a', 7000000n, spends, parsed)]);
  assert.deepEqual(item, {
    hash: 'a',
    height: 100,
    time: Date.parse('2026-10-26T12:00:00Z'),
    direction: 'out',
    amount: 1000000n,
    networkFee: 20000n,
    serviceFee: 5000n,
    fee: 25000n,
    inputs: parsed.inputs,
    outputs: parsed.outputs,
  });
  // Without the body from the node the amount and the fee are not known.
  const [missed] = buildHistory([lwsTx('a', 7000000n, spends)]);
  assert.equal(missed.direction, 'out');
  assert.equal(missed.amount, null);
  assert.equal(missed.fee, null);
  assert.deepEqual(missed.outputs, []);
  // While the scan is behind, LWS gives a send without spends.
  const [pending] = buildHistory([{ ...lwsTx('a', 7000000n, [], parsed), mempool: true }]);
  assert.equal(pending.direction, 'out');
  assert.equal(pending.amount, 1000000n);
  assert.equal(pending.fee, 25000n);
});

test('buildHistory gives incoming payments from LWS, newest first', () => {
  const txs = [
    lwsTx('old', 5n),
    {
      hash: 'new',
      mempool: true,
      total_received: '7',
      spends: [],
      parsed: null,
    },
  ];
  const items = buildHistory(txs);
  assert.deepEqual(items.map((item) => [item.hash, item.direction, item.amount, item.height]), [
    ['new', 'in', 7n, null],
    ['old', 'in', 5n, 100],
  ]);
});
