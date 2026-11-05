<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import XmrAmount from './XmrAmount.vue';

const props = defineProps({
  /** @type {import('vue').PropType<import('../lib/transaction.js').ParsedOutput[]>} */
  outputs: { type: Array, required: true },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
});

const { t } = useI18n();
// Also unknown outputs: without the address the wallet cannot read the amount of an output.
const recipients = computed(() => props.outputs.filter((output) => (
  output.type === 'recipient' || output.type === 'unknown'
)));
</script>

<template>
  <template
    v-for="(output, i) in recipients"
    :key="i"
  >
    <dt>{{ recipients.length > 1 ? t('summary.recipientNumber', { n: i + 1 }) : t('summary.recipient') }}</dt>
    <dd v-if="output.type === 'recipient'">
      <code>{{ output.address }}</code>
    </dd>
    <dd v-else>
      {{ t('summary.stealthAddress') }}
    </dd>
    <dt>{{ t('summary.amount') }}</dt>
    <dd v-if="output.type === 'recipient'">
      <XmrAmount
        :atomic="output.amount"
        :rate="rate"
        fiat
        exact
      />
    </dd>
    <dd v-else>
      {{ t('summary.hiddenAmount') }}
    </dd>
  </template>
</template>
