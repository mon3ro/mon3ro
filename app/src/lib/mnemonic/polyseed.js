// Polyseed mnemonic seeds (https://github.com/tevador/polyseed).
// Only English is supported because the word search needs unique 4-character word prefixes.
// Use `wordlist` from '@scure/bip39/wordlists/english.js'.
import { sha256 } from '@noble/hashes/sha2.js';
import {
  abytes,
  anumber,
  createView,
  randomBytes,
  utf8ToBytes,
} from '@noble/hashes/utils.js';
import { pbkdf2, pbkdf2Async } from '@noble/hashes/pbkdf2.js';

export const COIN = Object.freeze({
  MONERO: 0,
  AEON: 1,
  WOWNERO: 2,
  BELDEX: 3,
});

const NUM_WORDS = 16;
const WORDLIST_SIZE = 2048;
const NUM_CHARS_PREFIX = 4;
const MAX_COIN = WORDLIST_SIZE - 1;

const SECRET_SIZE = 19;
const SECRET_LAST_BYTE_MASK = 0x3f;

const EPOCH = 1635768000;
const TIME_STEP = 2629746;
const DATE_BITS = 10;
const DATE_MASK = (1 << DATE_BITS) - 1;

const FEATURE_MASK = 0b11111;
const USER_FEATURES_MASK = 0b00111;
const ENCRYPTED_MASK = 0b10000;

const KDF_ITERATIONS = 10000;
const KEY_SALT_PREFIX = new Uint8Array([...utf8ToBytes('POLYSEED key'), 0, 0xff, 0xff, 0xff]);
const MASK_SALT = new Uint8Array([...utf8ToBytes('POLYSEED mask'), 0, 0xff, 0xff]);

// Storage layout: "POLYSEED" | LE16 features << 10 | step | secret | 0xFF | LE16 0x7000 | checksum
const STORAGE_SIZE = 32;
const STORAGE_HEADER = utf8ToBytes('POLYSEED');
const STORAGE_EXTRA_BYTE = 0xff;
const STORAGE_FOOTER = 0x7000;
const CHECKSUM_MASK = 0x7ff;

const ERROR_MESSAGES = {
  NUM_WORDS: 'Wrong number of words in the phrase',
  UNKNOWN_WORD: 'Unknown language or unsupported words',
  CHECKSUM: 'Checksum mismatch',
  UNSUPPORTED_FEATURES: 'Unsupported seed features',
  INVALID_FORMAT: 'Invalid seed format',
  ENCRYPTED: 'Seed is encrypted',
  NOT_ENCRYPTED: 'Seed is not encrypted',
};

export class PolyseedError extends Error {
  /** @param {keyof typeof ERROR_MESSAGES} code */
  constructor(code) {
    super(ERROR_MESSAGES[code]);
    this.name = 'PolyseedError';
    this.code = code;
  }
}

/**
 * @param {number} x
 * @returns {number}
 */
const gfMul2 = (x) => (x << 1) ^ (x & 0x400 ? 0x805 : 0);

/**
 * @param {number[]} words
 * @returns {number}
 */
const polyEval = (words) => words.reduceRight((acc, word) => gfMul2(acc) ^ word, 0);

/**
 * @param {number} value
 * @param {number} width
 * @returns {string}
 */
const bits = (value, width) => value.toString(2).padStart(width, '0');

/**
 * @param {Uint8Array} secret
 * @param {number} features
 * @param {number} step - the birthday as the number of TIME_STEP intervals after EPOCH
 * @returns {number[]} 16 word indices, the checksum first
 */
function toWords(secret, features, step) {
  const secretBits =
    Array.from(secret.subarray(0, SECRET_SIZE - 1), (byte) => bits(byte, 8)).join('') +
    bits(secret[SECRET_SIZE - 1], 6);
  const extraBits = bits((features << DATE_BITS) | step, NUM_WORDS - 1);
  const words = [0];
  for (let i = 0; i < NUM_WORDS - 1; i++) {
    words.push(parseInt(secretBits.slice(i * 10, i * 10 + 10) + extraBits[i], 2));
  }
  words[0] = polyEval(words);
  return words;
}

