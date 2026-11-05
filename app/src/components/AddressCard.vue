<script setup>
import encodeQR from 'qr';
import { useI18n } from 'vue-i18n';
import { computed, ref } from 'vue';

import BaseIcon from './BaseIcon.vue';
import CopyButton from './CopyButton.vue';

const props = defineProps({
  addresses: { type: Array, required: true },
});

const { t } = useI18n();
const index = ref(0);
const shown = computed(() => props.addresses[index.value]);
const qr = computed(() => encodeQR(`monero:${shown.value.address}`, 'svg'));

function step(delta) {
  index.value = (index.value + delta + props.addresses.length) % props.addresses.length;
}
</script>

<template>
  <div class="card address">
    <div class="pager">
      <button
        type="button"
        class="icon"
        :aria-label="t('address.previous')"
        @click="step(-1)"
      >
        <BaseIcon name="arrow-left" />
      </button>
      <h2 aria-live="polite">
        {{ shown.label }}
      </h2>
      <button
        type="button"
        class="icon"
        :aria-label="t('address.next')"
        @click="step(1)"
      >
        <BaseIcon name="arrow-right" />
      </button>
    </div>
    <!-- The QR code is the main way to hand over an address, so it is always shown. -->
    <!-- The markup comes from the QR library for the wallet's own address, not from user input. -->
    <!-- eslint-disable vue/no-v-html -->
    <div
      class="qr"
      aria-hidden="true"
      v-html="qr"
    />
    <!-- eslint-enable vue/no-v-html -->
    <code class="address-text">{{ shown.address }}</code>
    <CopyButton
      class="copy primary"
      :value="shown.address"
    />
  </div>
</template>

<style scoped>
/* Mint is the colour of incoming funds, as on the received rows of the history. */
.address {
  --fill: var(--mint);

  gap: var(--space-4);
  border-radius: var(--radius-hero);
}

.pager {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: var(--space-2);
  align-items: center;
  text-align: center;

  /* Two lines are kept: on a narrow phone a long name wraps, and the card must not change height between addresses. */
  & h2 {
    display: grid;
    align-content: center;
    min-block-size: 2lh;
  }
}

.qr {
  justify-self: center;
  inline-size: min(100%, 16rem);
  aspect-ratio: 1;
  padding: var(--space-4);
  border: var(--outline);
  border-radius: var(--radius-card);
  background: var(--paper);

  & :deep(svg) {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    fill: var(--carbon);
  }
}

/* The address sits in a white box like a read-only field, so it reads as the thing to copy. */
.address-text {
  padding: var(--space-3) var(--space-4);
  border: var(--outline);
  border-radius: var(--radius-field);
  background: var(--paper);
}

.copy {
  inline-size: 100%;
}
</style>
