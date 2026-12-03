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

/**
 * @typedef {object} WalletRecord
 * @property {string} id - from walletIdFromSeed
 * @property {number} version
 * @property {number} createdAt - ms
 * @property {string} [name] - missing in old records
 * @property {Uint8Array<ArrayBuffer>} credentialId
 * @property {Uint8Array<ArrayBuffer>} userId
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
    req.onerror = () => reject(new StorageError('access', { cause: req.error }));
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
    throw new StorageError('access', { cause: `${store.name} has no record` });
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
    tx.onabort = () => reject(new StorageError('access', { cause: tx.error }));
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
    throw new StorageError('access', { cause: err });
  }
}

/**
 * @returns {Promise<void>}
 * @throws {StorageError}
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
      resolve(undefined);
    };
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    throw new StorageError('open', { cause: err });
  });
}

/** @returns {Promise<{ id: string, name?: string }[]>} the saved wallets, the oldest first */
export async function list() {
  const records = await request(db.transaction('wallets').objectStore('wallets').getAll());
  return records
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(({ id, name }) => ({ id, name }));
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
 * @param {string} id - from walletIdFromSeed
 * @param {string} name - the own name or the default name
 * @param {import('./keys.js').WalletSecret} secret
 * @param {Uint8Array} settingsKey - from settingsKeyFromSeed
 * @param {Settings} settings
 * @returns {Promise<void>}
 */
export async function create(id, name, secret, settingsKey, settings) {
  const prfSalt = randomBytes(32);
  const {
    credentialId,
    userId,
    prf,
  } = await passkey.register(prfSalt, name);
  try {
    const sealedSecret = sealJson(deriveKey(prf), aad(id, 'wallets'), secret);
    const sealedSettings = sealJson(settingsKey, aad(id, 'settings'), settings);
    const tx = db.transaction(['wallets', 'settings'], 'readwrite');
    tx.objectStore('wallets').add({
      id,
      version: 1,
      createdAt: Date.now(),
      name,
      credentialId,
      userId,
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
}

/**
 * @param {string} id
 * @param {string} name - the own name or the default name
 * @returns {Promise<void>}
 */
export async function rename(id, name) {
  const tx = db.transaction('wallets', 'readwrite');
  const store = tx.objectStore('wallets');
  const record = await read(store, id);
  store.put({ ...record, name });
  await done(tx);
  await passkey.rename(record.userId, name);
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
 * @param {string} id
 * @param {Uint8Array} settingsKey - from settingsKeyFromSeed
 * @returns {Promise<Settings>}
 */
export async function readSettings(id, settingsKey) {
  const record = await read(db.transaction('settings').objectStore('settings'), id);
  return unsealJson(settingsKey, aad(id, 'settings'), record.settings);
}

/**
 * The read and the write are one transaction, so two changes cannot lose each other. Do not wait for other
 * work between them: the transaction then ends.
 * @param {string} id
 * @param {Uint8Array} settingsKey - from settingsKeyFromSeed
 * @param {Partial<Settings>} changes
 * @returns {Promise<Settings>}
 */
export async function updateSettings(id, settingsKey, changes) {
  const tx = db.transaction('settings', 'readwrite');
  const store = tx.objectStore('settings');
  const record = await read(store, id);
  const settings = {
    ...unsealJson(settingsKey, aad(id, 'settings'), record.settings),
    ...changes,
  };
  store.put({
    id,
    settings: sealJson(settingsKey, aad(id, 'settings'), settings),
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
