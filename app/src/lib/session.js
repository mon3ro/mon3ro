// The wallet that the screens show. It does not change until the page unloads.
//
// One load at a time (see Wallet): refresh does nothing while a load runs, and the screens disable
// sync and rescan by state.loading.
//
// One rate request at a time: a new request cancels the one in flight, so a late answer does not
// replace a newer one.

import { wallet as monero } from 'monerolib';
import { shallowReactive, shallowRef } from 'vue';

import * as price from './clients/price.js';
import * as send from './send.js';
import * as tabs from './tabs.js';
import * as vault from './vault.js';
import {
  HeightError,
  NameError,
  StorageError,
} from './errors.js';
import {
  Wallet,
  defaultWalletName,
  isHeight,
  isWalletName,
  nextBlockHeight,
} from './wallet.js';
import {
  seedFromSecret,
  settingsKeyFromSeed,
  walletIdFromSeed,
} from './keys.js';

/**
 * @typedef {import('./wallet.js').State & {
 *   id: string | null,
 *   name: string | null,
 *   address: string | null,
 *   subaddress: string | null,
 *   loading: boolean,
 *   settings: import('./vault.js').Settings | null,
 *   rate: import('./amount.js').Rate | null,
 * }} SessionState
 */

/**
 * Asks for the passkey.
 * @param {string} id
 * @returns {Promise<import('monerolib').wallet.WalletKeys>}
 */
async function fullKeys(id) {
  return monero.keysFromSeed(await seedFromSecret(await vault.readSecret(id)));
}

/**
 * @typedef {object} SavedWallet
 * @property {string} id
 * @property {string} name - the own name or the default name
 * @property {boolean} elsewhere - open in another tab
 */

/** @type {import('vue').ShallowRef<SavedWallet[]>} */
export const wallets = shallowRef([]);

/** @type {import('vue').ShallowRef<number>} - the next block of the chain */
export const nextHeight = shallowRef(0);

/** @type {SessionState} - of the open wallet */
export const state = shallowReactive({
  id: null,
  name: null,
  address: null,
  subaddress: null,
  snapshot: null,
  error: null,
  approvalNeeded: false,
  keysNeeded: false,
  loading: false,
  settings: null,
  rate: null,
});

/** @type {Wallet | null} - null until the sign-in */
let wallet = null;

/** @type {Uint8Array | null} - of the wallet: the settings change without the passkey */
let settingsKey = null;

/** The rate request in flight. */
let rateController = new AbortController();

function show() {
  Object.assign(state, wallet.status());
  state.loading = false;
  if (state.snapshot) {
    nextHeight.value = state.snapshot.chainHeight + 1;
  }
}

/**
 * Without a price the screens show no fiat.
 * @returns {Promise<void>}
 */
async function updateRate() {
  rateController.abort();
  rateController = new AbortController();
  const { signal } = rateController;
  const rate = await price.rate(state.settings.currency, signal).catch(() => null);
  if (!signal.aborted) {
    state.rate = rate;
  }
}

/**
 * @returns {Promise<void>}
 * @throws {import('./errors.js').StorageError}
 */
export async function init() {
  await vault.init();
  await loadWallets();
  nextHeight.value = await nextBlockHeight();
}

/** @returns {Promise<void>} */
export async function loadWallets() {
  const list = await vault.list();
  const elsewhere = await Promise.all(list.map(({ id }) => tabs.isOpenElsewhere(id)));
  wallets.value = list.map(({ id, name }, i) => ({
    id,
    name: name || defaultWalletName(id),
    elsewhere: elsewhere[i],
  }));
}

/**
 * @param {string} id
 * @returns {boolean}
 */
export function isOpenElsewhere(id) {
  return wallets.value.some((item) => item.id === id && item.elsewhere);
}

/**
 * Asks for a new passkey. The first load has the full keys: it gets all key images, so the wallet does not
 * ask for the passkey again. It goes on after the sign-in: state.loading shows it, its error goes to the state.
 * @param {import('./keys.js').WalletSecret} secret
 * @param {string} name - empty when the user gave none
 * @param {object} settings
 * @param {number} settings.height - the block where the scan of the wallet starts
 * @param {object} options
 * @param {boolean} options.isNew - created here, not restored: only the admin of the server sees it
 * @returns {Promise<void>}
 * @throws {StorageError} exists, with the id: the wallet is already in the list; the passkey is not asked
 * @throws {NameError} the passkey is not asked
 * @throws {HeightError} the passkey is not asked
 */
