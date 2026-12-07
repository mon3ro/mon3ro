<script setup>
import {
  computed,
  reactive,
  ref,
} from 'vue';

import AddressCard from '../components/AddressCard.vue';
import AmountInput from '../components/AmountInput.vue';
import BaseIcon from '../components/BaseIcon.vue';
import BottomSheet from '../components/BottomSheet.vue';
import CopyButton from '../components/CopyButton.vue';
import FeePicker from '../components/FeePicker.vue';
import HeightInput from '../components/HeightInput.vue';
import NameInput from '../components/NameInput.vue';
import NoticeCard from '../components/NoticeCard.vue';
import SummaryRecipients from '../components/SummaryRecipients.vue';
import TransactionDetails from '../components/TransactionDetails.vue';
import TransactionList from '../components/TransactionList.vue';
import WalletList from '../components/WalletList.vue';
import WalletSheet from '../components/WalletSheet.vue';
import WalletSummary from '../components/WalletSummary.vue';
import XmrAmount from '../components/XmrAmount.vue';
import { normalizeAddress } from '../lib/send.js';
import { DEFAULT_NAME_TEMPLATE, defaultWalletName } from '../lib/wallet.js';
import {
  DEFAULT_PATH,
  isDerivationPath,
  normalizeMnemonic,
} from '../lib/keys.js';

// The addresses are the BIP39 test vector "abandon ... about".
const ADDRESS = '41zKDTC9HEKJC3uwDW8K6mg5XCgczYKph4ZZLMcibQkFXdKWLp1F53UYoWPAwgD7XHeGZPLnQnGZ2dpbPmfS5RmP8Tq5uWn';
const SUBADDRESS = '85hXRhy1ybwhtaK8nMGwwvYonZPkZBTNXByyw3wT7mMz2cbHpqTjhyCVosSAkUNDY8RXSjGywptAy979ArfdLmyTDUY1aRq';
const ADDRESSES = [
  { address: ADDRESS, label: 'Primary address 0/0' },
  { address: SUBADDRESS, label: 'Subaddress 0/1' },
];
const WORDS = 'raven tail swear infant grief assist regular lamp duck valid someone little harsh puppy airport language'
  .split(' ');
const TXID = '5f3c8e2a9b7d4f1e6a0c3b8d2e7f9a1c4b6d8e0f2a3c5b7d9e1f3a5c7b9d1e3f';
const FEES = [30_720_000n, 122_880_000n, 614_400_000n, 12_288_000_000n];
const CURRENCIES = [
  { code: 'GBP', name: 'British pound' },
  { code: 'EUR', name: 'Euro' },
  { code: 'JPY', name: 'Japanese yen' },
  { code: 'USD', name: 'US dollar' },
];
const WALLETS = [
  {
    id: '1a2b3c4d',
    name: 'My retirement wallet',
    elsewhere: true,
    error: '',
  },
  {
    id: '9f8e7d6c',
    name: 'Mon3ro Wallet 9f8e7d6c',
    elsewhere: false,
    error: 'Passkey verification was canceled or failed. Try again.',
  },
];

const hasRate = ref(true);
const loading = ref(false);

const currency = ref('USD');
const rate = computed(() => (hasRate.value
  ? {
    currency: currency.value,
    price: currency.value === 'JPY' ? 46800 : 312.4,
    decimals: currency.value === 'JPY' ? 0 : 2,
  }
  : null));

const amount = ref(/** @type {bigint | null} */ (null));
const balance = 2_503_781_250_000n;
const amountError = computed(() => (amount.value !== null && amount.value > balance
  ? 'Not enough unlocked funds.'
  : ''));
const priority = ref(1);

const recipient = ref('');
const recipientAddress = computed(() => normalizeAddress(recipient.value));
const recipientError = computed(() => (recipientAddress.value
  && !/^[1-9A-HJ-NP-Za-km-z]{95,106}$/.test(recipientAddress.value)
  ? 'Invalid Monero address.'
  : ''));
async function paste() {
  recipient.value = await navigator.clipboard.readText();
}

