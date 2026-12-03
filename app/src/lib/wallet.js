import { hex } from '@scure/base';
import {
  raw,
  ringct,
  wallet,
} from 'monerolib';

import * as lws from './clients/lws.js';
import * as monerod from './clients/monerod.js';
import * as send from './send.js';
import { buildHistory } from './history.js';
import { parseTx } from './transaction.js';
import { NETWORK, SERVICE_FEE_ADDRESSES } from './config.js';

// Counts, not indexes: account 0, minors 0 and 1. LWS adds more minors itself when they get payments.
const LOOKAHEAD = { maj_i: 1, min_i: 2 };

/**
 * @typedef {object} Snapshot
 * @property {bigint} balance - mature unspent outputs
 * @property {bigint} locked - immature unspent outputs or unspent outputs in the mempool
 * @property {number} scanned - the last block that LWS scanned for the account
 * @property {number} startHeight - the first block that LWS scans for the account
 * @property {number} chainHeight - the last block of LWS
 * @property {import('./history.js').HistoryItem[]} history - newest first
 */

/**
 * @typedef {object} State
 * @property {Snapshot | null} snapshot - from the last load that did not wait for the keys, null until
 *   the server gives the data of the account
 * @property {Error | null} error - of the last load, null without an error
 * @property {boolean} approvalNeeded - the server waits for an action of its admin: it does not give
 *   the account, or it does not scan from the height of the wallet yet
 * @property {boolean} keysNeeded - the last load waits for the keys
 */

/**
 * @typedef {object} OwnOutput - an output of ours, with the data that a transaction input needs
 * @property {bigint} amount
 * @property {string | undefined} keyImage - hex, undefined until the full keys give it
 * @property {number | null} height - null in the mempool
 * @property {boolean} isCoinbase
 * @property {bigint} keyOffset
 * @property {bigint} mask
 * @property {Uint8Array} commitment
 * @property {Uint8Array} publicKey - the one-time key
 * @property {bigint} globalIndex
 */

/**
 * @typedef {object} NetworkFee
 * @property {number[]} fees - fee per byte for each of the four priorities
 * @property {number} feeMask
 */

/**
 * The data of the last load that did not wait for the keys. The outputs hold secret data, so the
 * screens get only a snapshot of it.
 * @typedef {object} Account
 * @property {OwnOutput[]} spendable - mature unspent outputs
 * @property {OwnOutput[]} locked - immature unspent outputs or unspent outputs in the mempool
 * @property {import('./history.js').AccountTx[]} txs
 * @property {Map<string, import('monerolib').crypto.SubaddressIndex>} subaddresses - the scanned ones
 * @property {NetworkFee} networkFee
 * @property {number} scanned - the last block that LWS scanned for the account
 * @property {number} startHeight - the first block that LWS scans for the account
 * @property {number} chainHeight - the last block of LWS
 */

// LWS does not scan the genesis block.
const MIN_HEIGHT = 1;

export const MAX_NAME_LENGTH = 32;

/**
 * The height of a wallet is the first block of its scan, as the restore height of wallet2. LWS keeps the
 * block before it (from_height, start_height).
 * @param {number} height
 * @returns {number}
 */
function fromHeight(height) {
  return height - 1;
}

/**
 * daemon_status gives the number of blocks: the next block, the first one that can pay a new wallet.
 * @returns {Promise<number>}
 */
export async function nextBlockHeight() {
  const { height } = await lws.daemonStatus();
  return height;
}

/**
 * As wallet2 estimate_blockchain_height: the month covers changes of the time between blocks and a wrong
 * clock.
 * @param {number} next - from nextBlockHeight
 * @param {number | null} birthday
 * @returns {number}
 */
export function walletHeight(next, birthday) {
  const now = Date.now() / 1000;
  const blocks = Math.floor((now - Math.min(birthday ?? now, now)) / 120);
  return Math.max(MIN_HEIGHT, next - blocks - 21600);
}

/**
 * @param {string} text
 * @returns {boolean}
 */
export function isHeight(text) {
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) && Number(text) >= MIN_HEIGHT;
}

const DEFAULT_NAME = 'Mon3ro Wallet';

/** The default name before the wallet has an id. */
export const DEFAULT_NAME_TEMPLATE = `${DEFAULT_NAME} #`;

/**
 * @param {string} id - from walletIdFromSeed
 * @returns {string} the name of a wallet that the user did not name
 */
