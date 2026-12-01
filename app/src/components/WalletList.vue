<script setup>
import { useI18n } from 'vue-i18n';

import BaseIcon from './BaseIcon.vue';
import { walletName } from '../lib/wallet.js';

defineProps({
  /** @type {import('vue').PropType<import('../lib/session.js').SavedWallet[]>} */
  wallets: { type: Array, required: true },
  disabled: { type: Boolean, default: false },
});

defineEmits(['select', 'actions']);

const { t } = useI18n();
</script>

<template>
  <ul class="wallets">
    <li
      v-for="{ id, elsewhere } in wallets"
      :key="id"
      class="wallet"
    >
      <button
        type="button"
        class="open"
        :disabled="disabled"
        @click="$emit('select', id)"
      >
        {{ walletName(id) }}
        <span
          v-if="elsewhere"
          class="sticker mark"
          role="img"
          :title="t('start.openElsewhere')"
        >
          <BaseIcon name="unlock" />
        </span>
      </button>
      <button
        type="button"
        class="icon more"
        :aria-label="t('start.actions', { name: walletName(id) })"
        :disabled="disabled"
        @click="$emit('actions', id)"
      >
        <BaseIcon name="ellipsis" />
      </button>
    </li>
  </ul>
</template>

<style scoped>
.wallets {
  display: grid;
  /* Room for the sticker over the top edge of a row. */
  gap: var(--space-5);
  margin: 0;
  padding: 0;
  list-style: none;
}

.wallet {
  position: relative;
  /* The sticker lies over the actions button, but must stay under the bar of the page. */
  isolation: isolate;
}

/* The actions button lies over the end of the row. Centered, a long name would go under it. */
.open {
  justify-content: start;
  inline-size: 100%;
  padding-inline-end: calc(var(--tap) + var(--space-2));
}

/* It lies over the corner, so the row keeps its height. */
.mark {
  --icon-size: 1.25rem;

  z-index: 1;
  inset-block-start: calc(var(--space-3) * -1);
  inset-inline-end: calc(var(--space-2) * -1);
  inline-size: 1.875rem;
  block-size: 1.875rem;
  /* On this small tile --radius-tile would make a circle. */
  border-radius: var(--radius-field);
  background: var(--sunburst);
  rotate: 8deg;
}

.more {
  position: absolute;
  inset-block: 0;
  inset-inline-end: var(--space-2);
  block-size: var(--tap);
  margin-block: auto;
  border-color: transparent;
  background: transparent;
  /* It has the height of the row: on hover the circle must not cover the outline of the row. */
  background-clip: padding-box;

  &:hover:not(:disabled) {
    background-color: var(--soft-mist);
  }
}
</style>