const mnemonic = ref('');
const phrase = computed(() => normalizeMnemonic(mnemonic.value));
const mnemonicError = computed(() => {
  const words = phrase.value.split(' ').length;
  return phrase.value && ![12, 15, 16, 18, 21, 24, 25].includes(words)
    ? 'Use 12, 15, 16, 18, 21, 24, or 25 words.'
    : '';
});
const walletName = ref('My retirement wallet');
const defaultName = defaultWalletName(WALLETS[0].id);
const restoreHeight = ref('3512960');
const heightValid = computed(() => /^\d+$/.test(restoreHeight.value));
const restorePath = ref(DEFAULT_PATH);
const pathValid = computed(() => isDerivationPath(restorePath.value));

const CONFIRM = [2, 6, 11];
const answers = reactive(/** @type {Record<number, string>} */ ({}));
const confirmed = computed(() => CONFIRM.every((i) => normalizeMnemonic(answers[i] ?? '') === WORDS[i]));
const forgetOpen = ref(false);

const actionsOpen = ref(false);
const actionsWallet = ref(WALLETS[0]);
/** @param {string} id */
function showActions(id) {
  actionsWallet.value = WALLETS.find((item) => item.id === id);
  actionsOpen.value = true;
}

const scanned = 3_517_420;
const chainHeight = 3_518_000;
const selectedHash = ref(/** @type {string | null} */ (null));

const history = [
  {
    hash: 'b65aa659e7e963786a2582457c2a4e7d7da7a130a18d351279efb81f9175a766',
    height: null,
    time: null,
    direction: 'out',
    amount: 350_000_000_000n,
    fee: FEES[1],
    outputs: [
      {
        type: 'recipient',
        address: SUBADDRESS,
        amount: 200_000_000_000n,
      },
      {
        type: 'recipient',
        address: ADDRESS,
        amount: 150_000_000_000n,
      },
    ],
  },
  {
    hash: TXID,
    height: 3_517_380,
    time: 1_790_320_000_000,
    direction: 'in',
    amount: 1_250_000_000_000n,
    fee: null,
    outputs: [],
  },
  {
    hash: '09fd42332934a8a1912f6323f76e018104641b3d7824ee61cb77c4896d46b0be',
    height: 3_516_900,
    time: 1_790_260_000_000,
    direction: 'out',
    amount: 100_000_000_000n,
    fee: FEES[1],
    outputs: [{ type: 'unknown' }],
  },
  {
    hash: '373b9bc3fa31931136bdac5c5facb53f19f4b088b1e52c4702247f85d52707fb',
    height: 3_516_200,
    time: 1_790_180_000_000,
    direction: 'out',
    amount: null,
    fee: null,
    outputs: [],
  },
];

// The flow of a real send: the transaction is signed first, the summary shows the signed
// transaction, and "Send" sends the same bytes.
const summary = ref(null);
const signing = ref(false);
const resultOpen = ref(false);
function sign() {
  signing.value = true;
  setTimeout(() => {
    signing.value = false;
    summary.value.scrollIntoView();
  }, 3000);
}

</script>

