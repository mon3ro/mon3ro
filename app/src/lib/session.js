// The wallet that the screens show. Each sign-in makes a new wallet: an action of an old wallet that
// ends after the sign-out does not change the screens.
//
// One load at a time (see Wallet): refresh does nothing while a load runs, and the screens disable
// sync and rescan by state.loading.

import { reactive, shallowRef } from 'vue';

import * as send from './send.js';
import * as vault from './vault.js';
import { Wallet } from './wallet.js';
import { keysFromSecret, walletId } from './keys.js';

/** @typedef {import('./wallet.js').State & {loading: boolean}} SessionState */

/** @returns {SessionState} */
function emptyState() {
  return {
    snapshot: null,
    error: null,
    approvalNeeded: false,
    keysNeeded: false,
    loading: false,
  };
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @returns {Promise<import('monerolib').wallet.WalletKeys>}
 */
async function fullKeys(id) {
  return keysFromSecret(await vault.load(id));
}

/** @type {import('vue').ShallowRef<Wallet | null>} - null until the sign-in */
export const current = shallowRef(null);

/** @type {SessionState} - of the current wallet */
export const state = reactive(emptyState());

/** @param {Wallet} wallet */
function show(wallet) {
  if (current.value === wallet) {
    Object.assign(state, wallet.status());
    state.loading = false;
  }
}

/**
 * The first load has the full keys: it gets all key images, so the wallet does not ask for the passkey
 * again. A failure of the network fails the sign-in.
 * @param {import('./keys.js').WalletSecret} secret
 * @param {object} options
 * @param {boolean} options.isNew - created here, not restored: only the admin of the server sees it
 * @returns {Promise<void>}
 */
export async function signIn(secret, { isNew }) {
  const keys = await keysFromSecret(secret);
  const wallet = new Wallet(await walletId(secret), keys, secret.height, isNew);
  await wallet.sync(keys);
  current.value = wallet;
  show(wallet);
}

/**
 * Asks for the passkey.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function signInSaved(id) {
  await signIn(await vault.load(id), { isNew: false });
}

export function signOut() {
  current.value = null;
  Object.assign(state, emptyState());
}

/** @returns {Promise<void>} a load without the keys, its error goes to the state */
export async function refresh() {
  if (state.loading) {
    return;
  }
  const wallet = current.value;
  state.loading = true;
  await wallet.refresh();
  show(wallet);
}

/** @returns {Promise<void>} a load with the full keys, it asks for the passkey */
export async function sync() {
  const wallet = current.value;
  // Before the passkey: a refresh must not start while the user confirms it.
  state.loading = true;
  try {
    await wallet.sync(await fullKeys(wallet.id));
  } finally {
    show(wallet);
  }
}

/**
 * Asks for the passkey.
 * @param {number} height
 * @returns {Promise<void>}
 */
export async function rescan(height) {
  const wallet = current.value;
  state.loading = true;
  try {
    // The passkey comes first: a browser shows it only soon after the click.
    await vault.save(wallet.id, { height });
    await wallet.rescan(height);
  } finally {
    show(wallet);
  }
}

/**
 * @param {send.Address} recipient
 * @param {bigint | null} amount - null for "Max"
 * @returns {send.Preview[]}
 */
export function preview(recipient, amount) {
  return current.value.preview(recipient, amount);
}

/**
 * The secret is decrypted here, after the user enters the payment: only the build needs the spend key.
 * @param {send.Address} recipient
 * @param {bigint | null} amount - null for "Max"
 * @param {number} priority
 * @returns {Promise<send.Built>}
 */
export async function build(recipient, amount, priority) {
  const wallet = current.value;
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