export function defaultWalletName(id) {
  return `${DEFAULT_NAME} ${id.slice(0, 8)}`;
}

/**
 * @param {string} name - empty when the user gave none
 * @returns {boolean}
 */
export function isWalletName(name) {
  return name.length <= MAX_NAME_LENGTH;
}

/**
 * @param {lws.Output} output - a RingCT output, with rct
 * @returns {import('monerolib').wallet.TxOutput & {isCoinbase: boolean}}
 */
function parseOutput(output) {
  const rct = hex.decode(output.rct);
  const commitment = rct.subarray(0, 32);
  // LWS sends a zero commitment for coinbase outputs, the amount of these is in clear.
  const isCoinbase = commitment.every((byte) => byte === 0);
  return {
    txPublicKey: hex.decode(output.tx_pub_key),
    outputKey: hex.decode(output.public_key),
    index: output.index,
    // LWS encrypts the amount as the first RingCT types do: 32 bytes and not 8.
    rctType: isCoinbase ? ringct.RCTTypes.Null : ringct.RCTTypes.Simple,
    outPk: commitment,
    ecdhInfo: { mask: rct.subarray(32, 64), amount: rct.subarray(64, 96) },
    amount: BigInt(output.amount),
    isCoinbase,
  };
}

/**
 * An output in the mempool has no height, and it is not mature.
 * @param {OwnOutput} output
 * @param {number} chainLength - the number of blocks
 * @returns {boolean}
 */
function isSpendable(output, chainLength) {
  return output.height !== null && wallet.isMature(output, chainLength);
}

/**
 * @param {Account} account
 * @returns {Snapshot}
 */
function toSnapshot(account) {
  /** @param {OwnOutput[]} outputs */
  const total = (outputs) => outputs.reduce((sum, output) => sum + output.amount, 0n);
  return {
    balance: total(account.spendable),
    locked: total(account.locked),
    scanned: account.scanned,
    startHeight: account.startHeight,
    chainHeight: account.chainHeight,
    history: buildHistory(account.txs),
  };
}

/**
 * The wallet keeps only the view-only keys: the secret and the full keys stay with the action that
 * needs them. Key images are not secret, they cannot sign.
 *
 * Do not start a load (refresh, sync, rescan) before the last load ends. Two loads write the same
 * state, and the load that ends last wins, also when its data is older.
 */
export class Wallet {
  /** @type {lws.Credentials} */
  #credentials;
  /** @type {import('monerolib').wallet.WalletKeys} */
  #viewKeys;
  /** @type {boolean} created here, not restored: only the admin of the server sees it */
  #isNew;
  /** @type {Map<string, string>} the one-time key of an output to its key image */
  #keyImages = new Map();
  /** @type {Map<string, import('./transaction.js').ParsedTx>} our sends, by txid */
  #parsedTxs = new Map();
  /** @type {number} the first block that the wallet asks the server to scan: rescan changes it */
  #height;
  // The server does not tell when its admin approves a request: until it confirms, each load asks again.
  #confirmed = false;
  #approvalNeeded = false;
  #keysNeeded = false;
  /** @type {Error | null} */
  #error = null;
  /** @type {Account | null} */
  #account = null;

  /**
   * @param {string} id - of the saved wallet
   * @param {import('monerolib').wallet.WalletKeys} keys - the wallet keeps only their view-only part
   * @param {number} height - from the settings
   * @param {boolean} isNew
   */
  constructor(id, keys, height, isNew) {
    const viewKeys = wallet.viewOnlyKeys(keys.publicSpendKey, keys.secretViewKey);
    /** @readonly */
    this.id = id;
    /** @readonly primary, 0/0 */
    this.address = wallet.getAddress(viewKeys, NETWORK);
    /** @readonly 0/1 */
    this.subaddress = wallet.getSubaddress(viewKeys, { major: 0, minor: 1 }, NETWORK);
    this.#credentials = { address: this.address, view_key: hex.encode(viewKeys.secretViewKey) };
    this.#viewKeys = viewKeys;
    this.#isNew = isNew;
    this.#height = height;
  }

  /** @returns {State} for the screens */
  status() {
    return {
      snapshot: this.#account && toSnapshot(this.#account),
      error: this.#error,
      approvalNeeded: this.#approvalNeeded,
      keysNeeded: this.#keysNeeded,
    };
  }

  /**
   * A load without the keys. The status shows the error.
   * @returns {Promise<void>}
   */
  async refresh() {
    await this.#update().catch((error) => console.error(error));
  }