<template>
  <div class="design">
    <Teleport to="#bar-actions">
      <button
        type="button"
        class="icon"
        aria-label="Refresh"
        :aria-disabled="loading"
        @click="loading = !loading"
      >
        <BaseIcon
          name="refresh"
          :class="{ spin: loading }"
        />
      </button>
      <button
        type="button"
        class="icon"
        aria-label="Lock"
      >
        <BaseIcon name="lock" />
      </button>
      <button
        type="button"
        class="icon"
        aria-label="Settings"
      >
        <BaseIcon name="gear" />
      </button>
    </Teleport>

    <div class="controls row">
      <button
        type="button"
        :aria-pressed="hasRate"
        @click="hasRate = !hasRate"
      >
        {{ hasRate ? 'Rate: on' : 'Rate: off' }}
      </button>
    </div>

    <section class="type">
      <h2>Type and color</h2>
      <h1>12.5 XMR</h1>
      <h2>Section title</h2>
      <p>Body text explains what happens and what to do next. It stays short and plain.</p>
      <small>Muted text for hints, dates and fiat values.</small>
      <div class="row">
        <span
          v-for="c in ['paper', 'sky-wash', 'lavender', 'mint', 'sunburst', 'ember', 'concrete', 'soft-mist']"
          :key="c"
          class="tag"
          :style="{ '--fill': `var(--${c})` }"
        >{{ c }}</span>
      </div>
    </section>

    <section>
      <h2>Buttons</h2>
      <button
        type="button"
        class="primary"
      >
        Create wallet
      </button>
      <button type="button">
        Restore wallet
      </button>
      <button
        type="button"
        disabled
      >
        Continue
      </button>
    </section>

    <section>
      <h2>Notices</h2>
      <NoticeCard tone="warn">
        <p>
          Your private view key goes to the scan server. The server can see incoming payments and your balance.
          It cannot spend your funds.
        </p>
      </NoticeCard>
      <NoticeCard tone="warn">
        <p>
          Write these words down on paper, in order, and keep them private. Without them you cannot restore this
          wallet.
        </p>
      </NoticeCard>
      <NoticeCard tone="warn">
        <p>The scan server has not approved this wallet yet. Your balance and history may be incomplete.</p>
      </NoticeCard>
      <NoticeCard
        tone="warn"
        title="Not synced"
      >
        <p>Unlock to update your balance and transaction history.</p>
        <button type="button">
          Unlock
        </button>
      </NoticeCard>
      <NoticeCard tone="error">
        <p>The server did not answer. Try again.</p>
      </NoticeCard>
      <NoticeCard
        tone="info"
        title="Sent"
        icon="check"
      >
        <p>Transaction submitted. Waiting for confirmation.</p>
      </NoticeCard>
      <NoticeCard
        tone="error"
        icon="alert"
      >
        <p>The network rejected the transaction: double spend. Your funds were not sent.</p>
      </NoticeCard>
      <NoticeCard
        tone="warn"
        icon="alert"
      >
        <p>Transaction status unknown. Refresh your wallet and check the transaction before sending again.</p>
      </NoticeCard>
    </section>

    <section>
      <h2>Start</h2>
      <p>Unlock a wallet with your passkey.</p>
      <WalletList
        :wallets="WALLETS"
        @select="showActions"
        @actions="showActions"
      />
      <button type="button">
        Create wallet
      </button>
      <button type="button">
        Restore wallet
      </button>
    </section>

    <section>
      <h2>Restore</h2>
      <label>
        Recovery phrase
        <textarea
          v-model="mnemonic"
          rows="3"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          :aria-invalid="Boolean(mnemonicError)"
        />
        <small class="message error">{{ mnemonicError }}</small>
      </label>
      <details>
        <summary>Advanced</summary>
        <div class="advanced-fields">
          <NameInput
            v-model="walletName"
            :default-name="DEFAULT_NAME_TEMPLATE"
          />
          <label>
            Recovery phrase type
            <input
              value="BIP39"
              readonly
            >
          </label>
          <HeightInput
            v-model="restoreHeight"
            :invalid="!heightValid"
            hint="Default: a month ago."
          />
          <label>
            Derivation path
            <input
              v-model.trim="restorePath"
              class="mono"
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              :aria-invalid="!pathValid"
            >
            <small
              class="message"
              :class="{ error: !pathValid }"
            >{{ pathValid
              ? 'Change it only for another wallet path.'
              : "Enter a path like m/44'/128'/0'." }}</small>
          </label>
        </div>
      </details>
      <button
        type="button"
        class="primary"
      >
        Restore
      </button>
    </section>

    <section>
      <h2>Backup</h2>
      <ol class="card phrase">
        <li
          v-for="(word, i) in WORDS"
          :key="i"
          class="word"
        >
          {{ word }}
        </li>
      </ol>
      <CopyButton :value="WORDS.join(' ')" />
      <button
        type="button"
        class="primary"
      >
        I've written them down
      </button>
      <label
        v-for="i in CONFIRM"
        :key="i"
      >
        Word {{ i + 1 }}
        <input
          v-model="answers[i]"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
        >
      </label>
      <details>
        <summary>Advanced</summary>
        <div class="advanced-fields">
          <NameInput
            v-model="walletName"
            :default-name="DEFAULT_NAME_TEMPLATE"
          />
        </div>
      </details>
      <button
        type="button"
        class="primary"
        :disabled="!confirmed"
      >
        Continue
      </button>
    </section>

    <section>
      <h2>Wallet</h2>
      <WalletSummary
        name="Mon3ro Wallet 5f3c8e2a"
        :balance="balance"
        :locked="120_000_000_000n"
        :rate="rate"
        :progress="(scanned + 1 - 3_512_960) / (chainHeight - 3_512_960)"
        :progress-text="`Scanning from block 3512960: ${chainHeight - scanned} blocks left`"
      />
      <div class="actions">
        <button
          type="button"
          class="primary"
        >
          <BaseIcon name="send" />Send
        </button>
        <button type="button">
          <BaseIcon name="receive" />Receive
        </button>
      </div>
      <h2 class="activity">
        Activity
      </h2>
      <TransactionList
        :items="history"
        :rate="rate"
        @select="selectedHash = $event"
      />
      <TransactionDetails
        :item="history.find((item) => item.hash === selectedHash) ?? null"
        :rate="rate"
        :chain-height="chainHeight"
        @close="selectedHash = null"
      />
      <TransactionList
        :items="[]"
        :rate="rate"
      />
    </section>

    <section>
      <h2>Receive</h2>
      <AddressCard :addresses="ADDRESSES" />
    </section>

    <section>
      <h2>Send</h2>
      <header class="intro">
        <span
          class="tag"
          data-tone="warn"
        >Step 1 of 2</span>
        <h2 class="display">
          Who and how much
        </h2>
      </header>
      <label>
        Recipient address
        <div class="row nowrap">
          <input
            v-model="recipient"
            class="mono"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            :aria-invalid="Boolean(recipientError)"
          >
          <button
            type="button"
            @click="paste"
          >Paste</button>
        </div>
        <small class="message error">{{ recipientError }}</small>
      </label>
      <AmountInput
        v-model="amount"
        :currency="currency"
        :rate="rate"
        :max="balance"
        :error="amountError"
      />
      <small>Only part of your available balance fits in one transaction. The rest stays in your wallet.</small>
      <FeePicker
        v-model="priority"
        :fees="FEES"
        :rate="rate"
      />
      <button
        type="button"
        class="primary"
        @click="sign"
      >
        Next
      </button>
    </section>

    <section ref="summary">
      <h2>Summary</h2>
      <header class="intro">
        <span
          class="tag"
          data-tone="warn"
        >Step 2 of 2</span>
        <h2 class="display">
          Check and send
        </h2>
      </header>
      <div class="card review">
        <XmrAmount
          :atomic="350_000_000_000n"
          :rate="rate"
          fiat
          exact
          display
        />
        <dl class="summary">
          <SummaryRecipients
            :outputs="[{ type: 'recipient', address: SUBADDRESS, amount: 350_000_000_000n }]"
            :rate="rate"
          />
          <dt>Fee</dt>
          <dd>
            <XmrAmount
              :atomic="FEES[priority]"
              :rate="rate"
              fiat
              exact
            />
          </dd>
          <dt>Total</dt>
          <dd>
            <XmrAmount
              :atomic="350_000_000_000n + FEES[priority]"
              :rate="rate"
              fiat
              exact
            />
          </dd>
          <dt>Inputs</dt>
          <dd>2</dd>
          <dt>Transaction ID</dt>
          <dd><code>{{ TXID }}</code></dd>
        </dl>
      </div>
      <p>The total includes the fee. Sent transactions cannot be canceled.</p>
      <button
        type="button"
        class="primary"
        @click="resultOpen = true"
      >
        Send
      </button>
    </section>

    <section>
      <h2>Settings</h2>
      <section class="card group">
        <h2>Wallet</h2>
        <NameInput
          v-model="walletName"
          :default-name="defaultName"
        />
        <button
          type="button"
          disabled
        >
          Save
        </button>
      </section>
      <section class="card group">
        <h2>Scanning</h2>
        <HeightInput
          v-model="restoreHeight"
          :invalid="!heightValid"
          hint="Only a lower block rescans."
        />
        <NoticeCard tone="info">
          <p>The server scans the wallet from block 3512960.</p>
        </NoticeCard>
        <button type="button">
          Rescan
        </button>
      </section>
      <section class="card group">
        <h2>Display</h2>
        <label>
          Fiat currency
          <select v-model="currency">
            <option
              v-for="{ code, name } in CURRENCIES"
              :key="code"
              :value="code"
            >{{ name }}</option>
          </select>
        </label>
      </section>
      <section class="card group">
        <h2>This device</h2>
        <button
          type="button"
          @click="forgetOpen = true"
        >
          Forget wallet on this device
        </button>
      </section>
      <a
        class="version"
        href="https://github.com/mon3ro/mon3ro"
        target="_blank"
        rel="noopener noreferrer"
      >v0.0.0+0000000</a>
    </section>

    <WalletSheet
      :id="actionsWallet.id"
      v-model:open="actionsOpen"
      :name="actionsWallet.name"
      :error="actionsWallet.error"
      :elsewhere="actionsWallet.elsewhere"
      @unlock="actionsOpen = false"
    />

    <BottomSheet v-model:open="forgetOpen">
      <h2>Forget wallet</h2>
      <span class="tag">Mon3ro Wallet 5f3c8e2a</span>
      <NoticeCard tone="warn">
        <p>
          This removes the wallet and its settings from this device. Your funds stay on the network. You need your
          recovery phrase to restore the wallet.
        </p>
      </NoticeCard>
      <button
        type="button"
        class="primary"
        @click="forgetOpen = false"
      >
        Forget
      </button>
      <button
        type="button"
        @click="forgetOpen = false"
      >
        Cancel
      </button>
    </BottomSheet>

    <BottomSheet
      :open="resultOpen"
      :closable="false"
    >
      <h2>Sent</h2>
      <NoticeCard
        tone="info"
        title="Sent"
        icon="check"
      >
        <p>Transaction submitted. Waiting for confirmation.</p>
      </NoticeCard>
      <dl class="summary">
        <dt>Transaction ID</dt>
        <dd class="copyable">
          <code>{{ TXID }}</code>
          <CopyButton :value="TXID" />
        </dd>
      </dl>
      <button
        type="button"
        class="primary"
        @click="resultOpen = false"
      >
        Close
      </button>
    </BottomSheet>

    <BottomSheet
      :open="signing"
      :closable="false"
    >
      <h2>Signing</h2>
      <progress />
      <p>Keep this tab open until signing is complete.</p>
    </BottomSheet>
  </div>
</template>

<style scoped>
.design,
section {
  display: grid;
  gap: var(--space-4);
}

.design {
  gap: var(--space-12);
}

/* Display type has crushed leading, so stacked samples need more space than the section gap. */
.type {
  gap: var(--space-6);
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: center;

  &.nowrap {
    flex-wrap: nowrap;
  }

  & input {
    flex: 1;
    min-inline-size: 0;
  }
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2);

  & button {
    min-block-size: calc(var(--tap) + var(--space-2));
  }
}

.activity {
  margin-block-start: var(--space-4);
}

.phrase {
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2) var(--space-4);
  margin: 0;
  padding-inline-start: calc(var(--space-6) + 2.5ch);
  font: var(--text-field) / 1.5 var(--font-mono);
}

.word::marker {
  color: var(--muted);
}

.group {
  gap: var(--space-4);
}

.version {
  justify-self: center;
  font-size: var(--text-fiat);
}

@media (prefers-reduced-motion: no-preference) {
  .spin {
    animation: spin 1s linear infinite;
  }
}

@keyframes spin {
  to {
    rotate: 1turn;
  }
}
</style>