/**
 * @param {number[]} words
 * @returns {{
 *   secret: Uint8Array,
 *   features: number,
 *   step: number,
 * }}
 */
function fromWords(words) {
  const wordBits = words.slice(1).map((word) => bits(word, 11));
  const secretBits = wordBits.map((word) => word.slice(0, 10)).join('');
  const extra = parseInt(wordBits.map((word) => word[10]).join(''), 2);
  const secret = Uint8Array.from({ length: SECRET_SIZE }, (_, i) => parseInt(secretBits.slice(i * 8, i * 8 + 8), 2));
  return {
    secret,
    features: extra >> DATE_BITS,
    step: extra & DATE_MASK,
  };
}

/**
 * @param {string[]} wordlist
 * @param {string} word
 * @returns {number} -1 when no word matches
 */
function findWord(wordlist, word) {
  return word.length >= NUM_CHARS_PREFIX ? wordlist.findIndex((w) => w.startsWith(word)) : wordlist.indexOf(word);
}

/**
 * @param {number} features
 * @param {number} allowedFeatures
 */
function checkFeatures(features, allowedFeatures) {
  if (features & ~(allowedFeatures | ENCRYPTED_MASK)) {
    throw new PolyseedError('UNSUPPORTED_FEATURES');
  }
}

/**
 * @param {number} value
 * @param {number} max
 * @param {string} title
 */
function amax(value, max, title) {
  anumber(value, title);
  if (value > max) {
    throw new RangeError(`"${title}" expected integer <= ${max}, got ${value}`);
  }
}

/** @param {string[]} wordlist */
function awordlist(wordlist) {
  if (!Array.isArray(wordlist) || wordlist.length !== WORDLIST_SIZE || wordlist.some((w) => typeof w !== 'string')) {
    throw new TypeError(`wordlist: expected array of ${WORDLIST_SIZE} strings`);
  }
}

/**
 * @template T
 * @param {(...args: Parameters<typeof pbkdf2>) => T} kdf
 * @param {string} password
 * @returns {T}
 */
const deriveMask = (kdf, password) =>
  kdf(sha256, password.normalize('NFKD'), MASK_SALT, { c: KDF_ITERATIONS, dkLen: 32 });

/**
 * @param {number} step - the number of TIME_STEP intervals after EPOCH
 * @returns {number} Unix time in seconds
 */
const toTime = (step) => EPOCH + step * TIME_STEP;

/**
 * @param {number} time - Unix time in seconds
 * @returns {number} the number of TIME_STEP intervals after EPOCH
 */
const toStep = (time) => (time - EPOCH) / TIME_STEP;

/**
 * @typedef {object} Polyseed
 * @property {Uint8Array} secret - 19 bytes
 * @property {number} features - the user features and the encrypted bit
 * @property {number} birthday - Unix time in seconds
 */

/**
 * @typedef {object} KeyOptions
 * @property {number} [coin]
 * @property {number} [keySize] - in bytes
 */

/** @param {Polyseed} polyseed */
function apolyseed(polyseed) {
  const {
    secret,
    features,
    birthday,
  } = polyseed;
  abytes(secret, SECRET_SIZE, 'secret');
  if (secret[SECRET_SIZE - 1] & ~SECRET_LAST_BYTE_MASK) {
    throw new RangeError(`"secret" expected the last byte <= ${SECRET_LAST_BYTE_MASK}, got ${secret[SECRET_SIZE - 1]}`);
  }
  amax(features, FEATURE_MASK, 'features');
  if (features & ~(USER_FEATURES_MASK | ENCRYPTED_MASK)) {
    throw new RangeError(`"features" expected only bits ${USER_FEATURES_MASK | ENCRYPTED_MASK}, got ${features}`);
  }
  anumber(birthday, 'birthday');
  const step = toStep(birthday);
  if (!Number.isInteger(step) || step < 0 || step > DATE_MASK) {
    throw new RangeError(`"birthday" expected EPOCH + n * TIME_STEP with n <= ${DATE_MASK}, got ${birthday}`);
  }
}

/**
 * @param {object} [options]
 * @param {number} [options.features] - 3 bits of user features
 * @returns {Polyseed}
 */
