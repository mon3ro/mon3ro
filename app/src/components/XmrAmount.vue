<script setup>
import { computed } from 'vue';

import {
  atomicToFiat,
  formatFiat,
  formatXmr,
} from '../lib/amount.js';

const props = defineProps({
  /** Null while the amount is not known: shows "—". */
  atomic: { type: BigInt, default: null },
  /** Shows the fiat line. Without a rate the line stays as "≈ —", so the layout does not change. */
  fiat: Boolean,
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
  exact: Boolean,
  signed: Boolean,
  display: Boolean,
});

const sign = computed(() => {
  if (!props.signed || props.atomic === 0n) {
    return '';
  }
  return props.atomic > 0n ? '+' : '−';
});
const abs = computed(() => (props.atomic < 0n ? -props.atomic : props.atomic));
const value = computed(() => {
  if (props.atomic === null) {
    return '—';
  }
  return `${sign.value}${formatXmr(abs.value, { exact: props.exact })}`;
});
const chars = computed(() => `${value.value} XMR`.length);
</script>

<template>
  <span
    class="amount"
    :class="{ display }"
    :style="{ '--chars': chars }"
  >
    <span class="xmr">{{ value }}&nbsp;XMR</span>
    <small v-if="fiat">≈ {{ rate && atomic !== null ? formatFiat(atomicToFiat(abs, rate), rate) : '—' }}</small>
  </span>
</template>

<style scoped>
/* The fiat line is a step smaller and set apart from the XMR line: at one size and without a gap
   the two lines read as one block. */
.amount {
  display: grid;
  gap: var(--space-1);
  font-variant-numeric: tabular-nums;

  & small {
    font-size: var(--text-fiat);
  }
}

.xmr {
  font-weight: 700;
  white-space: nowrap;
}

.display {
  gap: var(--space-2);
  container-type: inline-size;

  /* Not the tight line height of the headings: with it the digits overlap the fiat line below. */
  & .xmr {
    font: 700 condensed clamp(1rem, 100cqi / (var(--chars) * var(--display-digit-width)), var(--text-display)) / 1
      var(--font-display);
  }
}
</style>
