<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  ref,
  useId,
  watch,
} from 'vue';

import BaseIcon from './BaseIcon.vue';
import {
  XMR_DECIMALS,
  atomicToFiat,
  fiatDecimals,
  fiatToAtomic,
  formatFiat,
  formatField,
  formatXmr,
  groupDecimal,
  parseDecimal,
  toDecimal,
  trimDecimal,
} from '../lib/amount.js';

const props = defineProps({
  label: { type: String, required: true },
  /** The fiat currency of the wallet. It is known also when the rate is not. */
  currency: { type: String, required: true },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
  /** @type {import('vue').PropType<bigint | null>} */
  max: { type: BigInt, default: null },
  error: { type: String, default: '' },
});
const atomic = defineModel({ type: /** @type {import('vue').PropType<bigint | null>} */ (BigInt), default: null });
const emit = defineEmits(['max']);

const { t } = useI18n();
const id = useId();
const inFiat = ref(false);
const text = ref('');
// Own copy of the amount: a model set by the parent reads back the new value only after the
// parent renders again, so a switch right after input would show the old amount.
const amount = ref(atomic.value);

// The rate can disappear while the field is in fiat, so fiat mode also needs a rate.
const fiat = computed(() => inFiat.value && props.rate !== null);
const decimals = computed(() => (fiat.value ? fiatDecimals(props.currency) : XMR_DECIMALS));
const parsed = computed(() => parseDecimal(text.value, decimals.value));

// Only typed text sets the amount. A switch or Max only rewrites the text from the amount, so the
// amount does not drift through rounding in the other currency.
function onInput(event) {
  text.value = formatField(event.target);
  const { value } = parsed;
  amount.value = value !== null && fiat.value ? fiatToAtomic(value, props.rate) : value;
  atomic.value = amount.value;
}

function showAmount() {
  if (amount.value === null) {
    text.value = '';
    return;
  }
  text.value = groupDecimal(trimDecimal(fiat.value
    ? toDecimal(atomicToFiat(amount.value, props.rate), decimals.value)
    : toDecimal(amount.value, XMR_DECIMALS)));
}

watch(atomic, (value) => {
  if (value !== amount.value) {
    amount.value = value;
    showAmount();
  }
});

watch(() => props.rate, (rate) => {
  if (inFiat.value) {
    inFiat.value = rate !== null;
    showAmount();
  }
});

const converted = computed(() => {
  if (!props.rate) {
    return t('amount.noRate');
  }
  const value = amount.value ?? 0n;
  if (fiat.value) {
    return `≈ ${formatXmr(value)} XMR`;
  }
  return `≈ ${formatFiat(atomicToFiat(value, props.rate), props.currency)}`;
});

const message = computed(() => {
  if (text.value.trim() && parsed.value === null) {
    return t('amount.invalid');
  }
  return props.error;
});

function toggle() {
  inFiat.value = !inFiat.value;
  showAmount();
}

function fillMax() {
  inFiat.value = false;
  amount.value = props.max;
  atomic.value = props.max;
  showAmount();
  emit('max');
}
</script>

<template>
  <div class="amount-input">
    <label :for="id">{{ label }}</label>
    <div
      class="card field"
      :class="{ invalid: message }"
    >
      <div class="value">
        <input
          :id="id"
          :value="text"
          inputmode="decimal"
          autocomplete="off"
          placeholder="0"
          :aria-invalid="Boolean(message)"
          :aria-describedby="`${id}-converted ${id}-message`"
          @input="onInput"
        >
        <span class="unit">{{ fiat ? currency : 'XMR' }}</span>
      </div>
      <small :id="`${id}-converted`">{{ converted }}</small>
      <div class="actions">
        <button
          type="button"
          :disabled="!rate"
          :aria-label="t('amount.switch')"
          @click="toggle"
        >
          <BaseIcon name="exchange" />{{ fiat ? 'XMR' : currency }}
        </button>
        <button
          v-if="max !== null"
          type="button"
          @click="fillMax"
        >
          {{ t('amount.max') }}
        </button>
      </div>
    </div>
    <small
      :id="`${id}-message`"
      class="message error"
      role="alert"
    >{{ message }}</small>
  </div>
</template>

<style scoped>
.amount-input {
  display: grid;
  gap: var(--space-2);
  container-type: inline-size;
}

.field {
  gap: var(--space-2);
  padding: var(--space-4);
  border-radius: var(--radius-field);

  /* One 2px line, like the focus of other fields. */
  &:focus-within {
    outline: 1px solid var(--carbon);
    outline-offset: 0;
  }

  &.invalid {
    border-color: var(--ember);
    outline-color: var(--ember);
  }
}

.value {
  display: flex;
  gap: var(--space-3);
  align-items: baseline;
  /* Smaller than --text-display: 12 decimals of XMR must fit a phone width. */
  font: 700 condensed clamp(2rem, 10cqi, 3.5rem) / 1 var(--font-display);
  font-variant-numeric: tabular-nums;

  & input {
    flex: 1;
    min-inline-size: 0;
    min-block-size: 0;
    /* Bold digits have a negative side bearing: without padding the first digit is cut. */
    padding: 0 0.05em;
    border: 0;
    border-radius: 0;
    outline: 0;
    background: transparent;
    font: inherit;
    font-variant-numeric: inherit;
  }
}

/* A fixed room for any 3-letter code, so the field keeps its width when the currency changes. */
.unit {
  flex: none;
  inline-size: 1.8em;
  color: var(--muted);
  text-align: end;
}

.field > small {
  font-size: var(--text-fiat);
}

.actions {
  display: flex;
  gap: var(--space-2);
  justify-content: space-between;

  /* The switch label changes between currency codes: a fixed width keeps the button still. */
  & button {
    min-inline-size: 6.5rem;
  }
}
</style>
