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
import XmrAmount from '../components/XmrAmount.vue';
import { formatNumber } from '../lib/amount.js';

const { t, locale } = useI18n();

// Static sample data. The words and addresses are the BIP39 test vector "abandon ... about".
const ADDRESS = '41zKDTC9HEKJC3uwDW8K6mg5XCgczYKph4ZZLMcibQkFXdKWLp1F53UYoWPAwgD7XHeGZPLnQnGZ2dpbPmfS5RmP8Tq5uWn';
const SUBADDRESS = '85hXRhy1ybwhtaK8nMGwwvYonZPkZBTNXByyw3wT7mMz2cbHpqTjhyCVosSAkUNDY8RXSjGywptAy979ArfdLmyTDUY1aRq';
const WORDS = [...Array(11).fill('abandon'), 'about'];
const TXID = '5f3c8e2a9b7d4f1e6a0c3b8d2e7f9a1c4b6d8e0f2a3c5b7d9e1f3a5c7b9d1e3f';
const FEES = [30_720_000n, 122_880_000n, 614_400_000n, 12_288_000_000n];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY'];

const hasRate = ref(true);

const currency = ref('USD');
const rate = computed(() => (hasRate.value
  ? { currency: currency.value, perXmr: currency.value === 'JPY' ? 46800n : 31240n }
  : null));

const amount = ref(/** @type {bigint | null} */ (null));
const balance = 2_503_781_250_000n;
const amountError = computed(() => (amount.value !== null && amount.value > balance ? t('send.tooMuch') : ''));
const priority = ref(1);

const recipient = ref('');
const recipientError = computed(() => (recipient.value && !/^[1-9A-HJ-NP-Za-km-z]{95,106}$/.test(recipient.value)
  ? t('send.badAddress')
  : ''));
async function paste() {
  recipient.value = (await navigator.clipboard.readText()).trim();
}

const mnemonic = ref('');
const mnemonicError = computed(() => {
  const words = mnemonic.value.trim().split(/\s+/).length;
  return mnemonic.value.trim() && ![12, 15, 18, 21, 24].includes(words) ? t('restore.mnemonicError') : '';
});
const restoreHeight = ref('3512960');
const heightValid = computed(() => /^\d+$/.test(restoreHeight.value.trim()));
const derivationPath = ref("m/44'/128'/0'");
const paymentId = ref('');
const paymentIdError = computed(() => (paymentId.value && !/^[0-9a-f]{16}$/i.test(paymentId.value)
  ? t('receive.paymentIdError')
  : ''));
function generatePaymentId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  paymentId.value = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const confirmed = ref(false);

const scanned = 3_517_420;
const daemonHeight = 3_518_000;

const history = [
  {
    txid: TXID, net: 1_250_000_000_000n, height: 3_517_380, time: 1_790_320_000,
  },
  {
    txid: TXID.split('').reverse().join(''), net: -350_000_000_000n, height: null, time: 1_790_340_000,
    recipients: [{ address: SUBADDRESS, amount: 200_000_000_000n }, { address: ADDRESS, amount: 149_877_120_000n }],
  },
  {
    txid: TXID.replace(/a/g, 'b'), net: -100_000_000_000n, height: 3_516_900, time: 1_790_260_000,
    paymentId: '1f2e3d4c5b6a7980', recipients: [{ address: ADDRESS, amount: undefined }],
  },
];

const details = ref(null);
const detailsSheet = ref(null);
function openDetails(tx) {
  details.value = tx;
  detailsSheet.value.open();
}

// The same 6 characters at each end as the bold parts of an address: enough to know a hash again.
function shortHash(hash) {
  return `${hash.slice(0, 6)}…${hash.slice(-6)}`;
}

