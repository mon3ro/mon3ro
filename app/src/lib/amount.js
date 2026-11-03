export const XMR_DECIMALS = 12;

// One number format for all languages: "." for decimals, a narrow no-break space between thousands.
// No-break keeps a number on one line. Only shown amounts have it, not the text of a field.
export const GROUP = ' ';

/**
 * @param {bigint} amount
 * @param {number} decimals
 * @returns {string}
 */
export function toDecimal(amount, decimals) {
  const unit = 10n ** BigInt(decimals);
  const abs = amount < 0n ? -amount : amount;
  const whole = `${amount < 0n ? '-' : ''}${abs / unit}`;
  return decimals ? `${whole}.${(abs % unit).toString().padStart(decimals, '0')}` : whole;
}

/**
 * @param {string} value
 * @param {number} decimals
 * @returns {[string, string] | null} the whole and the fraction, null when the text is not a valid amount
 */
function splitDecimal(value, decimals) {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(value);
  if (!match || !(match[1] || match[2]) || (match[2]?.length ?? 0) > decimals) {
    return null;
  }
  return [match[1], match[2] ?? ''];
}

/**
 * @param {string} value
 * @returns {bigint | null} piconero, null when the text is not a valid amount
 */
export function parseXmr(value) {
  const parts = splitDecimal(value, XMR_DECIMALS);
  if (parts === null) {
    return null;
  }
  const [whole, frac] = parts;
  return BigInt(whole || '0') * 10n ** BigInt(XMR_DECIMALS) + BigInt(frac.padEnd(XMR_DECIMALS, '0') || '0');
}

/**
 * @param {string} value
 * @param {number} decimals
 * @returns {number | null} null when the text is not a valid amount
 */
export function parseFiat(value, decimals) {
  const number = Number(value);
  return splitDecimal(value, decimals) === null || !Number.isFinite(number) ? null : number;
}

/**
 * @param {string} value
 * @returns {string}
 */
export function trimDecimal(value) {
  return value.includes('.') ? value.replace(/\.?0+$/, '') : value;
}

/**
 * @param {string} value
 * @returns {string}
 */
function groupDecimal(value) {
  const [whole, frac] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP);
  return frac === undefined ? grouped : `${grouped}.${frac}`;
}

/**
 * @param {bigint} atomic
 * @param {{exact?: boolean}} [options] - exact shows all 12 decimals
 * @returns {string}
 */
export function formatXmr(atomic, { exact = false } = {}) {
  const value = toDecimal(atomic, XMR_DECIMALS);
  return groupDecimal(exact ? value : trimDecimal(value));
}

/**
 * The price of 1 XMR in the currency, as the price service gives it, for example 312.4 USD.
 * @typedef {{currency: string, price: number, decimals: number}} Rate
 */

/**
 * The currency code goes after the number, as XMR does: a symbol changes place between languages.
 * @param {number} fiat
 * @param {Rate} rate
 * @returns {string}
 */
export function formatFiat(fiat, rate) {
  return `${groupDecimal(fiat.toFixed(rate.decimals))} ${rate.currency}`;
}

/**
 * @param {bigint} atomic
 * @param {Rate} rate
 * @returns {number}
 */
export function atomicToFiat(atomic, rate) {
  return Number(atomic) / 10 ** XMR_DECIMALS * rate.price;
}

/**
 * @param {number} fiat - 0 or more
 * @param {Rate} rate
 * @returns {bigint | null} piconero, null when the amount is out of the number range
 */
export function fiatToAtomic(fiat, rate) {
  const atomic = fiat / rate.price * 10 ** XMR_DECIMALS;
  return Number.isFinite(atomic) ? BigInt(Math.round(atomic)) : null;
}
