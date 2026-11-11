<script setup>
import { useI18n } from 'vue-i18n';

import BottomSheet from './BottomSheet.vue';
import CopyButton from './CopyButton.vue';
import SummaryRecipients from './SummaryRecipients.vue';
import XmrAmount from './XmrAmount.vue';
import { signedAmount } from '../lib/history.js';

const props = defineProps({
  /** @type {import('vue').PropType<import('../lib/history.js').HistoryItem | null>} */
  item: { type: Object, default: null },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
  /** The last block of the chain. */
  chainHeight: { type: Number, required: true },
});

defineEmits(['close']);

const { t, d } = useI18n();

/**
 * As in wallet2, the block of the transaction is its first confirmation.
 * @param {import('../lib/history.js').HistoryItem} tx - in a block
 * @returns {number}
 */
function confirmations(tx) {
  return props.chainHeight - tx.height + 1;
}
</script>

<template>
  <BottomSheet
    :open="item !== null"
    @update:open="$emit('close')"
  >
    <template v-if="item">
      <h2>{{ item.direction === 'in' ? t('history.received') : t('history.sent') }}</h2>
      <XmrAmount
        v-if="item.amount !== null"
        :atomic="signedAmount(item)"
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
        <dd v-if="item.height === null">
          {{ t('history.pending') }}
        </dd>
        <dd v-else>
          {{ t('history.confirmations', confirmations(item)) }}
        </dd>
        <template v-if="item.time !== null">
          <dt>{{ t('history.date') }}</dt>
          <dd>{{ d(item.time, 'dateTime') }}</dd>
        </template>
        <SummaryRecipients
          :outputs="item.outputs"
          :rate="rate"
        />
        <template v-if="item.fee !== null">
          <dt>{{ t('summary.fee') }}</dt>
          <dd>
            <XmrAmount
              :atomic="item.fee"
              :rate="rate"
              fiat
              exact
            />
          </dd>
        </template>
        <template v-if="item.amount !== null && item.fee !== null">
          <dt>{{ t('summary.total') }}</dt>
          <dd>
            <XmrAmount
              :atomic="item.amount + item.fee"
              :rate="rate"
              fiat
              exact
            />
          </dd>
        </template>
        <dt>{{ t('summary.txid') }}</dt>
        <dd class="copyable">
          <code>{{ item.hash }}</code>
          <CopyButton :value="item.hash" />
        </dd>
      </dl>
      <button
        type="button"
        @click="$emit('close')"
      >
        {{ t('common.close') }}
      </button>
    </template>
  </BottomSheet>
</template>
