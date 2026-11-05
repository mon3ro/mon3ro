<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  ref,
  watch,
} from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import AmountInput from '../components/AmountInput.vue';
import BottomSheet from '../components/BottomSheet.vue';
import CopyButton from '../components/CopyButton.vue';
import FeePicker from '../components/FeePicker.vue';
import NoticeCard from '../components/NoticeCard.vue';
import SyncNotice from '../components/SyncNotice.vue';
import XmrAmount from '../components/XmrAmount.vue';
import { DEFAULT_PRIORITY, parseAddress } from '../lib/send.js';
import {
  build,
  preview,
  state,
  submit,
} from '../lib/session.js';

import { errorKey } from '../lib/errors.js';

const { t } = useI18n();
const router = useRouter();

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

const recipient = computed(() => {
  try {
    return parseAddress(text.value);
  } catch {
    return null;
  }
});
const recipients = computed(() => built.value?.parsed.outputs.filter((output) => (
  output.type === 'recipient' || output.type === 'unknown'
)) ?? []);
const addressError = computed(() => (text.value.trim() && !recipient.value ? t('send.errors.address') : ''));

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

// Leaving during the build or the submission hides its result from the user.
onBeforeRouteLeave(() => !signing.value && !busy.value);

async function paste() {
  text.value = (await navigator.clipboard.readText()).trim();
}

async function next() {
  signing.value = true;
  error.value = '';
  try {
    built.value = await build(recipient.value, sweep.value ? null : amount.value, priority.value);
    step.value = 'summary';
  } catch (err) {
    error.value = t(errorKey(err, 'send.errors.build'));
  }
  signing.value = false;
}

async function send() {
  busy.value = true;
  try {
    const answer = await submit(built.value.bytes);
    result.value = answer.accepted ? { kind: 'sent' } : { kind: 'rejected', reason: answer.reason };
  } catch {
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
    router.push('/wallet');
  }
}
</script>

<template>
  <div class="send">
    <template v-if="step === 'form'">
      <SyncNotice />
      <label>
        {{ t('send.address') }}
        <div class="row">
          <input
            v-model="text"
            class="mono"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            :aria-invalid="Boolean(addressError)"
          >
          <button
            type="button"
            @click="paste"
          >{{ t('send.paste') }}</button>
        </div>
        <small class="message error">{{ addressError }}</small>
      </label>
      <AmountInput
        v-model="amount"
        :label="t('send.amount')"
        :currency="state.settings.currency"
        :rate="state.rate"
        :max="max"
        :error="amountError"
        @max="sweep = true"
      />
      <small v-if="partial">{{ t('send.maxPartial') }}</small>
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
        {{ t('send.next') }}
      </button>
    </template>

    <template v-else-if="built">
      <dl class="card summary">
        <template v-if="recipients.length">
          <dt>{{ t('summary.to') }}</dt>
          <dd
            v-for="(output, i) in recipients"
            :key="i"
            class="recipient"
          >
            <template v-if="output.type === 'recipient'">
              <code>{{ output.address }}</code>
              <XmrAmount
                :atomic="output.amount"
                exact
              />
            </template>
            <template v-else>
              <span>{{ t('summary.stealthAddress') }}</span>
              <span>{{ t('summary.hiddenAmount') }}</span>
            </template>
          </dd>
        </template>
        <dt>{{ t('summary.amount') }}</dt>
        <dd>
          <XmrAmount
            :atomic="built.parsed.amount"
            :rate="state.rate"
            fiat
            exact
          />
        </dd>
        <dt>{{ t('summary.fee') }}</dt>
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
      <p>{{ t('send.confirm') }}</p>
      <button
        type="button"
        class="primary"
        :disabled="busy"
        @click="send"
      >
        {{ t('send.send') }}
      </button>
    </template>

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
        {{ t('common.close') }}
      </button>
    </BottomSheet>
  </div>
</template>

<style scoped>
.send {
  display: grid;
  gap: var(--space-4);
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
