// IndexedDB keeps bytes as they are, so the record keeps them without an encoding.

import canonicalize from 'canonicalize';
import { randomBytes } from '@noble/hashes/utils.js';
import { utf8 } from '@scure/base';

import * as passkey from './passkey.js';
import { walletId } from './keys.js';
import {
  deriveKey,
  seal,
  unseal,
} from './seal.js';

const WALLETS = 'wallets';

/**
 * Only secret is encrypted. The rest is not secret: the id does not give the address or the keys.
 * @typedef {object} WalletRecord
 * @property {string} id - from walletId
 * @property {number} version
 * @property {number} createdAt - ms
 * @property {Uint8Array<ArrayBuffer>} credentialId - of the passkey
 * @property {Uint8Array<ArrayBuffer>} prfSalt
 * @property {Uint8Array} secret - the sealed WalletSecret
 */

/** @type {IDBDatabase} */
let db;

/**
 * @param {IDBRequest} req
 * @returns {Promise<any>} the result of the request
 */
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * @returns {Promise<void>}
 */
export function init() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('mon3ro', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(WALLETS, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      db = req.result;
      // A tab with a newer version of the app upgrades the database. This tab must close it, and then
      // it loads the new version.
      db.onversionchange = () => {
        db.close();
        location.reload();
      };
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

/**
 * @param {IDBTransactionMode} mode
 * @returns {IDBObjectStore}
 */
function store(mode) {
  return db.transaction(WALLETS, mode).objectStore(WALLETS);
}

/**
 * The AAD binds the ciphertext to its record: the secret of one record does not open as another.
 * @param {Omit<WalletRecord, 'secret'>} record
 * @returns {string}
 */
function aad(record) {
  return `${record.id}:${record.version}`;
}

/** @returns {Promise<string[]>} the ids of the saved wallets */
export async function list() {
  return request(store('readonly').getAllKeys());
}

/**
 * @param {string} id
 * @returns {Promise<WalletRecord>}
 */
async function get(id) {
  return request(store('readonly').get(id));
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @returns {Promise<{
 *   record: WalletRecord,
 *   key: Uint8Array,
 *   secret: import('./keys.js').WalletSecret,
 * }>}
 */
async function read(id) {
  const record = await get(id);
  const key = deriveKey(await passkey.evaluate(record.credentialId, record.prfSalt));
  return {
    record,
    key,
    secret: JSON.parse(utf8.encode(unseal(key, aad(record), record.secret))),
  };
}

/**
 * @param {Omit<WalletRecord, 'secret'>} record
 * @param {Uint8Array} key
 * @param {import('./keys.js').WalletSecret} secret
 */
async function write(record, key, secret) {
  const sealed = {
    ...record,
    secret: seal(key, aad(record), utf8.decode(canonicalize(secret))),
  };
  await request(store('readwrite').put(sealed));
}

/**
 * Makes a passkey and saves the secret under it.
 * @param {import('./keys.js').WalletSecret} secret
 */
export async function create(secret) {
  const prfSalt = randomBytes(32);
  // A browser shows the passkey only soon after the click. The id takes milliseconds, so it can come first.
  const id = await walletId(secret);
  const { credentialId, prf } = await passkey.register(prfSalt, id);
  await write({
    id,
    version: 1,
    createdAt: Date.now(),
    credentialId,
    prfSalt,
  }, deriveKey(prf), secret);
  // Without this the browser can delete the data when the disk is full. The browser decides, and
  // Firefox asks the user.
  navigator.storage.persist();
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @returns {Promise<import('./keys.js').WalletSecret>}
 */
export async function load(id) {
  const { secret } = await read(id);
  return secret;
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @param {Partial<import('./keys.js').WalletSecret>} changes
 */
export async function save(id, changes) {
  const {
    record,
    key,
    secret,
  } = await read(id);
  await write(record, key, { ...secret, ...changes });
}

/** @param {string} id */
export async function remove(id) {
  const record = await get(id);
  await request(store('readwrite').delete(id));
  await passkey.forget(record.credentialId);
}
