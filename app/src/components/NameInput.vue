<script setup>
import { useI18n } from 'vue-i18n';

import { MAX_NAME_LENGTH } from '../lib/wallet.js';

defineProps({
  /** DEFAULT_NAME_TEMPLATE while the screen does not know the id. */
  defaultName: { type: String, required: true },
});
const name = defineModel({ type: String, required: true });

const { t } = useI18n();
</script>

<template>
  <label>
    {{ t('name.label') }}
    <input
      v-model.trim="name"
      :maxlength="MAX_NAME_LENGTH"
      :placeholder="defaultName"
      autocomplete="off"
    >
    <small class="message">{{ t('name.hint') }}</small>
  </label>
</template>
