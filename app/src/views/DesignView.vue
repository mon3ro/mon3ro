<script setup>
import { useI18n } from 'vue-i18n';
import { computed, ref } from 'vue';

import AddressCard from '../components/AddressCard.vue';
import AmountInput from '../components/AmountInput.vue';
import BaseIcon from '../components/BaseIcon.vue';
import BottomSheet from '../components/BottomSheet.vue';
import CopyButton from '../components/CopyButton.vue';
import FeePicker from '../components/FeePicker.vue';
import MnemonicPhrase from '../components/MnemonicPhrase.vue';
import NoticeCard from '../components/NoticeCard.vue';
import SummaryRecipients from '../components/SummaryRecipients.vue';
import XmrAmount from '../components/XmrAmount.vue';

const { d } = useI18n();

// The words and addresses are the BIP39 test vector "abandon ... about".
const ADDRESS = '41zKDTC9HEKJC3uwDW8K6mg5XCgczYKph4ZZLMcibQkFXdKWLp1F53UYoWPAwgD7XHeGZPLnQnGZ2dpbPmfS5RmP8Tq5uWn';
const SUBADDRESS = '85hXRhy1ybwhtaK8nMGwwvYonZPkZBTNXByyw3wT7mMz2cbHpqTjhyCVosSAkUNDY8RXSjGywptAy979ArfdLmyTDUY1aRq';
const ADDRESSES = [
  { address: ADDRESS, label: 'Primary address 0/0' },
  { address: SUBADDRESS, label: 'Subaddress 0/1' },
];
const WORDS = [...Array(11).fill('abandon'), 'about'];
const TXID = '5f3c8e2a9b7d4f1e6a0c3b8d2e7f9a1c4b6d8e0f2a3c5b7d9e1f3a5c7b9d1e3f';
const FEES = [30_720_000n, 122_880_000n, 614_400_000n, 12_288_000_000n];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY'];

const hasRate = ref(true);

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
  ? 'The amount is more than your balance.'
  : ''));
const priority = ref(1);

const recipient = ref('');
const recipientError = computed(() => (recipient.value && !/^[1-9A-HJ-NP-Za-km-z]{95,106}$/.test(recipient.value)
  ? 'This is not a Monero address. Check it and try again.'
  : ''));
async function paste() {
  recipient.value = (await navigator.clipboard.readText()).trim();
}

const mnemonic = ref('');
const mnemonicError = computed(() => {
  const words = mnemonic.value.trim().split(/\s+/).length;
  return mnemonic.value.trim() && ![12, 15, 18, 21, 24].includes(words)
    ? 'A recovery phrase has 12, 15, 18, 21 or 24 words.'
    : '';
});
const restoreHeight = ref('3512960');
const heightValid = computed(() => /^\d+$/.test(restoreHeight.value.trim()));
const derivationPath = ref("m/44'/128'/0'");

const confirmed = ref(false);

const scanned = 3_517_420;
const daemonHeight = 3_518_000;

const history = [
  {
    txid: TXID,
    net: 1_250_000_000_000n,
    height: 3_517_380,
    time: 1_790_320_000_000,
    outputs: [],
    fee: null,
  },
  {
    txid: TXID.split('').reverse().join(''),
    net: -350_000_000_000n,
    height: null,
    time: 1_790_340_000_000,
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
    fee: FEES[1],
  },
  {
    txid: TXID.replace(/a/g, 'b'),
    net: -100_000_000_000n,
    height: 3_516_900,
    time: 1_790_260_000_000,
    paymentId: '1f2e3d4c5b6a7980',
    outputs: [{ type: 'unknown' }],
    fee: FEES[1],
  },
];

const details = ref(null);

