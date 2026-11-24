/**
 * @typedef {object} HistoryItem
 * @property {string} hash
 * @property {number | null} height - null in the mempool
 * @property {number | null} time - ms, null in the mempool
 * @property {'in' | 'out'} direction - out for a send of ours
 * @property {bigint | null} amount - in: received; out: to other wallets, without the fee. Null when the
 *   node does not have the transaction or an input is not one of our outputs.
 * @property {bigint | null} networkFee - null when the transaction is not parsed
 * @property {bigint | null} serviceFee - null when the transaction is not parsed
 * @property {bigint | null} fee - the network fee and the service fee, null when the transaction is not
 *   parsed
 * @property {string[]} inputs - key images, empty when the transaction is not parsed
 * @property {import('./transaction.js').ParsedOutput[]} outputs - empty when the transaction is not parsed
 */

/**
 * spends: our outputs that it spends. parsed: null when the wallet did not parse it.
 * @typedef {import('./clients/lws.js').Transaction & {
 *   spends: {amount: bigint}[],
 *   parsed: import('./transaction.js').ParsedTx | null,
 * }} AccountTx
 */

/**
 * @param {AccountTx[]} txs
 * @returns {HistoryItem[]} newest first
 */
export function buildHistory(txs) {
  return txs.map((tx) => {
    const { parsed } = tx;
    // LWS drops the spends of outputs that its scan has not reached yet, for example after a rescan.
    const isSend = tx.spends.length > 0 || parsed !== null;
    return {
      hash: tx.hash,
      height: tx.mempool ? null : tx.height,
      time: tx.timestamp ? Date.parse(tx.timestamp) : null,
      direction: isSend ? /** @type {const} */ ('out') : /** @type {const} */ ('in'),
      amount: isSend ? parsed?.amount ?? null : BigInt(tx.total_received),
      networkFee: parsed?.networkFee ?? null,
      serviceFee: parsed?.serviceFee ?? null,
      fee: parsed?.fee ?? null,
      inputs: parsed?.inputs ?? [],
      outputs: parsed?.outputs ?? [],
    };
  }).reverse();
}

/**
 * @param {HistoryItem} item - with an amount
 * @returns {bigint}
 */
export function signedAmount(item) {
  return item.direction === 'out' ? -item.amount : item.amount;
}