export async function create(secret, name, { height }, { isNew }) {
  if (!isWalletName(name)) {
    throw new NameError();
  }
  if (!isHeight(String(height))) {
    throw new HeightError();
  }
  // Before the passkey: after the save nothing may fail, so the keys come first too. It takes
  // milliseconds, and a browser shows the passkey only soon after the click.
  const seed = await seedFromSecret(secret);
  const id = walletIdFromSeed(seed);
  // Without this the passkey is made for nothing, and the save then fails.
  if (wallets.value.some((item) => item.id === id)) {
    throw new StorageError('exists', { id });
  }
  const keys = monero.keysFromSeed(seed);
  const settings = { currency: 'USD', height };
  settingsKey = settingsKeyFromSeed(seed);
  name ||= defaultWalletName(id);
  await vault.create(id, name, secret, settingsKey, settings);
  await tabs.take(id);
  wallet = new Wallet(id, keys, settings.height, isNew);
  Object.assign(state, {
    id,
    name,
    address: wallet.address,
    subaddress: wallet.subaddress,
    settings,
    loading: true,
  });
  updateRate();
  wallet.sync(keys).catch((error) => console.error(error)).then(show);
}

/**
 * Asks for the passkey. The first load has the full keys: it gets all key images, so the wallet does not
 * ask for the passkey again. It goes on after the sign-in: state.loading shows it, its error goes to the state.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function open(id) {
  const seed = await seedFromSecret(await vault.readSecret(id));
  const keys = monero.keysFromSeed(seed);
  settingsKey = settingsKeyFromSeed(seed);
  const settings = await vault.readSettings(id, settingsKey);
  await tabs.take(id);
  wallet = new Wallet(id, keys, settings.height, false);
  Object.assign(state, {
    id,
    name: wallets.value.find((item) => item.id === id).name,
    address: wallet.address,
    subaddress: wallet.subaddress,
    settings,
    loading: true,
  });
  updateRate();
  wallet.sync(keys).catch((error) => console.error(error)).then(show);
}

/**
 * The wallet lives until the page unloads, and the unload releases the lock of the tab. Replace, so that
 * the history keeps no page with the open wallet.
 */
export function close() {
  location.replace('/');
}

/**
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function forget(id) {
  await vault.remove(id);
  // After the remove: a reload must not stop the transaction.
  await tabs.close(id);
  wallets.value = wallets.value.filter((item) => item.id !== id);
}

/** @returns {Promise<void>} a load without the keys, its error goes to the state */
export async function refresh() {
  if (state.loading) {
    return;
  }
  state.loading = true;
  updateRate();
  await wallet.refresh();
  show();
}

/** @returns {Promise<void>} a load with the full keys, it asks for the passkey */
export async function sync() {
  // Before the passkey: a refresh must not start while the user confirms it.
  state.loading = true;
  try {
    await wallet.sync(await fullKeys(wallet.id));
  } finally {
    show();
  }
}

/**
 * @param {number} height
 * @returns {Promise<void>}
 * @throws {HeightError}
 */
export async function rescan(height) {
  if (!isHeight(String(height))) {
    throw new HeightError();
  }
  state.loading = true;
  try {
    state.settings = await vault.updateSettings(wallet.id, settingsKey, { height });
    await wallet.rescan(height);
  } finally {
    show();
  }
}

/**
 * A name that does not change is not saved.
 * @param {string} name - empty when the user gave none
 * @returns {Promise<void>}
 * @throws {NameError}
 */
export async function rename(name) {
  if (!isWalletName(name)) {
    throw new NameError();
  }
  name ||= defaultWalletName(wallet.id);
  if (name === state.name) {
    return;
  }
  await vault.rename(wallet.id, name);
  state.name = name;
}

/**
 * @param {string} currency - one of price.CURRENCIES
 * @returns {Promise<void>}
 */
export async function setCurrency(currency) {
  state.settings = await vault.updateSettings(wallet.id, settingsKey, { currency });
  state.rate = null;
  updateRate();
}

/**
 * @param {send.Address} recipient
 * @param {bigint | null} amount - null for "Max"
 * @returns {send.Preview[]}
 */
export function preview(recipient, amount) {
  return wallet.preview(recipient, amount);
}

/**
 * The secret is decrypted here, after the user enters the payment: only the build needs the spend key.
 * @param {send.Address} recipient
 * @param {bigint | null} amount - null for "Max"
 * @param {number} priority
 * @returns {Promise<send.Built>}
 */
export async function build(recipient, amount, priority) {
  return wallet.build(await fullKeys(wallet.id), recipient, amount, priority);
}

/**
 * @param {Uint8Array} bytes - from build
 * @returns {Promise<send.Submitted>}
 */
export async function submit(bytes) {
  try {
    return await send.submit(bytes);
  } finally {
    // The spent outputs and the new history come with the next refresh.
    refresh();
  }
}
