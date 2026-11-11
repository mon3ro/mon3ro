<script setup>
import { useI18n } from 'vue-i18n';

import BaseIcon from './BaseIcon.vue';
import XmrAmount from './XmrAmount.vue';
import { signedAmount } from '../lib/history.js';

defineProps({
  /** @type {import('vue').PropType<import('../lib/history.js').HistoryItem[]>} */
  items: { type: Array, required: true },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
});

defineEmits(['select']);

const { t, d } = useI18n();

function shortHash(hash) {
  return `${hash.slice(0, 6)}…${hash.slice(-6)}`;
}
</script>

<template>
  <p v-if="!items.length">
    {{ t('history.empty') }}
  </p>
  <ul
    v-else
    class="history"
  >
    <li
      v-for="item in items"
      :key="item.hash"
    >
      <button
        type="button"
        class="card tx"
        @click="$emit('select', item.hash)"
      >
        <span
          class="direction"
          role="img"
          :aria-label="item.direction === 'in' ? t('history.received') : t('history.sent')"
          :data-direction="item.direction"
        >
          <BaseIcon :name="item.direction === 'in' ? 'receive' : 'send'" />
        </span>
        <XmrAmount
          v-if="item.amount !== null"
          class="net"
          :atomic="signedAmount(item)"
          :rate="rate"
          fiat
          signed
        />
        <span
          v-else
          class="net"
        >{{ t('summary.hiddenAmount') }}</span>
        <span class="meta">
          <span
            v-if="item.height === null"
            class="tag"
            data-tone="warn"
          >{{ t('history.pending') }}</span>
          <small v-else>{{ d(item.time, 'dateTime') }}</small>
          <small><code>{{ shortHash(item.hash) }}</code></small>
        </span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
.history {
  display: grid;
  gap: var(--gap);
  margin: 0;
  padding: 0;
  list-style: none;
}

/* A row is a button that opens the details, so the button look of the base styles is reset here.
   The icon and the sign show the direction: the row has no title, the amount takes its line. */
.tx {
  grid-template:
    "direction net" auto
    "direction meta" auto / auto minmax(0, 1fr);
  gap: var(--space-1) var(--space-3);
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
    grid-area: net;
  }
}

.meta {
  display: grid;
  grid-area: meta;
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

/* On a narrow column the icon is hidden: the amount, the date and the txid need its room to stay on
   one line. The sign still shows the direction. */
@container (width < 20rem) {
  .tx {
    grid-template:
      "net" auto
      "meta" auto / minmax(0, 1fr);
  }

  .tx .direction {
    display: none;
  }
}

.direction {
  display: grid;
  grid-area: direction;
  place-items: center;
  inline-size: var(--tap);
  aspect-ratio: 1;
  border: var(--outline);
  border-radius: var(--radius-tile);
  background: var(--lavender);

  &[data-direction="in"] {
    background: var(--mint);
  }
}

</style>
