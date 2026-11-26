import { parseXmr } from './amount.js';

/**
 * Reads a Monero payment URI with the rules of wallet2 parse_uri. The address is not checked here.
 * @param {string} text - "monero:<address>?tx_amount=<XMR>&..."
 * @returns {{address: string, amount: bigint | null}}
 * @throws {TypeError} when the text is not a Monero URI or a parameter is not valid
 */
export function parseUri(text) {
  const match = /^monero:([^?]+)(?:\?(.*))?$/.exec(text);
  if (!match) {
    throw new TypeError('Not a Monero URI');
  }
  const [, address, query] = match;
  const params = new Map();
  for (const param of query ? query.split('&') : []) {
    const pair = param.split('=');
    if (pair.length !== 2 || params.has(pair[0])) {
      throw new TypeError(`Invalid URI parameter: ${param}`);
    }
    params.set(pair[0], pair[1]);
  }
  // Long payment IDs are obsolete, and the wallet cannot send them.
  if (params.has('tx_payment_id')) {
    throw new TypeError('Payment IDs are not supported');
  }
  if (!params.has('tx_amount')) {
    return { address, amount: null };
  }
  const amount = parseXmr(params.get('tx_amount'));
  if (amount === null) {
    throw new TypeError('Invalid URI amount');
  }
  return { address, amount };
}
