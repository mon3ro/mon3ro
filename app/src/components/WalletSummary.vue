<script setup>
import { useI18n } from 'vue-i18n';

import BaseIcon from './BaseIcon.vue';
import XmrAmount from './XmrAmount.vue';

defineProps({
  name: { type: String, required: true },
  balance: { type: BigInt, default: null },
  locked: { type: BigInt, default: 0n },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
  progress: { type: Number, default: 0 },
  progressText: { type: String, default: '' },
});

defineEmits(['send', 'receive']);

const { t } = useI18n();
</script>

<template>
  <section
    v-if="balance !== null"
    class="card summary-card"
  >
    <span
      class="sticker"
      aria-hidden="true"
    >ɱ</span>
    <span class="tag">{{ name }}</span>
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
  <div class="actions">
    <button
      type="button"
      class="primary"
      :disabled="balance === null"
      @click="$emit('send')"
    >
      <BaseIcon name="send" />{{ t('wallet.send') }}
    </button>
    <button
      type="button"
      @click="$emit('receive')"
    >
      <BaseIcon name="receive" />{{ t('wallet.receive') }}
    </button>
  </div>
</template>

<style scoped>
.summary-card {
  --fill: var(--lavender);

  position: relative;
  gap: var(--space-2);
  padding-block-start: var(--space-5);
  border-radius: var(--radius-hero);
}

.sticker {
  inset: calc(var(--space-3) * -1) var(--space-5) auto auto;
  inline-size: 3rem;
  block-size: 3rem;
  border-radius: var(--radius-tile);
  background: var(--sunburst);
  font-size: 1.5rem;
  rotate: 8deg;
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

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2);

  & button {
    min-block-size: calc(var(--tap) + var(--space-2));
  }
}
</style>
