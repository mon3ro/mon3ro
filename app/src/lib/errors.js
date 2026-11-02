// Errors with a code: a screen shows the text of the code from the locale.

/** @typedef {'unsupported' | 'cancelled'} PasskeyErrorCode */

export class PasskeyError extends Error {
  /** @param {PasskeyErrorCode} code */
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/** @typedef {'funds' | 'inputs' | 'rings'} SendErrorCode */

export class SendError extends Error {
  /** @param {SendErrorCode} code */
  constructor(code) {
    super(code);
    this.code = code;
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
  return fallback;
}