export function createPolyseed({ features = 0 } = {}) {
  amax(features, USER_FEATURES_MASK, 'features');
  const secret = randomBytes(SECRET_SIZE);
  secret[SECRET_SIZE - 1] &= SECRET_LAST_BYTE_MASK;
  const time = Math.floor(Date.now() / 1000);
  const step = time < EPOCH ? 0 : Math.floor((time - EPOCH) / TIME_STEP) & DATE_MASK;
  return {
    secret,
    features,
    birthday: toTime(step),
  };
}

/**
 * @param {string} mnemonic - words as the user typed them
 * @param {string[]} wordlist
 * @param {object} [options]
 * @param {number} [options.coin]
 * @param {number} [options.allowedFeatures]
 * @returns {Polyseed}
 * @throws {PolyseedError}
 */
export function mnemonicToPolyseed(mnemonic, wordlist, { coin = COIN.MONERO, allowedFeatures = 0 } = {}) {
  awordlist(wordlist);
  amax(coin, MAX_COIN, 'coin');
  amax(allowedFeatures, USER_FEATURES_MASK, 'allowedFeatures');
  const input = mnemonic.normalize('NFKD').trim().toLowerCase().split(/\s+/);
  if (input.length !== NUM_WORDS) {
    throw new PolyseedError('NUM_WORDS');
  }
  const words = input.map((word) => {
    const index = findWord(wordlist, word);
    if (index < 0) {
      throw new PolyseedError('UNKNOWN_WORD');
    }
    return index;
  });
  words[1] ^= coin;
  if (polyEval(words) !== 0) {
    throw new PolyseedError('CHECKSUM');
  }
  const {
    secret,
    features,
    step,
  } = fromWords(words);
  checkFeatures(features, allowedFeatures);
  return {
    secret,
    features,
    birthday: toTime(step),
  };
}

/**
 * @param {Polyseed} polyseed
 * @param {string[]} wordlist
 * @param {object} [options]
 * @param {number} [options.coin]
 * @returns {string} 16 words
 */
export function polyseedToMnemonic(polyseed, wordlist, { coin = COIN.MONERO } = {}) {
  apolyseed(polyseed);
  awordlist(wordlist);
  amax(coin, MAX_COIN, 'coin');
  const words = toWords(polyseed.secret, polyseed.features, toStep(polyseed.birthday));
  words[1] ^= coin;
  return words.map((index) => wordlist[index]).join(' ');
}

/**
 * @param {Uint8Array} bytes - 32 bytes from polyseedToBytes
 * @param {object} [options]
 * @param {number} [options.allowedFeatures]
 * @returns {Polyseed}
 * @throws {PolyseedError}
 */
export function bytesToPolyseed(bytes, { allowedFeatures = 0 } = {}) {
  abytes(bytes, STORAGE_SIZE, 'bytes');
  amax(allowedFeatures, USER_FEATURES_MASK, 'allowedFeatures');
  const view = createView(bytes);
  const packed = view.getUint16(8, true);
  const features = packed >> DATE_BITS;
  const step = packed & DATE_MASK;
  const footer = view.getUint16(30, true);
  const secret = new Uint8Array(bytes.subarray(10, 10 + SECRET_SIZE));
  if (
    STORAGE_HEADER.some((byte, i) => bytes[i] !== byte) ||
    features > FEATURE_MASK ||
    secret[SECRET_SIZE - 1] & ~SECRET_LAST_BYTE_MASK ||
    bytes[29] !== STORAGE_EXTRA_BYTE ||
    (footer & ~CHECKSUM_MASK) !== STORAGE_FOOTER
  ) {
    throw new PolyseedError('INVALID_FORMAT');
  }
  if (toWords(secret, features, step)[0] !== (footer & CHECKSUM_MASK)) {
    throw new PolyseedError('CHECKSUM');
  }
  checkFeatures(features, allowedFeatures);
  return {
    secret,
    features,
    birthday: toTime(step),
  };
}

/**
 * @param {Polyseed} polyseed
 * @returns {Uint8Array} 32 bytes
 */
