<script setup>
import { useI18n } from 'vue-i18n';

import XmrAmount from './XmrAmount.vue';

defineProps({
  /** Fee in piconero for each of the four priorities: the index is the priority, 0 is the lowest. */
  fees: { type: Array, required: true },
  /** @type {import('vue').PropType<import('../lib/amount.js').Rate | null>} */
  rate: { type: Object, default: null },
});
const priority = defineModel({ type: Number, default: 1 });

const LEVELS = ['slow', 'normal', 'fast', 'fastest'];

const { t } = useI18n();
</script>

<template>
  <fieldset>
    <legend>{{ t('fee.label') }}</legend>
    <label
      v-for="(fee, i) in fees"
      :key="i"
      class="option"
    >
      <input
        v-model="priority"
        type="radio"
        :value="i"
      >
      <span>{{ t(`fee.${LEVELS[i]}`) }}</span>
      <XmrAmount
        class="fee"
        :atomic="fee"
        :rate="rate"
        fiat
      />
    </label>
  </fieldset>
</template>

<style scoped>
fieldset {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-block-end: var(--space-2);
  padding: 0;
  font: 700 var(--text-label) / 1.2 var(--font-ui);
  letter-spacing: 0.032em;
  text-transform: uppercase;
}

.option {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-block-size: var(--tap);
  padding: var(--space-3) var(--space-4);
  border: var(--outline);
  border-radius: var(--radius-field);
  background: var(--paper);
  cursor: pointer;
  transition: background var(--dur) var(--ease);

  &:hover {
    background: var(--soft-mist);
  }

  &:has(:checked) {
    background: var(--carbon);
    color: var(--paper);

    & :deep(small) {
      color: color-mix(in srgb, var(--paper) 70%, transparent);
    }
  }

  &:has(:focus-visible) {
    outline: 2px solid var(--carbon);
    outline-offset: 2px;
  }

  & input {
    position: absolute;
    inset: 0;
    inline-size: auto;
    opacity: 0;
    pointer-events: none;
  }

  & .fee {
    text-align: end;
    text-transform: none;
    letter-spacing: normal;
    font-size: var(--text-body);
  }
}
</style>
