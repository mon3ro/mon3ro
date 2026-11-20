const NODE_URL = import.meta.env.VITE_NODE_URL;
// A node in restricted mode gives at most this many transactions in one request.
const MAX_TXS = 100;

/**
 * @param {string} path
 * @param {object} body
 * @returns {Promise<any>} the body of the response
 */
async function request(path, body) {
  const response = await fetch(new URL(path, NODE_URL), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    // Without a limit a request that hangs keeps all the next refreshes waiting.
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    throw new Error(`Node ${path}: HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * monerod tells an error in the body with HTTP 200.
 * @param {string} path
 * @param {object} body
 * @returns {Promise<any>}
 */
async function post(path, body) {
  const result = await request(path, body);
  if (result.status !== 'OK') {
    throw new Error(`Node ${path}: ${result.status}`);
  }
  return result;
}

/**
 * A method of /json_rpc. The call gives its error in "error", the method gives its error in the status.
 * @param {string} method
 * @param {object} params
 * @returns {Promise<any>}
 */
async function jsonRpc(method, params) {
  const { result, error } = await request('/json_rpc', {
    jsonrpc: '2.0',
    id: '0',
    method,
    params,
  });
  if (error) {
    throw new Error(`Node ${method}: ${error.message}`, { cause: error });
  }
  if (result.status !== 'OK') {
    throw new Error(`Node ${method}: ${result.status}`);
  }
  return result;
}

/**
 * The fee per byte for each of the four priorities, index 0 is the lowest. The grace
 * blocks are those of LWS and wallet2: the fee is the same, so it does not mark the transaction.
 * @returns {Promise<{fees: number[], quantization_mask: number}>} the fee is a multiple of the mask
 */
export function getFeeEstimate() {
  return jsonRpc('get_fee_estimate', { grace_blocks: 10 });
}

/**
 * Pruned transactions, also from the mempool. A transaction that the node does not have is in missed_tx.
 * @param {string[]} txids
 * @returns {Promise<{tx_hash: string, pruned_as_hex: string}[]>}
 */
export async function getTransactions(txids) {
  const txs = [];
  for (let i = 0; i < txids.length; i += MAX_TXS) {
    const result = await post('/get_transactions', {
      txs_hashes: txids.slice(i, i + MAX_TXS),
      prune: true,
    });
    txs.push(...result.txs ?? []);
  }
  return txs;
}
