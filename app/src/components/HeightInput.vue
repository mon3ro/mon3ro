<script setup>
import { useI18n } from 'vue-i18n';

import BaseIcon from './BaseIcon.vue';

defineProps({
  /** The screen decides: an empty field can take a default. */
  invalid: { type: Boolean, default: false },
  hint: { type: String, required: true },
  saved: { type: Boolean, default: false },
});
const height = defineModel({ type: String, required: true });

const { t } = useI18n();
</script>

<template>
  <label>
    {{ t('height.label') }}
    <span class="field-check">
      <input
        v-model.trim="height"
        inputmode="numeric"
        autocomplete="off"
        :aria-invalid="invalid"
      >
      <BaseIcon
        v-if="saved"
        name="check"
        class="done"
      />
    </span>
    <small
      class="message"
      :class="{ error: invalid }"
    >{{ invalid ? t('height.invalid') : hint }}</small>
  </label>
</template>
