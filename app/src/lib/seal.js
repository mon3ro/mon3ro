import { gcm } from '@noble/ciphers/aes.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { managedNonce } from '@noble/ciphers/utils.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8 } from '@scure/base';

const INFO = utf8.decode('mon3ro/wallet-secret/v1');

/**
 * The PRF output is already a uniform 32-byte secret, so HKDF only binds the key to its purpose.
 * @param {Uint8Array} prf
 * @returns {Uint8Array} 32 bytes
 */
export function deriveKey(prf) {
  return hkdf(sha256, prf, undefined, INFO, 32);
}

/**
 * @param {Uint8Array} key
 * @param {string} aad
 * @param {Uint8Array} plaintext
 * @returns {Uint8Array} the random 12-byte nonce, the ciphertext and the tag
 */
export function seal(key, aad, plaintext) {
  return managedNonce(gcm)(key, utf8.decode(aad)).encrypt(plaintext);
}

/**
 * @param {Uint8Array} key
 * @param {string} aad
 * @param {Uint8Array} data - from seal
 * @returns {Uint8Array} the plaintext
 * @throws {Error} when the key, the AAD or the data is not the one of seal
 */
export function unseal(key, aad, data) {
  return managedNonce(gcm)(key, utf8.decode(aad)).decrypt(data);
}
