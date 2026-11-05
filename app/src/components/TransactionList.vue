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
import XmrAmount from './XmrAmount.vue';

const props = defineProps({
  /** @type {import('vue').PropType<import('../lib/history.js').HistoryItem[]>} */
  items: { type: Array, required: true },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
});

const { t, d } = useI18n();
// The hash and not the record: each update of the wallet makes new records.
const selectedHash = ref(/** @type {string | null} */ (null));
const details = computed(() => props.items.find((item) => item.hash === selectedHash.value) ?? null);
// Also unknown outputs: without the address the wallet cannot read the amount of an output.
const recipients = computed(() => details.value?.outputs.filter((output) => (
  output.type === 'recipient' || output.type === 'unknown'
)) ?? []);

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

function formatDate(time) {
  return d(time, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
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
          <small v-else>{{ formatDate(item.time) }}</small>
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
          {{ t('history.confirmed', { height: details.height }) }}
        </dd>
        <template v-if="details.time !== null">
          <dt>{{ t('history.date') }}</dt>
          <dd>{{ formatDate(details.time) }}</dd>
        </template>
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
        <dt>{{ t('summary.txid') }}</dt>
        <dd class="copyable">
          <code>{{ details.hash }}</code>
          <CopyButton :value="details.hash" />
        </dd>
        <template v-if="details.fee !== null">
          <dt>{{ t('summary.fee') }}</dt>
          <dd>
            <XmrAmount
              :atomic="details.fee"
              exact
            />
          </dd>
        </template>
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
  border-radius: var(--radius-field);
  background: var(--paper);

  &[data-direction="in"] {
    background: var(--mint);
  }
}

</style>
