<script setup>
import { useI18n } from 'vue-i18n';

import XmrAmount from './XmrAmount.vue';

defineProps({
  name: { type: String, required: true },
  balance: { type: BigInt, default: null },
  locked: { type: BigInt, default: 0n },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
  /** Null while the wallet loads: the bar runs. */
  progress: { type: Number, default: 0 },
  progressText: { type: String, default: '' },
});

const { t } = useI18n();
</script>

<template>
  <section class="card summary-card">
    <span
      class="sticker"
      aria-hidden="true"
    >ɱ</span>
    <span class="tag name">{{ name }}</span>
    <span class="label">{{ t('wallet.balance') }}</span>
    <XmrAmount
      :atomic="balance"
      :rate="rate"
      fiat
      display
    />
    <p
      v-if="locked > 0n"
      class="tag locked"
    >
      {{ t('wallet.locked') }} <XmrAmount :atomic="locked" />
    </p>
    <div class="sync">
      <progress :value="progress" />
      <small>{{ progressText }}</small>
    </div>
  </section>
</template>

<style scoped>
.summary-card {
  --fill: var(--lavender);
  --sticker-size: 3rem;

  position: relative;
  gap: var(--space-2);
  padding-block-start: var(--space-5);
  border-radius: var(--radius-hero);
}

.sticker {
  inset: calc(var(--space-3) * -1) var(--space-5) auto auto;
  inline-size: var(--sticker-size);
  block-size: var(--sticker-size);
  border-radius: var(--radius-tile);
  background: var(--sunburst);
  font-size: 1.5rem;
  rotate: 8deg;
}

/* The sticker lies over the end of this row: it can cover the end padding of the tag, but not the name. */
.name {
  margin-inline-end: calc(var(--sticker-size) - var(--space-3));
}

.label {
  margin-block-start: var(--space-3);
}

.locked {
  margin-block-start: var(--space-1);
  text-transform: none;
  letter-spacing: normal;
}

.sync {
  display: grid;
  gap: var(--space-2);
  margin-block-start: var(--space-3);
  padding-block-start: var(--space-4);
  border-block-start: var(--outline);

  & small {
    font-size: var(--text-fiat);
  }
}
</style>
