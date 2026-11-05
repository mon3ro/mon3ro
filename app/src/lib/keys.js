import { HDKey } from '@scure/bip32';
import { ed25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import {
  generateMnemonic as generate,
  mnemonicToSeed,
  validateMnemonic,
} from '@scure/bip39';
import { hex, utf8 } from '@scure/base';

// The path of Coin Wallet: its mnemonic opens the same wallet here.
export const DEFAULT_PATH = "m/44'/128'/0'";

/**
 * This object is what we save.
 * @typedef {object} WalletSecret
 * @property {'bip39'} type
 * @property {string} mnemonic - from normalizeMnemonic
 * @property {string} path - bip39 derivation path
 */

/**
 * @param {string} text - words as the user typed them
 * @returns {string}
 */
export function normalizeMnemonic(text) {
  return text.trim().toLowerCase().split(/\s+/).join(' ');
}

/** @returns {string} 12 words */
export function generateMnemonic() {
  return generate(wordlist, 128);
}

/**
 * @param {string} mnemonic - from normalizeMnemonic
 * @returns {boolean}
 */
export function isValidMnemonic(mnemonic) {
  return validateMnemonic(mnemonic, wordlist);
}

/**
 * The seed of the Monero keys. For BIP39 it is the key at the path of the BIP39 seed.
 * @param {WalletSecret} secret
 * @returns {Promise<Uint8Array>} 32 bytes
 */
export async function seedFromSecret(secret) {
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
