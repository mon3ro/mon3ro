import assert from 'node:assert/strict';
import test from 'node:test';

import { hex } from '@scure/base';
import { raw, wallet } from 'monerolib';

import fixtures from './fixtures.json' with { type: 'json' };
import { parseTx, recoverTxKeys } from '../app/src/lib/transaction.js';

const keys = wallet.keysFromSeed(hex.decode(fixtures.seed));
const SEND_INPUT = BigInt(fixtures.sendInput);
const { recipient, serviceFeeAddress } = fixtures;

/** @param {string} bytes - hex */
function decode(bytes) {
  return raw.fullTransaction.decode(hex.decode(bytes));
}

test('recoverTxKeys gives the keys of the build from the transaction', () => {
  // A subaddress needs additional keys.
  const recipients = [recipient, fixtures.subaddress];
  const amounts = [1000000n, 2000000n];
  const decoded = decode(fixtures.twoInputSend.tx);
  const txKeys = recoverTxKeys(keys.secretSpendKey, decoded);
  assert.deepEqual(txKeys, {
    txSecretKey: hex.decode(fixtures.twoInputSend.txKeys.txSecretKey),
    additionalTxSecretKeys: fixtures.twoInputSend.txKeys.additionalTxSecretKeys.map(hex.decode),
  });
  assert.deepEqual(
    wallet.checkTxKey(decoded, txKeys, recipients).map(({ destination, amount }) => [destination, amount]).sort(),
    recipients.map((destination, i) => [destination, amounts[i]]).sort()
  );
});

/**
 * @param {import('monerolib').raw.Transaction} decodedTx
 * @param {object} [params]
 * @param {string[]} [params.recipients]
 * @param {string[]} [params.serviceFeeAddresses]
 * @param {{amount: bigint}[]} [params.spends] - by default the one output of ours that a fixture send spends
 * @returns {import('../app/src/lib/transaction.js').ParsedTx}
 */
function parse(decodedTx, {
  recipients = [],
  serviceFeeAddresses = [],
  spends = [{ amount: SEND_INPUT }],
} = {}) {
  return parseTx(decodedTx, {
    keys,
    subaddresses: wallet.subaddressLookup(keys, 1, 1),
    recipients,
    serviceFeeAddresses,
    spends,
    nettype: 'mainnet',
  });
}

/**
 * The tests do not depend on the order of vout.
 * @param {import('../app/src/lib/transaction.js').ParsedOutput[]} outputs
 * @returns {import('../app/src/lib/transaction.js').ParsedOutput[]}
 */
function byType(outputs) {
  return outputs.toSorted((a, b) => a.type.localeCompare(b.type));
}

test('parseTx gives the inputs, the outputs, the fees and the amount of a send', () => {
  const decoded = decode(fixtures.send.tx);
  const networkFee = SEND_INPUT - 1000000n - 5000n - 7000000n;
  const change = wallet.scanTransaction(keys, decoded, wallet.subaddressLookup(keys, 1, 1)).outputs[0];
  const own = {
    type: 'own',
    amount: 7000000n,
    publicKey: hex.encode(change.publicKey),
    keyImage: hex.encode(change.keyImage),
  };
  const serviceFee = {
    type: 'serviceFee',
    amount: 5000n,
    address: serviceFeeAddress,
  };
  const parsed = parse(decoded, { recipients: [recipient], serviceFeeAddresses: [serviceFeeAddress] });
  assert.deepEqual({ ...parsed, outputs: byType(parsed.outputs) }, {
    inputs: [fixtures.send.keyImage],
    outputs: [
      own,
      {
        type: 'recipient',
        amount: 1000000n,
        address: recipient,
      },
      serviceFee,
    ],
    networkFee,
    serviceFee: 5000n,
    fee: networkFee + 5000n,
    amount: 1000000n,
  });
  // Without the address of the recipient its output is unknown, the amount comes from the inputs.
  const unknown = parse(decoded, { serviceFeeAddresses: [serviceFeeAddress] });
  assert.deepEqual(byType(unknown.outputs), [own, serviceFee, { type: 'unknown' }]);
  assert.equal(unknown.amount, 1000000n);
});

test('parseTx gives the service fee as a part of the amount without the service fee addresses', () => {
  const decoded = decode(fixtures.send.tx);
  const parsed = parse(decoded);
  assert.equal(parsed.amount, 1005000n);
  assert.equal(parsed.serviceFee, 0n);
  assert.equal(parsed.fee, decoded.rctSigBase.txnFee);
});

test('parseTx does not give the amount when an input is not one of our outputs', () => {
  const decoded = decode(fixtures.send.tx);
  const parsed = parse(decoded, { serviceFeeAddresses: [serviceFeeAddress], spends: [] });
  assert.equal(parsed.amount, null);
  assert.equal(parsed.fee, decoded.rctSigBase.txnFee + 5000n);
});

test('parseTx gives 0 for a send to ourselves', () => {
  const decoded = decode(fixtures.selfSend.tx);
  // Our address among the recipients does not change the type of our outputs.
  for (const recipients of [[], [wallet.getAddress(keys)]]) {
    const parsed = parse(decoded, { recipients });
    assert.deepEqual(parsed.outputs.map((output) => output.type), ['own', 'own']);
    assert.equal(parsed.amount, 0n);
    assert.equal(parsed.fee, decoded.rctSigBase.txnFee);
  }
});
