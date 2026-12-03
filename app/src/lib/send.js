import { hex } from '@scure/base';
import {
  address,
  coinselect,
  raw,
  tx,
  wallet,
} from 'monerolib';

import * as lws from './clients/lws.js';
import { SendError } from './errors.js';
import { parseTx } from './transaction.js';
import {
  MIN_SERVICE_FEE,
  serviceFee,
  sweepServiceFee,
} from './fee.js';
import {
  NETWORK,
  SERVICE_FEE_ADDRESSES,
  SERVICE_FEE_RECIPIENT,
} from './config.js';

const RING_SIZE = 16;
/** Normal. The priority is the index in the fees, 0 is the lowest. */
export const DEFAULT_PRIORITY = 1;

/** @typedef {ReturnType<ReturnType<typeof address>['decode']>} Address */

/**
 * @param {string} text - an address or a URI as the user gave it
 * @returns {string}
 */
export function normalizeAddress(text) {
  return text.replace(/\s/g, '');
}

/**
 * @param {string} text - without whitespace, as normalizeAddress gives it
 * @returns {Address}
 * @throws {TypeError} when the text is not an address of the network
 */
export function parseAddress(text) {
  return address(NETWORK).decode(text);
}

/**
 * @param {Address} recipient
 * @param {{amount: bigint, serviceFee: bigint}} split
 * @returns {import('monerolib').tx.Destination[]}
 */
function paymentOutputs(recipient, split) {
  const outputs = [{ ...recipient, amount: split.amount }];
  if (SERVICE_FEE_RECIPIENT) {
    outputs.push({ ...SERVICE_FEE_RECIPIENT, amount: split.serviceFee });
  }
  return outputs;
}

/**
 * @param {import('monerolib').coinselect.InputSelection<import('./wallet.js').OwnOutput>} selection - of "Max"
 * @returns {{amount: bigint, serviceFee: bigint}}
 */
function splitTotal(selection) {
  const total = selection.sweepAmount;
  const split = SERVICE_FEE_RECIPIENT ? sweepServiceFee(total) : { amount: total, serviceFee: 0n };
  // A total that does not pay the minimum service fee leaves nothing to the recipient.
  if (split.amount <= 0n) {
    throw new SendError('funds', { fee: selection.fee + split.serviceFee });
  }
  return split;
}

/**
 * selectInputs keeps the transaction to the weight that wallet2 uses: about 145 inputs. So the limit
 * of LWS, 150 rings in one request, is never reached.
 * @param {import('./wallet.js').Account} account
 * @param {Address} recipient
 * @param {bigint | null} amount - null for "Max"
 * @param {number} priority
 * @returns {{
 *   selection: import('monerolib').coinselect.InputSelection<import('./wallet.js').OwnOutput>,
 *   outputs: import('monerolib').tx.Destination[],
 *   amount: bigint,
 *   fee: bigint,
 *   partial: boolean,
 * }}
 */
function plan(account, recipient, amount, priority) {
  const fixed = amount === null ? undefined : { amount, serviceFee: SERVICE_FEE_RECIPIENT ? serviceFee(amount) : 0n };
  // "Max": outputs without amounts, the selection gives their total.
  const sweepTargets = SERVICE_FEE_RECIPIENT ? [recipient, SERVICE_FEE_RECIPIENT] : [recipient];
  let selection;
  try {
    selection = coinselect.selectInputs({
      candidates: account.spendable,
      destinations: fixed ? paymentOutputs(recipient, fixed) : sweepTargets,
      ringSize: RING_SIZE,
      baseFee: BigInt(account.networkFee.fees[priority]),
      feeQuantization: BigInt(account.networkFee.feeMask),
    });
  } catch (error) {
    if (/not enough funds/.test(error.message)) {
      const service = fixed?.serviceFee ?? (SERVICE_FEE_RECIPIENT ? MIN_SERVICE_FEE : 0n);
      throw new SendError('funds', { cause: error, fee: error.fee + service });
    }
    if (/transaction too large/.test(error.message)) {
      throw new SendError('inputs', { cause: error });
    }
    throw error;
  }
  const split = fixed ?? splitTotal(selection);
  return {
    selection,
    outputs: paymentOutputs(recipient, split),
    amount: split.amount,
    fee: selection.fee + split.serviceFee,
    // "Max" takes only the largest outputs that fit in one transaction.
    partial: amount === null && selection.selected.length < account.spendable.length,
  };
}

/**
 * @typedef {object} Preview
 * @property {bigint} [amount] - to the recipient
 * @property {bigint} [fee]
 * @property {boolean} [partial] - with "Max": some outputs stay in the wallet
 * @property {import('./errors.js').SendErrorCode} [error]
 */