  /**
   * @param {import('monerolib').wallet.WalletKeys} keys - full
   * @returns {Promise<void>}
   */
  async sync(keys) {
    await this.#update(keys);
  }

  /**
   * The server only lowers the start height. A height that is not lower changes nothing.
   * @param {number} height
   * @returns {Promise<void>}
   */
  async rescan(height) {
    this.#height = height;
    this.#confirmed = false;
    await this.#update();
  }

  /**
   * @param {send.Address} recipient
   * @param {bigint | null} amount - null for "Max"
   * @returns {send.Preview[]}
   */
  preview(recipient, amount) {
    return send.preview(this.#account, recipient, amount);
  }

  /**
   * @param {import('monerolib').wallet.WalletKeys} keys - full
   * @param {send.Address} recipient
   * @param {bigint | null} amount - null for "Max"
   * @param {number} priority
   * @returns {Promise<send.Built>}
   */
  async build(keys, recipient, amount, priority) {
    const built = await send.build(this.#account, keys, recipient, amount, priority);
    this.#remember(built.txid, built.parsed);
    return built;
  }

  /**
   * Login makes the account when the server does not have it. The import asks for the scan from the
   * height of the wallet: for an account that has it the import changes nothing, for a new account it
   * brings back the history. A new wallet has a height below the block of its login: the import asks for a
   * scan of the blocks between them. The import sends the same lookahead as login: an import without it
   * sets the lookahead to {0, 0}.
   * @returns {Promise<boolean>} true when the server scans the account from the height of the wallet,
   *   false when the server waits for its admin
   */
  async #connect() {
    try {
      await lws.login({
        ...this.#credentials,
        create_account: true,
        generated_locally: this.#isNew,
        lookahead: LOOKAHEAD,
      });
      const result = await lws.importWalletRequest({
        ...this.#credentials,
        from_height: fromHeight(this.#height),
        lookahead: LOOKAHEAD,
      });
      return result.request_fulfilled;
    } catch (error) {
      if (error instanceof lws.ApprovalError) {
        return false;
      }
      throw error;
    }
  }

  /**
   * The owner and the subaddress come from a local scan: the server does not prove them. Only a scan
   * with the full keys gives the key image. Without them the key image comes from an earlier load with
   * the keys or from the build of a send.
   * @param {lws.Output} output - a RingCT output, with rct
   * @param {number | null} height - of the transaction, null in the mempool
   * @param {Map<string, import('monerolib').crypto.SubaddressIndex>} subaddresses
   * @param {import('monerolib').wallet.WalletKeys} [keys] - full
   * @returns {OwnOutput | null} null when the output is not ours
   */
  #ownOutput(output, height, subaddresses, keys) {
    const txOutput = parseOutput(output);
    const owned = wallet.scanOutput(keys ?? this.#viewKeys, txOutput, subaddresses);
    if (!owned) {
      return null;
    }
    const publicKey = hex.encode(owned.publicKey);
    if (owned.keyImage) {
      this.#keyImages.set(publicKey, hex.encode(owned.keyImage));
    }
    return {
      amount: owned.amount,
      keyImage: this.#keyImages.get(publicKey),
      height,
      isCoinbase: txOutput.isCoinbase,
      keyOffset: owned.keyOffset,
      mask: owned.mask,
      commitment: owned.commitment,
      publicKey: owned.publicKey,
      globalIndex: BigInt(output.global_index),
    };
  }

  /**
   * Keeps a parsed send of ours, from its build or from the node. So a load without the keys does not
   * stop on the send and on its outputs to us.
   * @param {string} txid
   * @param {import('./transaction.js').ParsedTx} parsed
   */
  #remember(txid, parsed) {
    for (const output of parsed.outputs) {
      if (output.type === 'own') {
        this.#keyImages.set(output.publicKey, output.keyImage);
      }
    }
    this.#parsedTxs.set(txid, parsed);
  }

  /**
   * A 403 is not an error of the network: the server answers, and its admin must act.
   * @param {import('monerolib').wallet.WalletKeys} [keys] - full
   * @returns {Promise<void>}
   */
  async #update(keys) {
    try {
      if (!this.#confirmed) {
        this.#confirmed = await this.#connect();
      }
      const account = await this.#load(keys);
      if (account) {
        this.#account = account;
      }
      this.#keysNeeded = !account;
      this.#error = null;
      this.#approvalNeeded = !this.#confirmed;
    } catch (error) {
      if (!(error instanceof lws.ApprovalError)) {
        this.#error = error;
        throw error;
      }
      this.#confirmed = false;
      this.#error = null;
      this.#approvalNeeded = true;
    }
  }

