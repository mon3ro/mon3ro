import { HDKey } from '@scure/bip32';
import { ed25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { hex, utf8 } from '@scure/base';
import { mnemonicToSeed, validateMnemonic } from '@scure/bip39';

import { Polyseed, PolyseedError } from './mnemonic/polyseed.js';

// The path of Coin Wallet: its mnemonic opens the same wallet here.
const DEFAULT_PATH = "m/44'/128'/0'";

/**
 * @typedef {object} Bip39Secret
 * @property {'bip39'} type
 * @property {string} mnemonic - from normalizeMnemonic
 * @property {string} path - bip39 derivation path
 */

/**
 * @typedef {object} PolyseedSecret
 * @property {'polyseed'} type
 * @property {string} mnemonic - from Polyseed toMnemonic
 */

/**
 * This object is what we save.
 * @typedef {Bip39Secret | PolyseedSecret} WalletSecret
 */

/** @typedef {'phrase' | 'encrypted'} MnemonicErrorCode */

/**
 * @typedef {object} ParsedMnemonic
 * @property {WalletSecret} secret
 * @property {number | null} birthday - Unix time in seconds, null for BIP39
 */

/**
 * @param {string} text - words as the user typed them
 * @returns {string}
 */
export function normalizeMnemonic(text) {
  return text.trim().toLowerCase().split(/\s+/).join(' ');
}

/**
 * @param {Polyseed} seed
 * @returns {ParsedMnemonic}
 */
function polyseedMnemonic(seed) {
  return {
    secret: {
      type: 'polyseed',
      mnemonic: seed.toMnemonic(wordlist),
    },
    birthday: seed.birthday,
  };
}

/** @returns {ParsedMnemonic} */
export function generateMnemonic() {
  return polyseedMnemonic(Polyseed.create());
}

/**
 * The number of words gives the type: a polyseed has 16 words, BIP39 has 12 to 24 words in steps of 3.
 * @param {string} text - words as the user typed them
 * @returns {ParsedMnemonic | {error: MnemonicErrorCode}}
 */
export function parseMnemonic(text) {
  const mnemonic = normalizeMnemonic(text);
  if (mnemonic.split(' ').length === 16) {
    /** @type {Polyseed} */
    let seed;
    try {
      seed = Polyseed.fromMnemonic(mnemonic, wordlist);
    } catch (err) {
      if (err instanceof PolyseedError) {
        return { error: 'phrase' };
      }
      throw err;
    }
    if (seed.encrypted) {
      return { error: 'encrypted' };
    }
    return polyseedMnemonic(seed);
  }
  if (!validateMnemonic(mnemonic, wordlist)) {
    return { error: 'phrase' };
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
 * the key of polyseed_keygen for Monero: Feather and Cake Wallet open the same wallet with it.
 * @param {WalletSecret} secret
 * @returns {Promise<Uint8Array>} 32 bytes
 */
export async function seedFromSecret(secret) {
  if (secret.type === 'polyseed') {
    return Polyseed.fromMnemonic(secret.mnemonic, wordlist).deriveKey();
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
