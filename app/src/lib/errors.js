// Errors that a screen shows: errorKey gives the key of their text in the locale.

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

/** A wallet name that is longer than MAX_NAME_LENGTH. */
export class NameError extends Error {
  constructor() {
    super('name too long');
    this.name = 'NameError';
  }
}

/** A height that isHeight does not take. */
export class HeightError extends Error {
  constructor() {
    super('invalid height');
    this.name = 'HeightError';
  }
}

/**
 * @param {unknown} error
 * @param {string} [fallback] - for other errors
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
  if (error instanceof NameError) {
    return 'name.invalid';
  }
  if (error instanceof HeightError) {
    return 'height.invalid';
  }
  return fallback;
}