  /**
   * Like wallet2 when its keys are encrypted: a new output of ours without its key image stops the
   * load, and so does a new send of ours that the wallet did not parse. The load waits for the keys, and
   * the screen keeps the last exact state.
   * @param {import('monerolib').wallet.WalletKeys} [keys] - full, they give the missing key images and parse
   *   the new sends
   * @returns {Promise<Account | null>} null when the load waits for the keys
   */
  async #load(keys) {
    const [addressTxs, subaddrs, feeEstimate] = await Promise.all([
      lws.getAddressTxs(this.#credentials),
      lws.getSubaddrs(this.#credentials),
      monerod.getFeeEstimate(),
    ]);

    // LWS ranges include both ends, subaddressLookup takes a count.
    const ranges = (subaddrs.all_subaddrs ?? []).find((entry) => entry.key === 0)?.value ?? [];
    const count = ranges.length ? Math.max(...ranges.map(([, high]) => high)) + 1 : 1;
    const subaddresses = wallet.subaddressLookup(this.#viewKeys, 1, count);

    // Outputs before RingCT (LWS sends them without rct) are dropped here, and only here. Their ring
    // must be made of outputs with the same amount, which this wallet does not build, so it cannot
    // spend them. Without them the balance is what the wallet can send. The incoming transactions still
    // show in the history, from the totals of LWS. A BIP39 wallet does not have such outputs: RingCT is
    // mandatory since HF 6.
    const ownOutputs = (addressTxs.transactions ?? [])
      .flatMap((tx) => (tx.receives ?? [])
        .filter((output) => output.rct)
        .map((output) => this.#ownOutput(output, tx.mempool ? null : tx.height, subaddresses, keys)))
      .filter(Boolean);
    if (ownOutputs.some((output) => !output.keyImage)) {
      return null;
    }
    // LWS gives one entry for each of our outputs in a ring, all with the key image of the ring. A key
    // image is the one of a single output: a transaction spends our output when it has its key image. A
    // transaction that has our outputs only in rings of someone else is not ours.
    const txs = (addressTxs.transactions ?? [])
      .map((tx) => {
        const keyImages = new Set((tx.spent_outputs ?? []).map((spend) => spend.key_image));
        return {
          ...tx,
          spends: ownOutputs.filter((output) => keyImages.has(output.keyImage)),
        };
      })
      .filter((tx) => tx.spends.length > 0 || BigInt(tx.total_received) > 0n);
    const unparsed = txs.filter((tx) => tx.spends.length > 0 && !this.#parsedTxs.has(tx.hash));
    const bodies = await monerod.getTransactions(unparsed.map((tx) => tx.hash));
    if (bodies.length > 0 && !keys) {
      return null;
    }
    for (const tx of unparsed) {
      // A send that the node does not have stays not parsed. The next load asks for it again.
      const body = bodies.find((item) => item.tx_hash === tx.hash);
      if (body) {
        this.#remember(tx.hash, parseTx(raw.prunedTransaction.decode(hex.decode(body.pruned_as_hex)), {
          keys,
          subaddresses,
          recipients: [],
          serviceFeeAddresses: SERVICE_FEE_ADDRESSES,
          spends: tx.spends,
          nettype: NETWORK,
        }));
      }
    }

    // The node checks the age of an output against its chain, and the scan of the account can be
    // behind it. blockchain_height is the id of the last block, isMature takes a block count.
    const chainLength = addressTxs.blockchain_height + 1;
    const spentOutputs = txs.flatMap((tx) => tx.spends);
    const unspent = ownOutputs.filter((output) => !spentOutputs.includes(output));
    return {
      spendable: unspent.filter((output) => isSpendable(output, chainLength)),
      locked: unspent.filter((output) => !isSpendable(output, chainLength)),
      txs: txs.map((tx) => ({ ...tx, parsed: this.#parsedTxs.get(tx.hash) ?? null })),
      subaddresses,
      networkFee: { fees: feeEstimate.fees, feeMask: feeEstimate.quantization_mask },
      scanned: addressTxs.scanned_block_height,
      startHeight: addressTxs.start_height + 1,
      chainHeight: addressTxs.blockchain_height,
    };
  }
}
