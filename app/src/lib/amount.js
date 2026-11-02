export const XMR_DECIMALS = 12;

// One number format for all languages: "." for decimals, a narrow no-break space
// between thousands. No-break keeps a number on one line.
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
 * Group spaces are ignored.
 * @param {string} value
 * @param {number} decimals
 * @returns {bigint | null} null when the text is not a valid amount
 */
export function parseDecimal(value, decimals) {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(value.replace(/\s/g, ''));
  if (!match || !(match[1] || match[2]) || (match[2]?.length ?? 0) > decimals) {
    return null;
  }
  const [, whole, frac = ''] = match;
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, '0') || '0');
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
export function groupDecimal(value) {
  const [whole, frac] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP);
  return frac === undefined ? grouped : `${grouped}.${frac}`;
}

/**
 * @param {number | bigint} value - an integer, for example a block height
 * @returns {string}
 */
export function formatNumber(value) {
  return groupDecimal(String(value));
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
 * Formats a field value while the user types: "," becomes "." (many mobile keyboards give only
 * ","), and the whole part gets group spaces. The caret keeps its place among the digits.
 * @param {string} value
 * @param {number} caret
 * @returns {{value: string, caret: number}}
 */
export function formatTyped(value, caret) {
  const clean = (text) => text.replace(/\s/g, '').replace(/,/g, '.');
  const before = clean(value.slice(0, caret)).length;
  const raw = clean(value);
  if (!/^\d*\.?\d*$/.test(raw)) {
    return { value: raw, caret: before };
  }
  const formatted = groupDecimal(raw);
  let position = 0;
  for (let seen = 0; position < formatted.length && seen < before; position++) {
    if (formatted[position] !== GROUP) {
      seen++;
    }
  }
  return { value: formatted, caret: position };
}

/**
 * Applies formatTyped to a field in the input event. The field changes at once, because the caret
 * must move before the framework renders.
 * @param {HTMLInputElement} field
 * @returns {string} the new value of the field
 */
export function formatField(field) {
  const { value, caret } = formatTyped(field.value, field.selectionStart ?? field.value.length);
  field.value = value;
  field.setSelectionRange(caret, caret);
  return value;
}

/**
 * @param {string} currency
 * @returns {number}
 */
export function fiatDecimals(currency) {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/**
 * The currency code goes after the number, as XMR does: a symbol changes place between languages.
 * @param {bigint} minor - amount in minor units of the currency
 * @param {string} currency
 * @returns {string}
 */
export function formatFiat(minor, currency) {
  return `${groupDecimal(toDecimal(minor, fiatDecimals(currency)))} ${currency}`;
}

/**
 * A rate is the price of 1 XMR in minor units of the currency, for example 31240n for 312.40 USD.
 * @typedef {{currency: string, perXmr: bigint}} Rate
 */

/**
 * @param {bigint} atomic
 * @param {Rate} rate
 * @returns {bigint} minor units of the currency
 */
export function atomicToFiat(atomic, rate) {
  const unit = 10n ** BigInt(XMR_DECIMALS);
  // Round to nearest: this value is only shown, and a floor turns 100 USD typed in fiat into 99.99.
  return (atomic * rate.perXmr + unit / 2n) / unit;
}

/**
 * @param {bigint} minor
 * @param {Rate} rate
 * @returns {bigint} piconero
 */
export function fiatToAtomic(minor, rate) {
  return (minor * 10n ** BigInt(XMR_DECIMALS)) / rate.perXmr;
}
