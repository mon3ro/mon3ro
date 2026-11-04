import canonicalize from 'canonicalize';
import { randomBytes } from '@noble/hashes/utils.js';
import { utf8 } from '@scure/base';

import * as passkey from './passkey.js';
import { StorageError } from './errors.js';
import {
  deriveKey,
  seal,
  unseal,
} from './seal.js';
import { settingsKey, walletId } from './keys.js';

/**
 * @typedef {object} WalletRecord
 * @property {string} id - from walletId
 * @property {number} version
 * @property {number} createdAt - ms
 * @property {Uint8Array<ArrayBuffer>} credentialId
 * @property {Uint8Array<ArrayBuffer>} prfSalt
 * @property {Uint8Array} secret - the sealed WalletSecret
 */

/**
 * @typedef {object} Settings
 * @property {string} currency - fiat, one of price.CURRENCIES
 * @property {number} height - the block where the scan of the wallet starts
 */

/** @type {IDBDatabase} */
let db;

/**
 * @param {IDBRequest} req
 * @returns {Promise<any>}
 */
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new StorageError(req.error));
  });
}

/**
 * @param {IDBObjectStore} store
 * @param {string} id
 * @returns {Promise<any>}
 * @throws {StorageError} when the store has no record with this id
 */
async function read(store, id) {
  const record = await request(store.get(id));
  if (!record) {
    throw new StorageError(`${store.name} has no ${id}`);
  }
  return record;
}

/**
 * @param {IDBTransaction} tx
 * @returns {Promise<void>}
 */
function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(new StorageError(tx.error));
  });
}

/**
 * @param {string} id
 * @param {'wallets' | 'settings'} store
 * @returns {string}
 */
function aad(id, store) {
  return `${id}:${store}`;
}

/**
 * @param {Uint8Array} key
 * @param {string} aad
 * @param {object} value
 * @returns {Uint8Array}
 */
function sealJson(key, aad, value) {
  return seal(key, aad, utf8.decode(canonicalize(value)));
}

/**
 * @param {Uint8Array} key
 * @param {string} aad
 * @param {Uint8Array} data - from sealJson
 * @returns {any}
 */
function unsealJson(key, aad, data) {
  try {
    return JSON.parse(utf8.encode(unseal(key, aad, data)));
  } catch (err) {
    throw new StorageError(err);
  }
}

/**
 * @returns {Promise<void>}
 */
export function init() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('mon3ro', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('wallets', { keyPath: 'id' });
      req.result.createObjectStore('settings', { keyPath: 'id' });
    };
    req.onsuccess = () => {
      db = req.result;
      // A tab with a newer version of the app upgrades the database.
      // This tab must close it, and then it loads the new version.
      db.onversionchange = () => {
        db.close();
        location.reload();
      };
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

/** @returns {Promise<string[]>} the ids of the saved wallets */
export async function list() {
  return request(db.transaction('wallets').objectStore('wallets').getAllKeys());
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @returns {Promise<{ record: WalletRecord, key: Uint8Array }>}
 */
async function unlock(id) {
  const record = await read(db.transaction('wallets').objectStore('wallets'), id);
  return {
    record,
    key: deriveKey(await passkey.evaluate(record.credentialId, record.prfSalt)),
  };
}

/**
 * Makes a passkey and saves the secret under it.
 * @param {import('./keys.js').WalletSecret} secret
 * @param {Settings} settings
 * @returns {Promise<string>} the id
 */
export async function create(secret, settings) {
  const prfSalt = randomBytes(32);
  // A browser shows the passkey only soon after the click. The id takes milliseconds, so it can come first.
  const id = await walletId(secret);
  const { credentialId, prf } = await passkey.register(prfSalt, id);
  try {
    const sealedSecret = sealJson(deriveKey(prf), aad(id, 'wallets'), secret);
    const sealedSettings = sealJson(await settingsKey(secret), aad(id, 'settings'), settings);
    const tx = db.transaction(['wallets', 'settings'], 'readwrite');
    tx.objectStore('wallets').add({
      id,
      version: 1,
      createdAt: Date.now(),
      credentialId,
      prfSalt,
      secret: sealedSecret,
    });
    tx.objectStore('settings').add({
      id,
      settings: sealedSettings,
    });
    await done(tx);
  } catch (err) {
    await passkey.forget(credentialId);
    throw err;
  }
  // Without this the browser can delete the data when the disk is full. The browser decides, and
  // Firefox asks the user.
  navigator.storage.persist();
  return id;
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @returns {Promise<import('./keys.js').WalletSecret>}
 */
export async function readSecret(id) {
  const { record, key } = await unlock(id);
  return unsealJson(key, aad(id, 'wallets'), record.secret);
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @param {import('./keys.js').WalletSecret} secret
 * @returns {Promise<void>}
 */
export async function updateSecret(id, secret) {
  const { record, key } = await unlock(id);
  const tx = db.transaction('wallets', 'readwrite');
  tx.objectStore('wallets').put({
    ...record,
    secret: sealJson(key, aad(id, 'wallets'), secret),
  });
  await done(tx);
}

/**
 * @param {string} id
 * @param {Uint8Array} key - from settingsKey
 * @returns {Promise<Settings>}
 */
export async function readSettings(id, key) {
  const record = await read(db.transaction('settings').objectStore('settings'), id);
  return unsealJson(key, aad(id, 'settings'), record.settings);
}

/**
 * The read and the write are one transaction, so two changes cannot lose each other. Do not wait for other
 * work between them: the transaction then ends.
 * @param {string} id
 * @param {Uint8Array} key - from settingsKey
 * @param {Partial<Settings>} changes
 * @returns {Promise<Settings>}
 */
export async function updateSettings(id, key, changes) {
  const tx = db.transaction('settings', 'readwrite');
  const store = tx.objectStore('settings');
  const record = await read(store, id);
  const settings = {
    ...unsealJson(key, aad(id, 'settings'), record.settings),
    ...changes,
  };
  store.put({
    id,
    settings: sealJson(key, aad(id, 'settings'), settings),
  });
  await done(tx);
  return settings;
}

/**
 * A wallet that another tab removed counts as removed.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function remove(id) {
  const tx = db.transaction(['wallets', 'settings'], 'readwrite');
  const wallets = tx.objectStore('wallets');
  const record = await request(wallets.get(id));
  wallets.delete(id);
  tx.objectStore('settings').delete(id);
  await done(tx);
  if (record) {
    await passkey.forget(record.credentialId);
  }
}
