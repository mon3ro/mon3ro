<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  ref,
  useId,
  watch,
} from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import AmountInput from '../components/AmountInput.vue';
import BaseIcon from '../components/BaseIcon.vue';
import BottomSheet from '../components/BottomSheet.vue';
import CopyButton from '../components/CopyButton.vue';
import FeePicker from '../components/FeePicker.vue';
import NoticeCard from '../components/NoticeCard.vue';
import QrScanner from '../components/QrScanner.vue';
import SummaryRecipients from '../components/SummaryRecipients.vue';
import SyncNotice from '../components/SyncNotice.vue';
import XmrAmount from '../components/XmrAmount.vue';
import {
  DEFAULT_PRIORITY,
  normalizeAddress,
  parseAddress,
} from '../lib/send.js';
import {
  build,
  preview,
  state,
  submit,
} from '../lib/session.js';

import { errorKey } from '../lib/errors.js';
import { parseUri } from '../lib/uri.js';

const STEPS = ['form', 'summary'];

const { t } = useI18n();
const router = useRouter();
const id = useId();

const step = ref(/** @type {'form' | 'summary'} */ ('form'));
const text = ref('');
const amount = ref(/** @type {bigint | null} */ (null));
// "Max": the amount follows the fee level and sends all that fits in one transaction.
const sweep = ref(false);
const priority = ref(DEFAULT_PRIORITY);
const built = ref(/** @type {import('../lib/send.js').Built | null} */ (null));
/** @typedef {{kind: 'sent'} | {kind: 'rejected', reason: string} | {kind: 'noAnswer'}} Result */
const result = ref(/** @type {Result | null} */ (null));
const error = ref('');
const signing = ref(false);
const busy = ref(false);
const scanning = ref(false);
const pasteError = ref('');

const address = computed(() => normalizeAddress(text.value));
const recipient = computed(() => {
  try {
    return parseAddress(address.value);
  } catch {
    return null;
  }
});
const addressError = computed(() => (address.value && !recipient.value ? t('address.invalid') : ''));

const sweeps = computed(() => state.snapshot && recipient.value && preview(recipient.value, null));
const previews = computed(() => {
  if (!state.snapshot || !recipient.value) {
    return null;
  }
  return sweep.value ? sweeps.value : preview(recipient.value, amount.value ?? 0n);
});
const fees = computed(() => (previews.value ?? []).map((item, i) => item.fee ?? sweeps.value[i].fee ?? 0n));
const max = computed(() => sweeps.value?.[priority.value].amount ?? null);
const amountError = computed(() => {
  const selected = previews.value?.[priority.value];
  if (!amount.value || !selected?.error) {
    return '';
  }
  return t(`send.errors.${selected.error}`);
});
const ready = computed(() => (
  state.snapshot && recipient.value && amount.value > 0n && !amountError.value && !state.keysNeeded && !state.loading
));
const partial = computed(() => sweep.value && sweeps.value?.[priority.value].partial);

watch(max, (value) => {
  if (sweep.value) {
    amount.value = value;
  }
});
watch(amount, (value) => {
  if (sweep.value && value !== max.value) {
    sweep.value = false;
  }
});
watch(text, () => {
  pasteError.value = '';
});
watch(address, (value) => {
  let uri;
  try {
    uri = parseUri(value);
    parseAddress(uri.address);
  } catch {
    return;
  }
  text.value = uri.address;
  if (uri.amount !== null) {
    sweep.value = false;
    amount.value = uri.amount;
  }
}, { flush: 'sync' });

// Leaving during the build or the submission hides its result from the user.
onBeforeRouteLeave(() => !signing.value && !busy.value);

async function paste() {
  pasteError.value = '';
  try {
    text.value = await navigator.clipboard.readText();
  } catch {
    pasteError.value = t('clipboard.denied');
  }
}

async function next() {
  signing.value = true;
  error.value = '';
  try {
    built.value = await build(recipient.value, sweep.value ? null : amount.value, priority.value);
    step.value = 'summary';
  } catch (err) {
    console.error(err);
    error.value = t(errorKey(err, 'send.errors.build'));
  }
  signing.value = false;
}

async function send() {
  busy.value = true;
  try {
    const answer = await submit(built.value.bytes);
    result.value = answer.accepted ? { kind: 'sent' } : { kind: 'rejected', reason: answer.reason };
  } catch (err) {
    console.error(err);
    result.value = { kind: 'noAnswer' };
  }
  busy.value = false;
}

// After a rejection the user builds a new transaction from fresh data.
function closeResult() {
  const { kind } = result.value;
  result.value = null;
  if (kind === 'rejected') {
    built.value = null;
    step.value = 'form';
  } else {
    router.push('/');
  }
}
</script>