function shortHash(hash) {
  return `${hash.slice(0, 6)}…${hash.slice(-6)}`;
}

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
      <h2>Type and colour</h2>
      <h1>12.5 XMR</h1>
      <h2>Section title</h2>
      <p>Body text explains what happens and what to do next. It stays short and plain.</p>
      <small>Muted text for hints, dates and fiat values.</small>
      <div class="row">
        <span
          v-for="c in ['paper', 'sky-wash', 'lavender', 'mint', 'sunburst', 'ember', 'concrete']"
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
        Create a wallet
      </button>
      <button type="button">
        Restore
      </button>
      <button
        type="button"
        disabled
      >
        Continue
      </button>
      <div class="row">
        <button
          type="button"
          class="icon"
          aria-label="Back"
        >
          <BaseIcon name="arrow-left" />
        </button>
        <button type="button">
          <BaseIcon name="send" />Send
        </button>
        <button type="button">
          <BaseIcon name="receive" />Receive
        </button>
        <button type="button">
          Refresh
        </button>
      </div>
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
        <p>Write these words down on paper. Without them you cannot restore this wallet.</p>
      </NoticeCard>
      <NoticeCard tone="info">
        <p>The scan server waits for its administrator. The balance and the history can be incomplete.</p>
      </NoticeCard>
      <NoticeCard
        tone="info"
        title="Sent"
        icon="check"
      >
        <p>The network accepted the payment.</p>
      </NoticeCard>
      <NoticeCard
        tone="error"
        icon="alert"
      >
        <p>The network rejected the payment: double spend. Your funds did not move.</p>
      </NoticeCard>
      <NoticeCard
        tone="warn"
        icon="alert"
      >
        <p>
          No response from the network. Refresh the wallet to see if the payment went through. Do not send it
          again before you check.
        </p>
      </NoticeCard>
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
      <label>
        Restore height
        <input
          v-model="restoreHeight"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="!heightValid"
        >
        <small
          class="message"
          :class="{ error: !heightValid }"
        >{{ heightValid
          ? 'The scan starts at this block. Default: one week ago.'
          : 'Enter a block number in digits.' }}</small>
      </label>
      <button
        type="button"
        class="primary"
      >
        Restore
      </button>
    </section>

    <section>
      <h2>Backup</h2>
      <MnemonicPhrase :words="WORDS" />
      <MnemonicPhrase
        v-model:valid="confirmed"
        :words="WORDS"
        :confirm="[2, 6, 11]"
      />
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
      <div class="card balance">
        <span class="tag">Balance</span>
        <XmrAmount
          :atomic="balance"
          :rate="rate"
          fiat
          display
        />
        <p class="locked">
          Locked: <XmrAmount :atomic="120_000_000_000n" />
        </p>
        <progress
          :value="scanned + 1 - 3_512_960"
          :max="daemonHeight - 3_512_960"
        />
        <small>
          Scanned to block {{ scanned }} of {{ daemonHeight }}
        </small>
      </div>
      <div class="row">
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
      <ul class="history">
        <li
          v-for="tx in history"
          :key="tx.txid"
        >
          <button
            type="button"
            class="card tx"
            @click="details = tx"
          >
            <span
              class="direction"
              :data-direction="tx.net > 0n ? 'in' : 'out'"
            >
              <BaseIcon :name="tx.net > 0n ? 'receive' : 'send'" />
            </span>
            <span class="what">
              <b>{{ tx.net > 0n ? 'Received' : 'Sent' }}</b>
              <span
                v-if="tx.height === null"
                class="tag"
                data-tone="warn"
              >Pending</span>
              <small v-else>{{ d(tx.time, 'dateTime') }}</small>
              <small><code>{{ shortHash(tx.txid) }}</code></small>
            </span>
            <XmrAmount
              class="net"
              :atomic="tx.net"
              :rate="rate"
              fiat
              signed
            />
          </button>
        </li>
      </ul>
    </section>

    <section>
      <h2>Receive</h2>
      <AddressCard :addresses="ADDRESSES" />
    </section>

    <section>
      <h2>Send</h2>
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
          <button
            type="button"
            class="icon"
            aria-label="Scan QR code"
          ><BaseIcon name="scan" /></button>
        </div>
        <small class="message error">{{ recipientError }}</small>
      </label>
      <AmountInput
        v-model="amount"
        label="Amount"
        :currency="currency"
        :rate="rate"
        :max="balance"
        :error="amountError"
      />
      <small>Model value: {{ amount === null ? '—' : `${amount} pXMR` }}</small>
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
      <div class="card">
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
      <p>This is the exact amount, including the fee. You cannot cancel a payment after it is sent.</p>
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
      <label>
        Fiat currency
        <select v-model="currency">
          <option
            v-for="c in CURRENCIES"
            :key="c"
            :value="c"
          >{{ c }}</option>
        </select>
      </label>
      <FeePicker
        v-model="priority"
        :fees="FEES"
        :rate="rate"
      />
      <label>
        Restore height
        <input
          v-model="restoreHeight"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="!heightValid"
        >
        <small class="message error">{{ heightValid ? '' : 'Enter a block number in digits.' }}</small>
      </label>
      <button type="button">
        Rescan
      </button>
      <label>
        Derivation path
        <input
          v-model="derivationPath"
          class="mono"
          autocomplete="off"
          spellcheck="false"
        >
        <small class="message">A change opens a different wallet.</small>
      </label>
      <small>v0.0.0 (0000000)</small>
    </section>

    <BottomSheet
      :open="details !== null"
      @update:open="details = null"
    >
      <template v-if="details">
        <h2>{{ details.net > 0n ? 'Received' : 'Sent' }}</h2>
        <XmrAmount
          :atomic="details.net"
          :rate="rate"
          fiat
          signed
          exact
          display
        />
        <dl class="summary">
          <dt>Status</dt>
          <dd v-if="details.height === null">
            Pending
          </dd>
          <dd v-else>
            {{ daemonHeight - details.height + 1 }} confirmations
          </dd>
          <dt>Date</dt>
          <dd>{{ d(details.time, 'dateTime') }}</dd>
          <SummaryRecipients
            :outputs="details.outputs"
            :rate="rate"
          />
          <template v-if="details.fee !== null">
            <dt>Fee</dt>
            <dd>
              <XmrAmount
                :atomic="details.fee"
                :rate="rate"
                fiat
                exact
              />
            </dd>
            <dt>Total</dt>
            <dd>
              <XmrAmount
                :atomic="-details.net + details.fee"
                :rate="rate"
                fiat
                exact
              />
            </dd>
          </template>
          <dt>Transaction ID</dt>
          <dd class="copyable">
            <code>{{ details.txid }}</code>
            <CopyButton :value="details.txid" />
          </dd>
          <template v-if="details.paymentId">
            <dt>Payment ID</dt>
            <dd><code>{{ details.paymentId }}</code></dd>
          </template>
        </dl>
        <button
          type="button"
          @click="details = null"
        >
          Close
        </button>
      </template>
    </BottomSheet>

    <BottomSheet v-model:open="resultOpen">
      <h2>Sent</h2>
      <NoticeCard
        tone="info"
        title="Sent"
        icon="check"
      >
        <p>The network accepted the payment.</p>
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
      <p>Signing the transaction. Keep this tab open.</p>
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


