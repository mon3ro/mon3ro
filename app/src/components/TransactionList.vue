<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  ref,
  watch,
} from 'vue';

import BaseIcon from './BaseIcon.vue';
import BottomSheet from './BottomSheet.vue';
import CopyButton from './CopyButton.vue';
import SummaryRecipients from './SummaryRecipients.vue';
import XmrAmount from './XmrAmount.vue';

const props = defineProps({
  /** @type {import('vue').PropType<import('../lib/history.js').HistoryItem[]>} */
  items: { type: Array, required: true },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
  /** The last block of the chain. */
  chainHeight: { type: Number, required: true },
});

const { t, d } = useI18n();
// The hash and not the record: each update of the wallet makes new records.
const selectedHash = ref(/** @type {string | null} */ (null));
const details = computed(() => props.items.find((item) => item.hash === selectedHash.value) ?? null);

// Without this the sheet opens by itself when a record that left the history comes back.
watch(details, (item) => {
  if (!item) {
    selectedHash.value = null;
  }
});

function open(item) {
  selectedHash.value = item.hash;
}

/** @param {import('../lib/history.js').HistoryItem} item - with an amount */
function signedAmount(item) {
  return item.direction === 'out' ? -item.amount : item.amount;
}

function shortHash(hash) {
  return `${hash.slice(0, 6)}…${hash.slice(-6)}`;
}

/**
 * As in wallet2, the block of the transaction is its first confirmation.
 * @param {import('../lib/history.js').HistoryItem} item - in a block
 * @returns {number}
 */
function confirmations(item) {
  return props.chainHeight - item.height + 1;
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
        @click="open(item)"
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

  <BottomSheet
    :open="details !== null"
    @update:open="selectedHash = null"
  >
    <template v-if="details">
      <h2>{{ details.direction === 'in' ? t('history.received') : t('history.sent') }}</h2>
      <XmrAmount
        v-if="details.amount !== null"
        :atomic="signedAmount(details)"
        :rate="rate"
        fiat
        signed
        exact
        display
      />
      <p v-else>
        {{ t('summary.hiddenAmount') }}
      </p>
      <dl class="summary">
        <dt>{{ t('history.status') }}</dt>
        <dd v-if="details.height === null">
          {{ t('history.pending') }}
        </dd>
        <dd v-else>
          {{ t('history.confirmations', confirmations(details)) }}
        </dd>
        <template v-if="details.time !== null">
          <dt>{{ t('history.date') }}</dt>
          <dd>{{ d(details.time, 'dateTime') }}</dd>
        </template>
        <SummaryRecipients
          :outputs="details.outputs"
          :rate="rate"
        />
        <template v-if="details.fee !== null">
          <dt>{{ t('summary.fee') }}</dt>
          <dd>
            <XmrAmount
              :atomic="details.fee"
              :rate="rate"
              fiat
              exact
            />
          </dd>
        </template>
        <template v-if="details.amount !== null && details.fee !== null">
          <dt>{{ t('summary.total') }}</dt>
          <dd>
            <XmrAmount
              :atomic="details.amount + details.fee"
              :rate="rate"
              fiat
              exact
            />
          </dd>
        </template>
        <dt>{{ t('summary.txid') }}</dt>
        <dd class="copyable">
          <code>{{ details.hash }}</code>
          <CopyButton :value="details.hash" />
        </dd>
      </dl>
      <button
        type="button"
        @click="selectedHash = null"
      >
        {{ t('common.close') }}
      </button>
    </template>
  </BottomSheet>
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