/**
 * The amount and the fee for each priority, from the last load, without rings and signing.
 * @param {import('./wallet.js').Account} account
 * @param {Address} recipient
 * @param {bigint | null} amount - null for "Max"
 * @returns {Preview[]}
 */
export function preview(account, recipient, amount) {
  return account.networkFee.fees.map((unused, priority) => {
    try {
      const result = plan(account, recipient, amount, priority);
      return {
        amount: result.amount,
        fee: result.fee,
        partial: result.partial,
      };
    } catch (error) {
      if (error instanceof SendError) {
        return { error: error.code, fee: error.fee };
      }
      throw error;
    }
  });
}

/**
 * In the chain all RingCT outputs have the amount 0, so a ring for amount 0 fits each input. LWS does
 * not know which output is the real one and can return it in a ring: such a member is dropped.
 * @param {import('./wallet.js').OwnOutput[]} selected
 * @returns {Promise<(import('./wallet.js').OwnOutput & {decoys: import('monerolib').tx.RingMember[]})[]>}
 */
async function withRings(selected) {
  const { amount_outs: rings = [] } = await lws.getRandomOuts(RING_SIZE, selected.length);
  if (rings.length < selected.length) {
    throw new SendError('rings');
  }
  return selected.map((output, i) => {
    const decoys = (rings[i].outputs ?? [])
      .filter((member) => BigInt(member.global_index) !== output.globalIndex)
      .slice(0, RING_SIZE - 1)
      .map((member) => ({
        publicKey: hex.decode(member.public_key),
        commitment: hex.decode(member.rct).subarray(0, 32),
        globalIndex: BigInt(member.global_index),
      }));
    if (decoys.length < RING_SIZE - 1) {
      throw new SendError('rings');
    }
    return { ...output, decoys };
  });
}

/**
 * Signing takes up to seconds: in a worker the page does not stop.
 * @param {object} params - for sign.worker.js
 * @returns {Promise<Uint8Array>} the signed transaction
 */
function sign(params) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./sign.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (event) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      if (event instanceof ErrorEvent) {
        reject(new Error(`${event.message} (${event.filename}:${event.lineno}:${event.colno})`, { cause: event }));
      } else {
        reject(new Error('Sign worker did not load', { cause: event }));
      }
    };
    worker.postMessage(params);
  });
}

/**
 * @typedef {object} Built
 * @property {Uint8Array} bytes - the signed transaction
 * @property {string} txid
 * @property {import('./transaction.js').ParsedTx} parsed
 */

/**
 * The outputs and the fee come from the last load: the send screen does not let the user continue while
 * the load waits for the keys.
 * @param {import('./wallet.js').Account} account
 * @param {import('monerolib').wallet.WalletKeys} keys - full
 * @param {Address} recipient
 * @param {bigint | null} amount - null for "Max"
 * @param {number} priority
 * @returns {Promise<Built>}
 */
export async function build(account, keys, recipient, amount, priority) {
  const planned = plan(account, recipient, amount, priority);
  const { selection } = planned;
  const outputs = [...planned.outputs];
  if (selection.changeAmount !== undefined) {
    outputs.push(wallet.changeOutput(keys, selection.changeAmount));
  }
  if (selection.needsDummy) {
    outputs.push(wallet.dummyOutput());
  }
  const inputs = await withRings(selection.selected);
  const bytes = await sign({
    inputs,
    outputs,
    secretSpendKey: keys.secretSpendKey,
    secretViewKey: keys.secretViewKey,
    // In the order of vin: descending bytes. Lowercase hex sorts as its bytes.
    keyImages: selection.selected.map((output) => output.keyImage).sort().reverse().map(hex.decode),
  });

  return {
    bytes,
    txid: hex.encode(tx.getTxId(bytes)),
    parsed: parseTx(raw.fullTransaction.decode(bytes), {
      keys,
      subaddresses: account.subaddresses,
      recipients: [address(NETWORK).encode(recipient)],
      serviceFeeAddresses: SERVICE_FEE_ADDRESSES,
      spends: selection.selected,
      nettype: NETWORK,
    }),
  };
}

/** @typedef {{accepted: true} | {accepted: false, reason: string}} Submitted */

/**
 * @param {Uint8Array} bytes - from build
 * @returns {Promise<Submitted>}
 * @throws {Error} when there is no answer
 */
export async function submit(bytes) {
  const result = await lws.submitRawTx(hex.encode(bytes));
  return result.status === 'OK' ? { accepted: true } : { accepted: false, reason: result.reason };
}
