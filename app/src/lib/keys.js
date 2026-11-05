import { HDKey } from '@scure/bip32';
import { ed25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { wallet } from 'monerolib';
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
 * @param {WalletSecret} secret
 * @returns {Promise<import('monerolib').wallet.WalletKeys>} full
 */
export async function keysFromSecret(secret) {
  const seed = await rootSeed(secret);
  return wallet.keysFromSeed(HDKey.fromMasterSeed(seed).derive(secret.path).privateKey);
}

/**
 * What the mnemonic itself gives, before the path. For BIP39 it is the seed with an empty passphrase.
 * @param {WalletSecret} secret
 * @returns {Promise<Uint8Array>}
 */
function rootSeed(secret) {
  return mnemonicToSeed(secret.mnemonic);
}

/**
 * The id of the account: the same mnemonic gives the same id, and the id does not give the address or
 * the keys. It comes from the root of the mnemonic and not from the keys, so a change of the path keeps it.
 * @param {WalletSecret} secret
 * @returns {Promise<string>} hex
 */
export async function walletId(secret) {
  const storageSeed = hkdf(sha256, await rootSeed(secret), undefined, utf8.decode('mon3ro/storage-key/v1'), 32);
  return hex.encode(ed25519.getPublicKey(storageSeed));
}

/**
 * The key of the saved settings. It comes from the root of the mnemonic, so a change of the path keeps
 * the settings.
 * @param {WalletSecret} secret
 * @returns {Promise<Uint8Array>} 32 bytes
 */
export async function settingsKeyFromSecret(secret) {
  return hkdf(sha256, await rootSeed(secret), undefined, utf8.decode('mon3ro/settings-key/v1'), 32);
}
