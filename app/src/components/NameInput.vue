<script setup>
import { useI18n } from 'vue-i18n';

import BaseIcon from './BaseIcon.vue';
import { MAX_NAME_LENGTH } from '../lib/wallet.js';

defineProps({
  defaultName: { type: String, required: true },
  saved: { type: Boolean, default: false },
});
const name = defineModel({ type: String, required: true });

const { t } = useI18n();
</script>

<template>
  <label>
    {{ t('name.label') }}
    <span class="field-check">
      <input
        v-model.trim="name"
        :maxlength="MAX_NAME_LENGTH"
        :placeholder="defaultName"
        autocomplete="off"
      >
      <BaseIcon
        v-if="saved"
        name="check"
        class="done"
      />
    </span>
    <small class="message">{{ t('name.hint') }}</small>
  </label>
</template>
