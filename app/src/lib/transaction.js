// The raw transactions of the wallet. Their secret keys are not random: they come from the spend key and
// the key images of the inputs (Monero #11140). So the wallet does not keep them, it gets them again
// from the transaction.

import { hex } from '@scure/base';
import { concatBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import {
  crypto,
  helpers,
  tx,
  wallet,
} from 'monerolib';

/** @typedef {import('monerolib').raw.KeyVin} KeyVin */

/**
 * @typedef {object} OwnParsedOutput - the change or a send to ourselves
 * @property {'own'} type
 * @property {bigint} amount
 * @property {string} publicKey - the one-time key
 * @property {string} keyImage
 */

/**
 * @typedef {object} AddressParsedOutput - to a known address
 * @property {'serviceFee' | 'recipient'} type
 * @property {bigint} amount
 * @property {string} address
 */

/** @typedef {OwnParsedOutput | AddressParsedOutput | {type: 'unknown'}} ParsedOutput - unknown: also the dummy */

/**
 * @typedef {object} ParsedTx - a transaction of the wallet, from its body and our outputs that it spends
 * @property {string[]} inputs - key images, in the order of vin
 * @property {ParsedOutput[]} outputs - in the order of vout
 * @property {bigint} networkFee
 * @property {bigint} serviceFee
 * @property {bigint} fee - the network fee and the service fee
 * @property {bigint | null} amount - to other wallets, without the fee: null when an input is not one of our
 *   outputs
 */

/**
 * The first key is r, the next ones are the additional keys in the order of the outputs.
 * @param {Uint8Array} secretSpendKey
 * @param {Uint8Array[]} keyImages - in the order of vin: descending bytes
 * @returns {() => bigint}
 */
export function txKeyGenerator(secretSpendKey, keyImages) {
  const ovk = helpers.encodeInt(crypto.hashToScalar(utf8ToBytes('tx_secret_keys_ovk'), secretSpendKey));
  const seed = crypto.fastHash(concatBytes(crypto.fastHash(utf8ToBytes('tx_secret_keys_seed')), ovk, ...keyImages));
  let previous = crypto.fastHash(utf8ToBytes('tx_secret_keys'));
  return () => {
    const key = crypto.hashToScalar(seed, previous);
    previous = helpers.encodeInt(key);
    return key;
  };
}

/**
 * A send of ours has only key inputs.
 * @param {import('monerolib').raw.Transaction} decodedTx
 * @returns {Uint8Array[]}
 */
function inputKeyImages(decodedTx) {
  return decodedTx.prefix.vin.map((input) => /** @type {KeyVin} */ (input).data.keyImage);
}

/**
 * The keys of a transaction that this wallet built. The extra tells if there are additional keys.
 * @param {Uint8Array} secretSpendKey
 * @param {import('monerolib').raw.Transaction} decodedTx
 * @returns {import('monerolib').wallet.CheckTxKeys}
 */
export function recoverTxKeys(secretSpendKey, decodedTx) {
  const next = txKeyGenerator(secretSpendKey, inputKeyImages(decodedTx));
  const { additionalTxPublicKeys } = tx.parseTxExtra(decodedTx.prefix.extra);
  return {
    txSecretKey: helpers.encodeInt(next()),
    additionalTxSecretKeys: additionalTxPublicKeys.map(() => helpers.encodeInt(next())),
  };
}

/**
 * Only the sends that this wallet built have the keys of our formula: in other sends the outputs that
 * are not ours stay unknown.
 * @param {import('monerolib').raw.Transaction} decodedTx
 * @param {object} params
 * @param {import('monerolib').wallet.WalletKeys} params.keys - full
 * @param {Map<string, import('monerolib').crypto.SubaddressIndex>} params.subaddresses - ours
 * @param {string[]} params.recipients - the known addresses of other wallets
 * @param {string[]} params.serviceFeeAddresses
 * @param {{amount: bigint}[]} params.spends - our outputs that the transaction spends: the transaction hides
 *   the amounts of its inputs
 * @param {Parameters<typeof wallet.annotateTransaction>[1]['nettype']} params.nettype
 * @returns {ParsedTx}
 */
export function parseTx(decodedTx, {
  keys,
  subaddresses,
  recipients,
  serviceFeeAddresses,
  spends,
  nettype,
}) {
  const annotated = wallet.annotateTransaction(decodedTx, {
    keys,
    subaddresses,
    txKeys: recoverTxKeys(keys.secretSpendKey, decodedTx),
    destinations: [...recipients, ...serviceFeeAddresses],
    nettype,
  });
  const { vout } = /** @type {{vout: import('monerolib').wallet.AnnotatedVout[]}} */ (annotated.prefix);
  /** @type {ParsedOutput[]} */
  const outputs = vout.map(({ owned, recipient }) => {
    if (owned) {
      return {
        type: 'own',
        amount: owned.amount,
        publicKey: hex.encode(owned.publicKey),
        keyImage: hex.encode(owned.keyImage),
      };
    }
    if (recipient) {
      return {
        type: serviceFeeAddresses.includes(recipient.destination) ? 'serviceFee' : 'recipient',
        amount: recipient.amount,
        address: recipient.destination,
      };
    }
    return { type: 'unknown' };
  });
  let own = 0n;
  let serviceFee = 0n;
  for (const output of outputs) {
    if (output.type === 'own') {
      own += output.amount;
    } else if (output.type === 'serviceFee') {
      serviceFee += output.amount;
    }
  }
  const inputs = inputKeyImages(decodedTx).map((keyImage) => hex.encode(keyImage));
  const networkFee = decodedTx.rctSigBase.txnFee;
  const fee = networkFee + serviceFee;
  const amount = spends.length === inputs.length
    ? spends.reduce((sum, output) => sum + output.amount, 0n) - own - fee
    : null;
  return {
    inputs,
    outputs,
    networkFee,
    serviceFee,
    fee,
    amount,
  };
}
