// The wallet that the screens show. Each sign-in makes a new wallet: an action of an old wallet that
// ends after the sign-out does not change the screens.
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
import * as vault from './vault.js';
import { Wallet, nextBlockHeight } from './wallet.js';
import {
  seedFromSecret,
  settingsKeyFromSeed,
  walletIdFromSeed,
} from './keys.js';

/**
 * @typedef {import('./wallet.js').State & {
 *   id: string | null,
 *   address: string | null,
 *   subaddress: string | null,
 *   loading: boolean,
 *   settings: import('./vault.js').Settings | null,
 *   rate: import('./amount.js').Rate | null,
 * }} SessionState
 */

/** @returns {SessionState} */
function emptyState() {
  return {
    id: null,
    address: null,
    subaddress: null,
    snapshot: null,
    error: null,
    approvalNeeded: false,
    keysNeeded: false,
    loading: false,
    settings: null,
    rate: null,
  };
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @returns {Promise<import('monerolib').wallet.WalletKeys>}
 */
async function fullKeys(id) {
  return monero.keysFromSeed(await seedFromSecret(await vault.readSecret(id)));
}

/** @type {import('vue').ShallowRef<string[]>} - of the saved wallets */
export const ids = shallowRef([]);

/** @type {import('vue').ShallowRef<number>} - the next block of the chain */
export const nextHeight = shallowRef(0);

/** @type {SessionState} - of the open wallet */
export const state = shallowReactive(emptyState());

/** @type {Wallet | null} - null until the sign-in */
let wallet = null;

/** @type {Uint8Array | null} - of the wallet: the settings change without the passkey */
let settingsKey = null;

/** The rate request in flight. */
let rateController = new AbortController();

/** @param {Wallet} opened */
function show(opened) {
  if (wallet === opened) {
    Object.assign(state, opened.status());
    state.loading = false;
    if (state.snapshot) {
      nextHeight.value = state.snapshot.chainHeight + 1;
    }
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
  ids.value = await vault.list();
  nextHeight.value = await nextBlockHeight();
}

/**
 * Asks for a new passkey. The first load has the full keys: it gets all key images, so the wallet does not
 * ask for the passkey again. It goes on after the sign-in: state.loading shows it, its error goes to the state.
 * @param {import('./keys.js').WalletSecret} secret
 * @param {object} settings
 * @param {number} settings.height - the block where the scan of the wallet starts
 * @param {object} options
 * @param {boolean} options.isNew - created here, not restored: only the admin of the server sees it
 * @returns {Promise<void>}
 */
export async function create(secret, { height }, { isNew }) {
  // Before the passkey: after the save nothing may fail, so the keys come first too. It takes
  // milliseconds, and a browser shows the passkey only soon after the click.
  const seed = await seedFromSecret(secret);
  const id = walletIdFromSeed(seed);
  const keys = monero.keysFromSeed(seed);
  const settings = { currency: 'USD', height };
  settingsKey = settingsKeyFromSeed(seed);
  await vault.create(id, secret, settingsKey, settings);
  ids.value = [...ids.value, id].sort();
  const opened = new Wallet(id, keys, settings.height, isNew);
  wallet = opened;
  Object.assign(state, {
    id,
    address: opened.address,
    subaddress: opened.subaddress,
    settings,
    loading: true,
  });
  updateRate();
  opened.sync(keys).catch((error) => console.error(error)).then(() => show(opened));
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
  const opened = new Wallet(id, keys, settings.height, false);
  wallet = opened;
  Object.assign(state, {
    id,
    address: opened.address,
    subaddress: opened.subaddress,
    settings,
    loading: true,
  });
  updateRate();
  opened.sync(keys).catch((error) => console.error(error)).then(() => show(opened));
}

/**
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function forget(id) {
  await vault.remove(id);
  ids.value = ids.value.filter((item) => item !== id);
  rateController.abort();
  wallet = null;
  settingsKey = null;
  Object.assign(state, emptyState());
}

/** @returns {Promise<void>} a load without the keys, its error goes to the state */
export async function refresh() {
  if (state.loading) {
    return;
  }
  const opened = wallet;
  state.loading = true;
  updateRate();
  await opened.refresh();
  show(opened);
}

/** @returns {Promise<void>} a load with the full keys, it asks for the passkey */
export async function sync() {
  const opened = wallet;
  // Before the passkey: a refresh must not start while the user confirms it.
  state.loading = true;
  try {
    await opened.sync(await fullKeys(opened.id));
  } finally {
    show(opened);
  }
}

/**
 * @param {number} height
 * @returns {Promise<void>}
 */
export async function rescan(height) {
  const opened = wallet;
  state.loading = true;
  try {
    const saved = await vault.updateSettings(opened.id, settingsKey, { height });
    if (wallet === opened) {
      state.settings = saved;
    }
    await opened.rescan(height);
  } finally {
    show(opened);
  }
}

/**
 * @param {string} currency - one of price.CURRENCIES
 * @returns {Promise<void>}
 */
export async function setCurrency(currency) {
  const opened = wallet;
  const saved = await vault.updateSettings(opened.id, settingsKey, { currency });
  if (wallet === opened) {
    state.settings = saved;
    state.rate = null;
    updateRate();
  }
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
  const opened = wallet;
  return opened.build(await fullKeys(opened.id), recipient, amount, priority);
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
