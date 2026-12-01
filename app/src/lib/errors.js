// Errors with a code: a screen shows the text of the code from the locale.

/** @typedef {'unsupported' | 'cancelled'} PasskeyErrorCode */

export class PasskeyError extends Error {
  /**
   * @param {PasskeyErrorCode} code
   * @param {ErrorOptions} [options]
   */
  constructor(code, options) {
    super(code, options);
    this.name = 'PasskeyError';
    this.code = code;
  }
}

/** @typedef {'funds' | 'inputs' | 'rings'} SendErrorCode */

export class SendError extends Error {
  /**
   * @param {SendErrorCode} code
   * @param {ErrorOptions & {fee?: bigint}} [options] - fee: with "funds", the fee that the funds do not cover
   */
  constructor(code, options) {
    super(code, options);
    this.name = 'SendError';
    this.code = code;
    this.fee = options?.fee;
  }
}

/** @typedef {'open' | 'access' | 'exists'} StorageErrorCode */

/** A failure of the storage on the device or of the data in it, or a wallet that is already in it. */
export class StorageError extends Error {
  /**
   * @param {StorageErrorCode} code
   * @param {ErrorOptions & {id?: string}} [options] - id: with "exists", the id of the saved wallet
   */
  constructor(code, options) {
    super(code, options);
    this.name = 'StorageError';
    this.code = code;
    this.id = options?.id;
  }
}

/**
 * @param {unknown} error
 * @param {string} [fallback] - for an error without a code
 * @returns {string}
 */
export function errorKey(error, fallback = 'error.network') {
  if (error instanceof PasskeyError) {
    return `passkey.${error.code}`;
  }
  if (error instanceof SendError) {
    return `send.errors.${error.code}`;
  }
  if (error instanceof StorageError) {
    return `storage.errors.${error.code}`;
  }
  return fallback;
}
