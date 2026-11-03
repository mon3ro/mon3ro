export const MIN_SERVICE_FEE = 1_000_000_000n;
export const MAX_SERVICE_FEE = 200_000_000_000n;

/**
 * @typedef {object} Limits
 * @property {bigint} [min]
 * @property {bigint} [max]
 */

/**
 * @param {bigint} amount - to the recipient
 * @param {Limits} [limits]
 * @returns {bigint}
 */
export function serviceFee(amount, { min = MIN_SERVICE_FEE, max = MAX_SERVICE_FEE } = {}) {
  const fee = amount * 5n / 1000n;
  const capped = fee < max ? fee : max;
  return capped > min ? capped : min;
}

/**
 * "Max" gives one total for the recipient and the service fee. The remainder of the rounding goes to
 * the service fee, so it can be 1 piconero more than serviceFee of the amount.
 * @param {bigint} total
 * @param {Limits} [limits]
 * @returns {{amount: bigint, serviceFee: bigint}}
 */
export function sweepServiceFee(total, { min = MIN_SERVICE_FEE, max = MAX_SERVICE_FEE } = {}) {
  // Up to 201 * max the service fee is 0.5% of the amount, above it the fee is max: 0.5% of the amount
  // is max when the amount is 200 * max.
  const amount = total <= 201n * max ? total * 1000n / 1005n : total - max;
  const fee = total - amount;
  return fee < min ? { amount: total - min, serviceFee: min } : { amount, serviceFee: fee };
}