export function polyseedToBytes(polyseed) {
  apolyseed(polyseed);
  const { secret, features } = polyseed;
  const step = toStep(polyseed.birthday);
  const bytes = new Uint8Array(STORAGE_SIZE);
  const view = createView(bytes);
  bytes.set(STORAGE_HEADER);
  view.setUint16(8, (features << DATE_BITS) | step, true);
  bytes.set(secret, 10);
  bytes[29] = STORAGE_EXTRA_BYTE;
  view.setUint16(30, STORAGE_FOOTER | toWords(secret, features, step)[0], true);
  return bytes;
}

/**
 * @param {Polyseed} polyseed
 * @returns {boolean}
 */
export function isEncrypted(polyseed) {
  apolyseed(polyseed);
  return (polyseed.features & ENCRYPTED_MASK) !== 0;
}

/**
 * @param {Polyseed} polyseed
 * @param {boolean} expected
 */
function assertEncrypted(polyseed, expected) {
  if (isEncrypted(polyseed) !== expected) {
    throw new PolyseedError(expected ? 'NOT_ENCRYPTED' : 'ENCRYPTED');
  }
}

/**
 * @template T
 * @param {(...args: Parameters<typeof pbkdf2>) => T} kdf
 * @param {Polyseed} polyseed
 * @param {KeyOptions} [options]
 * @returns {T}
 */
function deriveKeyWith(kdf, polyseed, { coin = COIN.MONERO, keySize = 32 } = {}) {
  amax(coin, MAX_COIN, 'coin');
  assertEncrypted(polyseed, false);
  const password = new Uint8Array(32);
  password.set(polyseed.secret);
  const salt = new Uint8Array(32);
  salt.set(KEY_SALT_PREFIX);
  const view = createView(salt);
  view.setUint32(16, coin, true);
  view.setUint32(20, toStep(polyseed.birthday), true);
  view.setUint32(24, polyseed.features, true);
  return kdf(sha256, password, salt, { c: KDF_ITERATIONS, dkLen: keySize });
}

/**
 * @param {Polyseed} polyseed
 * @param {KeyOptions} [options]
 * @returns {Promise<Uint8Array>}
 */
export async function deriveKey(polyseed, options) {
  return deriveKeyWith(pbkdf2Async, polyseed, options);
}

/**
 * @param {Polyseed} polyseed
 * @param {KeyOptions} [options]
 * @returns {Uint8Array}
 */
export function deriveKeySync(polyseed, options) {
  return deriveKeyWith(pbkdf2, polyseed, options);
}

/**
 * @param {Polyseed} polyseed
 * @param {Uint8Array} mask
 * @returns {Polyseed}
 */
function applyMask(polyseed, mask) {
  const secret = polyseed.secret.map((byte, i) => byte ^ mask[i]);
  secret[SECRET_SIZE - 1] &= SECRET_LAST_BYTE_MASK;
  return {
    secret,
    features: polyseed.features ^ ENCRYPTED_MASK,
    birthday: polyseed.birthday,
  };
}

/**
 * @param {Polyseed} polyseed
 * @param {string} password
 * @returns {Promise<Polyseed>}
 */
export async function encryptPolyseed(polyseed, password) {
  assertEncrypted(polyseed, false);
  return applyMask(polyseed, await deriveMask(pbkdf2Async, password));
}

/**
 * @param {Polyseed} polyseed
 * @param {string} password
 * @returns {Polyseed}
 */
export function encryptPolyseedSync(polyseed, password) {
  assertEncrypted(polyseed, false);
  return applyMask(polyseed, deriveMask(pbkdf2, password));
}

/**
 * A wrong password is not detected. The result is a different valid polyseed.
 * @param {Polyseed} polyseed
 * @param {string} password
 * @returns {Promise<Polyseed>}
 */
export async function decryptPolyseed(polyseed, password) {
  assertEncrypted(polyseed, true);
  return applyMask(polyseed, await deriveMask(pbkdf2Async, password));
}

/**
 * @param {Polyseed} polyseed
 * @param {string} password
 * @returns {Polyseed}
 */
export function decryptPolyseedSync(polyseed, password) {
  assertEncrypted(polyseed, true);
  return applyMask(polyseed, deriveMask(pbkdf2, password));
}