.balance {
  --fill: var(--lavender);

  border-radius: var(--radius-hero);
}

.locked {
  display: flex;
  gap: var(--space-2);
}

.history {
  display: grid;
  gap: var(--gap);
  margin: 0;
  padding: 0;
  list-style: none;

}

/* A row is a button that opens the details, so the button look of the base styles is reset here. */
.tx {
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: var(--space-3);
  align-items: center;
  inline-size: 100%;
  padding: var(--space-4);
  font: inherit;
  letter-spacing: inherit;
  text-align: start;
  text-transform: none;

  &:hover {
    background: var(--soft-mist);
  }

  & .net {
    justify-items: end;
    text-align: end;
  }
}

.what {
  display: grid;
  gap: var(--space-1);
  justify-items: start;
  min-inline-size: 0;

  & small {
    white-space: nowrap;
  }

  /* The status tag takes the place of the date, so it keeps the height of a text line. */
  & .tag {
    block-size: calc(var(--text-body) * 1.39);
    padding-block: 0;
  }
}

/* On a narrow column the icon is hidden: the date and the txid need its room to stay on one line.
   The sign and the title still show the direction. */
@container (width < 20rem) {
  .tx {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .tx .direction {
    display: none;
  }
}

.direction {
  display: grid;
  place-items: center;
  inline-size: var(--tap);
  aspect-ratio: 1;
  border: var(--outline);
  border-radius: var(--radius-field);
  background: var(--paper);

  &[data-direction="in"] {
    background: var(--mint);
  }
}
</style>
