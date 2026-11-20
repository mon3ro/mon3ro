const LWS_URL = import.meta.env.VITE_LWS_URL;

class HttpError extends Error {
  /**
   * @param {string} path
   * @param {Response} response
   */
  constructor(path, response) {
    super(`LWS ${path}: HTTP ${response.status}`);
    this.name = 'HttpError';
    this.response = response;
  }
}

/**
 * LWS answers 403 only for account_not_found and duplicate_request. After a login with create_account
 * both mean that the account waits for the admin of the server, or that the admin hid it.
 */
export class ApprovalError extends Error {
  /** @param {string} path */
  constructor(path) {
    super(`LWS ${path}: the account waits for the admin`);
    this.name = 'ApprovalError';
  }
}

/**
 * @param {string} path
 * @param {object} body
 * @returns {Promise<any>} the body of the response
 */
async function post(path, body) {
  const response = await fetch(new URL(path, LWS_URL), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    // Without a limit a request that hangs keeps all the next refreshes waiting.
    signal: AbortSignal.timeout(60_000),
  });
  if (response.status === 403) {
    throw new ApprovalError(path);
  }
  if (!response.ok) {
    throw new HttpError(path, response);
  }
  return response.json();
}

// Amounts (uint64) come as decimal strings. The server leaves out empty arrays.

/**
 * @typedef {object} Credentials
 * @property {string} address - the primary address
 * @property {string} view_key - hex
 */

/** @typedef {{maj_i: number, min_i: number}} Lookahead */

/**
 * @typedef {object} Spend - a possible spend of our output: also our output in a ring of someone else
 * @property {string} amount
 * @property {string} key_image
 * @property {string} tx_pub_key - of the spent output
 * @property {number} out_index - of the spent output
 * @property {Lookahead} sender - subaddress of the spent output
 */

/**
 * @typedef {object} Transaction
 * @property {string} hash
 * @property {string} [timestamp] - ISO date, absent in the mempool
 * @property {number} [height] - absent in the mempool
 * @property {boolean} mempool
 * @property {string} total_received
 * @property {Spend[]} [spent_outputs]
 * @property {Output[]} [receives] - our outputs
 */

/**
 * @typedef {object} Output
 * @property {string} amount
 * @property {string} public_key
 * @property {number} index
 * @property {number} global_index - not valid in the mempool
 * @property {string} tx_pub_key
 * @property {string} [rct] - commitment, mask and amount, 32 bytes each; absent before RingCT
 */

/**
 * @param {Credentials & {create_account: boolean, generated_locally: boolean, lookahead: Lookahead}} params
 * @returns {Promise<{new_address: boolean}>}
 */
export function login(params) {
  return post('/login', params);
}

/**
 * @param {Credentials & {from_height: number, lookahead: Lookahead}} params
 * @returns {Promise<{request_fulfilled: boolean}>}
 */
export function importWalletRequest(params) {
  return post('/import_wallet_request', params);
}

/**
 * @typedef {object} AddressTxs
 * @property {number} scanned_block_height - the last block that LWS scanned for the account
 * @property {number} start_height - the block before the first scanned block
 * @property {number} blockchain_height - the last block of LWS
 * @property {Transaction[]} [transactions]
 */

/**
 * Outputs and spends come from one read of the database, so each spend of an output is in the same
 * answer.
 * @param {Credentials} credentials
 * @returns {Promise<AddressTxs>}
 */
export function getAddressTxs(credentials) {
  return post('/get_address_txs', {
    ...credentials,
    receives: true,
  });
}

/**
 * @param {Credentials} credentials
 * @returns {Promise<{all_subaddrs?: {key: number, value?: [number, number][]}[]}>}
 */
export function getSubaddrs(credentials) {
  return post('/get_subaddrs', credentials);
}

/** @returns {Promise<{height: number}>} height - the number of blocks in the chain */
export function daemonStatus() {
  return post('/daemon_status', {});
}

/**
 * @typedef {object} RandomOutput
 * @property {string} global_index
 * @property {string} public_key
 * @property {string} rct - the commitment, then 64 zero bytes
 */

/**
 * @param {number} count - outputs in each ring
 * @param {number} rings
 * @returns {Promise<{amount_outs?: {amount: string, outputs?: RandomOutput[]}[]}>}
 */
export function getRandomOuts(count, rings) {
  return post('/get_random_outs', { count, amounts: Array(rings).fill('0') });
}

/**
 * 200: the daemon accepts the transaction, also when it does not relay it (not_relayed).
 * 422: the daemon rejects it, the reason comes in the body.
 * @param {string} hex
 * @returns {Promise<{status: 'OK' | 'Failed', reason?: string, not_relayed?: boolean}>}
 */
export async function submitRawTx(hex) {
  try {
    return await post('/submit_raw_tx', { tx: hex });
  } catch (error) {
    if (error instanceof HttpError && error.response.status === 422) {
      return error.response.json();
    }
    throw error;
  }
}