<template>
  <div class="send">
    <header class="intro">
      <span
        class="tag"
        data-tone="warn"
      >{{ t('common.step', { n: STEPS.indexOf(step) + 1, total: STEPS.length }) }}</span>
      <h2 class="display">
        {{ t(`send.headings.${step}`) }}
      </h2>
    </header>
    <template v-if="step === 'form'">
      <SyncNotice />
      <div class="address">
        <label :for="id">{{ t('address.recipient') }}</label>
        <div class="row">
          <input
            :id="id"
            v-model="text"
            class="mono"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            :aria-invalid="Boolean(addressError)"
            :aria-describedby="`${id}-message`"
          >
          <button
            type="button"
            @click="paste"
          >
            {{ t('action.paste') }}
          </button>
          <button
            type="button"
            class="icon"
            :aria-label="t('nav.scan')"
            @click="scanning = true"
          >
            <BaseIcon name="scan" />
          </button>
        </div>
        <small
          :id="`${id}-message`"
          class="message error"
          role="alert"
        >{{ pasteError || addressError }}</small>
      </div>
      <AmountInput
        v-model="amount"
        :currency="state.settings.currency"
        :rate="state.rate"
        :max="max"
        :error="amountError"
        @max="sweep = true"
      />
      <small v-if="partial">{{ t('amount.maxPartial') }}</small>
      <FeePicker
        v-if="previews"
        v-model="priority"
        :fees="fees"
        :rate="state.rate"
      />
      <NoticeCard
        v-if="error"
        tone="error"
      >
        <p>{{ error }}</p>
      </NoticeCard>
      <button
        type="button"
        class="primary"
        :disabled="!ready"
        @click="next"
      >
        {{ t('action.next') }}
      </button>
    </template>

    <template v-else-if="built">
      <div class="card review">
        <XmrAmount
          :atomic="built.parsed.amount"
          :rate="state.rate"
          fiat
          exact
          display
        />
        <dl class="summary">
          <SummaryRecipients
            :outputs="built.parsed.outputs"
            :rate="state.rate"
          />
          <dt>{{ t('fee.label') }}</dt>
          <dd>
            <XmrAmount
              :atomic="built.parsed.fee"
              :rate="state.rate"
              fiat
              exact
            />
          </dd>
          <dt>{{ t('summary.total') }}</dt>
          <dd>
            <XmrAmount
              :atomic="built.parsed.amount + built.parsed.fee"
              :rate="state.rate"
              fiat
              exact
            />
          </dd>
          <dt>{{ t('summary.inputs') }}</dt>
          <dd>{{ built.parsed.inputs.length }}</dd>
          <dt>{{ t('summary.txid') }}</dt>
          <dd><code>{{ built.txid }}</code></dd>
        </dl>
      </div>
      <p>{{ t('send.confirm') }}</p>
      <button
        type="button"
        class="primary"
        :disabled="busy"
        @click="send"
      >
        {{ t('action.send') }}
      </button>
      <progress v-if="busy" />
    </template>

    <QrScanner
      v-model:open="scanning"
      @scan="text = $event"
    />

    <BottomSheet
      :open="signing"
      :closable="false"
    >
      <h2>{{ t('sign.title') }}</h2>
      <progress />
      <p>{{ t('sign.text') }}</p>
    </BottomSheet>

    <BottomSheet
      :open="result !== null"
      :closable="false"
    >
      <template v-if="result?.kind === 'sent'">
        <h2>{{ t('result.sentTitle') }}</h2>
        <NoticeCard
          tone="info"
          :title="t('result.sentTitle')"
          icon="check"
        >
          <p>{{ t('result.sent') }}</p>
        </NoticeCard>
        <dl class="summary">
          <dt>{{ t('summary.txid') }}</dt>
          <dd class="copyable">
            <code>{{ built.txid }}</code>
            <CopyButton :value="built.txid" />
          </dd>
        </dl>
      </template>
      <NoticeCard
        v-else-if="result?.kind === 'rejected'"
        tone="error"
        icon="alert"
      >
        <p>{{ t('result.rejected', { reason: result.reason }) }}</p>
      </NoticeCard>
      <NoticeCard
        v-else-if="result"
        tone="warn"
        icon="alert"
      >
        <p>{{ t('result.noResponse') }}</p>
      </NoticeCard>
      <button
        type="button"
        class="primary"
        @click="closeResult"
      >
        {{ t('action.close') }}
      </button>
    </BottomSheet>
  </div>
</template>

<style scoped>
.send {
  display: grid;
  gap: var(--space-4);
}

.address {
  display: grid;
  gap: var(--space-2);
}

.row {
  display: flex;
  gap: var(--space-2);
  align-items: center;

  & input {
    flex: 1;
    min-inline-size: 0;
  }
}

</style>
