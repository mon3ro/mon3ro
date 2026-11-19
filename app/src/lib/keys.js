import { HDKey } from '@scure/bip32';
import { ed25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { hex, utf8 } from '@scure/base';
import { mnemonicToSeed, validateMnemonic } from '@scure/bip39';

import { wordlist as legacyWordlist } from './mnemonic/legacy-english.js';
import {
  LegacySeedError,
  bytesToMnemonic,
  mnemonicToBytes,
} from './mnemonic/legacy.js';
import {
  PolyseedError,
  createPolyseed,
  deriveKey,
  isEncrypted,
  mnemonicToPolyseed,
  polyseedToMnemonic,
} from './mnemonic/polyseed.js';

// The path of Coin Wallet: its mnemonic opens the same wallet here.
export const DEFAULT_PATH = "m/44'/128'/0'";

/**
 * @typedef {object} Bip39Secret
 * @property {'bip39'} type
 * @property {string} mnemonic - from normalizeMnemonic
 * @property {string} path - bip39 derivation path
 */

/**
 * @typedef {object} PolyseedSecret
 * @property {'polyseed'} type
 * @property {string} mnemonic - from polyseedToMnemonic
 */

/**
 * @typedef {object} LegacySecret
 * @property {'legacy'} type
 * @property {string} mnemonic - from bytesToMnemonic
 */

/**
 * This object is what we save.
 * @typedef {Bip39Secret | PolyseedSecret | LegacySecret} WalletSecret
 */

/** @typedef {'wordCount' | 'phrase' | 'encrypted'} MnemonicErrorCode */

/**
 * @typedef {object} ParsedMnemonic
 * @property {WalletSecret} secret
 * @property {number | null} birthday - Unix time in seconds, null for BIP39 and legacy
 */

/**
 * @param {string} text - words as the user typed them
 * @returns {string}
 */
function normalizeMnemonic(text) {
  return text.normalize('NFKD').trim().toLowerCase().split(/\s+/).join(' ');
}

/**
 * HDKey derive takes at most 255 levels and indexes below 2^31. Leading zeros are not taken, so the saved
 * path stays canonical.
 * @param {string} text - as the user typed it
 * @returns {boolean}
 */
export function isDerivationPath(text) {
  const path = text.trim();
  const indexes = path.split('/').slice(1);
  return /^m(\/(0|[1-9]\d*)'?)*$/.test(path) &&
    indexes.length <= 255 &&
    indexes.every((index) => parseInt(index, 10) < 2 ** 31);
}

/**
 * @param {import('./mnemonic/polyseed.js').Polyseed} polyseed
 * @returns {ParsedMnemonic}
 */
function polyseedMnemonic(polyseed) {
  return {
    secret: {
      type: 'polyseed',
      mnemonic: polyseedToMnemonic(polyseed, wordlist),
    },
    birthday: polyseed.birthday,
  };
}

/**
 * @param {string} mnemonic - 24 or 25 words from normalizeMnemonic
 * @returns {ParsedMnemonic | {error: MnemonicErrorCode}}
 */
function legacyMnemonic(mnemonic) {
  try {
    const bytes = mnemonicToBytes(mnemonic, legacyWordlist);
    return {
      secret: {
        type: 'legacy',
        mnemonic: bytesToMnemonic(bytes, legacyWordlist),
      },
      birthday: null,
    };
  } catch (err) {
    if (err instanceof LegacySeedError) {
      return { error: 'phrase' };
    }
    throw err;
  }
}

/** @returns {ParsedMnemonic} */
export function generateMnemonic() {
  return polyseedMnemonic(createPolyseed());
}

/**
 * The number of words gives the type: a polyseed has 16 words, a legacy phrase has 25 words, BIP39 has 12 to
 * 24 words in steps of 3. A legacy phrase without the checksum word has 24 words too. BIP39 goes first,
 * because the legacy phrase of 24 words has no checksum.
 * @param {string} text - words as the user typed them
 * @returns {ParsedMnemonic | {error: MnemonicErrorCode}}
 */
export function parseMnemonic(text) {
  const mnemonic = normalizeMnemonic(text);
  const words = mnemonic.split(' ').length;
  if (words === 16) {
    try {
      const polyseed = mnemonicToPolyseed(mnemonic, wordlist);
      return isEncrypted(polyseed)
        ? { error: 'encrypted' }
        : polyseedMnemonic(polyseed);
    } catch (err) {
      if (err instanceof PolyseedError) {
        return { error: 'phrase' };
      }
      throw err;
    }
  }
  if (words === 25) {
    return legacyMnemonic(mnemonic);
  }
  if (![12, 15, 18, 21, 24].includes(words)) {
    return { error: 'wordCount' };
  }
  if (!validateMnemonic(mnemonic, wordlist)) {
    return words === 24 ? legacyMnemonic(mnemonic) : { error: 'phrase' };
  }
  return {
    secret: {
      type: 'bip39',
      mnemonic,
      path: DEFAULT_PATH,
    },
    birthday: null,
  };
}

/**
 * The seed of the Monero keys. For BIP39 it is the key at the path of the BIP39 seed. For polyseed it is
 * the key of polyseed_keygen for Monero: Feather and Cake Wallet open the same wallet with it. For a legacy
 * phrase it is the decoded words, as in Monero.
 * @param {WalletSecret} secret
 * @returns {Promise<Uint8Array>} 32 bytes
 */
export async function seedFromSecret(secret) {
  if (secret.type === 'polyseed') {
    return deriveKey(mnemonicToPolyseed(secret.mnemonic, wordlist));
  }
  if (secret.type === 'legacy') {
    return mnemonicToBytes(secret.mnemonic, legacyWordlist);
  }
  return HDKey.fromMasterSeed(await mnemonicToSeed(secret.mnemonic)).derive(secret.path).privateKey;
}

/**
 * The id of the account: the same seed gives the same id, and the id does not give the address or the keys.
 * @param {Uint8Array} seed
 * @returns {string} hex
 */
export function walletIdFromSeed(seed) {
  const storageSeed = hkdf(sha256, seed, undefined, utf8.decode('mon3ro/storage-key/v1'), 32);
  return hex.encode(ed25519.getPublicKey(storageSeed));
}

/**
 * @param {Uint8Array} seed
 * @returns {Uint8Array} 32 bytes
 */
export function settingsKeyFromSeed(seed) {
  return hkdf(sha256, seed, undefined, utf8.decode('mon3ro/settings-key/v1'), 32);
}