function formatDate(time) {
  return new Intl.DateTimeFormat(locale.value, {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(time * 1000);
}

// The flow of a real send: the transaction is signed first, the summary shows the signed
// transaction, and "Send" sends the same bytes.
const summary = ref(null);
const signSheet = ref(null);
const resultSheet = ref(null);
function sign() {
  signSheet.value.open();
  setTimeout(() => {
    signSheet.value.close();
    summary.value.scrollIntoView();
  }, 3000);
}

</script>

<template>
  <div class="design">
    <div class="controls row">
      <button
        v-for="code in ['en', 'ru']"
        :key="code"
        type="button"
        :class="{ primary: locale === code }"
        @click="locale = code"
      >
        {{ code }}
      </button>
      <button
        type="button"
        :aria-pressed="hasRate"
        @click="hasRate = !hasRate"
      >
        {{ hasRate ? t('design.rateOn') : t('design.rateOff') }}
      </button>
    </div>

    <section class="type">
      <h2>{{ t('design.type') }}</h2>
      <h1>{{ t('design.display') }}</h1>
      <h2>{{ t('design.title2') }}</h2>
      <p>{{ t('design.body') }}</p>
      <small>{{ t('design.muted') }}</small>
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
      <h2>{{ t('design.buttons') }}</h2>
      <button
        type="button"
        class="primary"
      >
        {{ t('start.create') }}
      </button>
      <button type="button">
        {{ t('start.restore') }}
      </button>
      <button
        type="button"
        disabled
      >
        {{ t('confirm.continue') }}
      </button>
      <div class="row">
        <button
          type="button"
          class="icon"
          :aria-label="t('nav.back')"
        >
          <BaseIcon name="arrow-left" />
        </button>
        <button type="button">
          <BaseIcon name="send" />{{ t('wallet.send') }}
        </button>
        <button type="button">
          <BaseIcon name="receive" />{{ t('wallet.receive') }}
        </button>
        <button type="button">
          {{ t('wallet.refresh') }}
        </button>
      </div>
    </section>

    <section>
      <h2>{{ t('design.notices') }}</h2>
      <div
        class="card notice"
        data-tone="warn"
      >
        <span class="tag">{{ t('notice.important') }}</span>
        <p>{{ t('create.viewKey') }}</p>
      </div>
      <div
        class="card notice"
        data-tone="warn"
      >
        <span class="tag">{{ t('notice.important') }}</span>
        <p>{{ t('backup.warning') }}</p>
      </div>
      <div
        class="card notice"
        data-tone="info"
      >
        <span class="tag">{{ t('notice.info') }}</span>
        <p>{{ t('rescan.pending') }}</p>
      </div>
      <div
        class="card notice"
        data-tone="info"
      >
        <span class="tag"><BaseIcon name="check" />{{ t('result.sentTitle') }}</span>
        <p>{{ t('result.sent') }}</p>
      </div>
      <div
        class="card notice"
        data-tone="error"
      >
        <span class="tag"><BaseIcon name="alert" />{{ t('notice.error') }}</span>
        <p>{{ t('result.rejected', { reason: 'double spend' }) }}</p>
      </div>
      <div
        class="card notice"
        data-tone="warn"
      >
        <span class="tag"><BaseIcon name="alert" />{{ t('notice.important') }}</span>
        <p>{{ t('result.noResponse') }}</p>
      </div>
    </section>

    <section>
      <h2>{{ t('design.restore') }}</h2>
      <label>
        {{ t('restore.mnemonic') }}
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
        {{ t('restore.height') }}
        <input
          v-model="restoreHeight"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="!heightValid"
        >
        <small
          class="message"
          :class="{ error: !heightValid }"
        >{{ heightValid ? t('restore.heightHint') : t('restore.heightError') }}</small>
      </label>
      <button
        type="button"
        class="primary"
      >
        {{ t('start.restore') }}
      </button>
    </section>

    <section>
      <h2>{{ t('design.backup') }}</h2>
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
        {{ t('confirm.continue') }}
      </button>
    </section>

    <section>
      <h2>{{ t('design.wallet') }}</h2>
      <div class="card balance">
        <span class="tag">{{ t('wallet.balance') }}</span>
        <XmrAmount
          :atomic="balance"
          :rate="rate"
          fiat
          display
        />
        <p class="locked">
          {{ t('wallet.locked') }} <XmrAmount :atomic="120_000_000_000n" />
        </p>
        <progress
          :value="scanned + 1 - 3_512_960"
          :max="daemonHeight - 3_512_960"
        />
        <small>
          {{ t('wallet.scan', { scanned: formatNumber(scanned + 1), height: formatNumber(daemonHeight) }) }}
        </small>
      </div>
      <div class="row">
        <button
          type="button"
          class="primary"
        >
          <BaseIcon name="send" />{{ t('wallet.send') }}
        </button>
        <button type="button">
          <BaseIcon name="receive" />{{ t('wallet.receive') }}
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
            @click="openDetails(tx)"
          >
            <span
              class="direction"
              :data-direction="tx.net > 0n ? 'in' : 'out'"
            >
              <BaseIcon :name="tx.net > 0n ? 'receive' : 'send'" />
            </span>
            <span class="what">
              <b>{{ tx.net > 0n ? t('history.received') : t('history.sent') }}</b>
              <span
                v-if="tx.height === null"
                class="tag"
                data-tone="warn"
              >{{ t('history.pending') }}</span>
              <small v-else>{{ formatDate(tx.time) }}</small>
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
      <h2>{{ t('design.receive') }}</h2>
      <AddressCard
        :address="ADDRESS"
        :label="t('receive.primary')"
      />
      <AddressCard
        :address="SUBADDRESS"
        :label="t('receive.subaddress')"
      />
      <label>
        {{ t('receive.paymentId') }}
        <div class="row nowrap">
          <input
            v-model="paymentId"
            class="mono"
            maxlength="16"
            autocomplete="off"
            spellcheck="false"
            :aria-invalid="Boolean(paymentIdError)"
          >
          <button
            type="button"
            @click="generatePaymentId"
          >{{ t('receive.generate') }}</button>
        </div>
        <small class="message error">{{ paymentIdError }}</small>
      </label>
    </section>

    <section>
      <h2>{{ t('design.send') }}</h2>
      <label>
        {{ t('send.address') }}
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
          >{{ t('send.paste') }}</button>
          <button
            type="button"
            class="icon"
            :aria-label="t('send.scan')"
          ><BaseIcon name="scan" /></button>
        </div>
        <small class="message error">{{ recipientError }}</small>
      </label>
      <AmountInput
        v-model="amount"
        :label="t('send.amount')"
        :currency="currency"
        :rate="rate"
        :max="balance"
        :error="amountError"
      />
      <small>{{ t('design.model') }}: {{ amount === null ? '—' : `${amount} pXMR` }}</small>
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
        {{ t('send.next') }}
      </button>
    </section>

    <section ref="summary">
      <h2>{{ t('design.summary') }}</h2>
      <dl class="card summary">
        <dt>{{ t('summary.to') }}</dt>
        <dd><code>{{ SUBADDRESS }}</code></dd>
        <dt>{{ t('summary.amount') }}</dt>
        <dd>
          <XmrAmount
            :atomic="350_000_000_000n"
            :rate="rate"
            fiat
            exact
          />
        </dd>
        <dt>{{ t('summary.fee') }}</dt>
        <dd>
          <XmrAmount
            :atomic="FEES[priority]"
            :rate="rate"
            fiat
            exact
          />
        </dd>
        <dt>{{ t('summary.total') }}</dt>
        <dd>
          <XmrAmount
            :atomic="350_000_000_000n + FEES[priority]"
            :rate="rate"
            fiat
            exact
          />
        </dd>
        <dt>{{ t('summary.change') }}</dt>
        <dd>
          <XmrAmount
            :atomic="2_153_658_370_000n"
            exact
          />
        </dd>
        <dt>{{ t('summary.inputs') }}</dt>
        <dd>2</dd>
        <dt>{{ t('summary.txid') }}</dt>
        <dd><code>{{ TXID }}</code></dd>
        <dt>{{ t('summary.size') }}</dt>
        <dd>{{ t('summary.bytes', { n: formatNumber(1_527) }) }}</dd>
      </dl>
      <p>{{ t('confirm.text') }}</p>
      <button
        type="button"
        class="primary"
        @click="resultSheet.open()"
      >
        {{ t('send.send') }}
      </button>
    </section>

    <section>
      <h2>{{ t('design.settings') }}</h2>
      <label>
        {{ t('settings.currency') }}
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
        {{ t('restore.height') }}
        <input
          v-model="restoreHeight"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="!heightValid"
        >
        <small class="message error">{{ heightValid ? '' : t('restore.heightError') }}</small>
      </label>
      <button type="button">
        {{ t('settings.rescan') }}
      </button>
      <label>
        {{ t('settings.path') }}
        <input
          v-model="derivationPath"
          class="mono"
          autocomplete="off"
          spellcheck="false"
        >
        <small class="message">{{ t('settings.pathHint') }}</small>
      </label>
    </section>

    <BottomSheet ref="detailsSheet">
      <template v-if="details">
        <h2>{{ details.net > 0n ? t('history.received') : t('history.sent') }}</h2>
        <XmrAmount
          :atomic="details.net"
          :rate="rate"
          fiat
          signed
          exact
          display
        />
        <dl class="summary">
          <dt>{{ t('history.status') }}</dt>
          <dd v-if="details.height === null">
            {{ t('history.pending') }}
          </dd>
          <dd v-else>
            {{ t('history.confirmed', { height: formatNumber(details.height) }) }}
          </dd>
          <dt>{{ t('history.date') }}</dt>
          <dd>{{ formatDate(details.time) }}</dd>
          <dt>{{ t('summary.txid') }}</dt>
          <dd class="copyable">
            <code>{{ details.txid }}</code>
            <CopyButton :value="details.txid" />
          </dd>
          <template v-if="details.recipients">
            <dt>{{ t('summary.to') }}</dt>
            <dd
              v-for="r in details.recipients"
              :key="r.address"
              class="recipient"
            >
              <code>{{ r.address }}</code>
              <XmrAmount
                v-if="r.amount !== undefined"
                :atomic="r.amount"
                :rate="rate"
                fiat
                exact
              />
              <small v-else>{{ t('history.unknownAmount') }}</small>
            </dd>
          </template>
          <template v-if="details.paymentId">
            <dt>{{ t('history.paymentId') }}</dt>
            <dd><code>{{ details.paymentId }}</code></dd>
          </template>
        </dl>
        <button
          type="button"
          @click="detailsSheet.close()"
        >
          {{ t('history.close') }}
        </button>
      </template>
    </BottomSheet>

    <BottomSheet ref="resultSheet">
      <h2>{{ t('result.sentTitle') }}</h2>
      <div
        class="card notice"
        data-tone="info"
      >
        <span class="tag"><BaseIcon name="check" />{{ t('result.sentTitle') }}</span>
        <p>{{ t('result.sent') }}</p>
      </div>
      <dl class="summary">
        <dt>{{ t('summary.txid') }}</dt>
        <dd class="copyable">
          <code>{{ TXID }}</code>
          <CopyButton :value="TXID" />
        </dd>
      </dl>
      <button
        type="button"
        class="primary"
        @click="resultSheet.close()"
      >
        {{ t('history.close') }}
      </button>
    </BottomSheet>

    <BottomSheet
      ref="signSheet"
      :closable="false"
    >
      <h2>{{ t('sign.title') }}</h2>
      <progress />
      <p>{{ t('sign.text') }}</p>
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

/* On a narrow column the sign and the title already show the direction, and the icon takes the
   room that the date and the txid need to stay on one line. */
@container (width < 20rem) {
  .tx {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .tx .direction {
    display: none;
  }
}

.recipient,
.copyable {
  display: grid;
  gap: var(--space-1);
}

.copyable button {
  justify-self: start;
  margin-block-start: var(--space-1);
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

.summary {
  margin: 0;
  gap: var(--space-1);

  & dt {
    font: 700 var(--text-label) / 1.2 var(--font-ui);
    letter-spacing: 0.032em;
    text-transform: uppercase;
    color: var(--muted);
  }

  & dd {
    margin: 0 0 var(--space-3);

    &:last-child {
      margin-block-end: 0;
    }
  }
}
</style>
