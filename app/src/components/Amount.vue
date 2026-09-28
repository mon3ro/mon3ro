<script setup>
import { computed } from 'vue';

import {
  atomicToFiat, formatFiat, formatXmr,
} from '../lib/amount.js';

const props = defineProps({
  atomic: { type: BigInt, required: true },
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
</script>

<template>
  <span
    class="amount"
    :class="{ display, exact }"
  >
    <span class="xmr">{{ sign }}{{ formatXmr(abs, { exact }) }}&nbsp;XMR</span>
    <small v-if="fiat">≈ {{ rate ? formatFiat(atomicToFiat(abs, rate), rate.currency) : '—' }}</small>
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
  overflow-wrap: anywhere;
}

.display {
  gap: var(--space-2);

  /* Display glyphs are taller than a 0.9 line box and cover the fiat line below. */
  & .xmr {
    font: 700 condensed var(--text-display) / 1 var(--font-display);
  }

  /* All 12 decimals are about 2 times longer than a short amount: a smaller size keeps them on
     one line in a phone-wide column or sheet. */
  &.exact .xmr {
    font-size: clamp(1.75rem, 9cqi, 3rem);
  }
}
</style>
