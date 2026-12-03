<script setup>
import { useI18n } from 'vue-i18n';

defineProps({
  /** The screen decides: an empty field can take a default. */
  invalid: { type: Boolean, default: false },
  hint: { type: String, required: true },
});
const height = defineModel({ type: String, required: true });

const { t } = useI18n();
</script>

<template>
  <label>
    {{ t('height.label') }}
    <input
      v-model.trim="height"
      inputmode="numeric"
      autocomplete="off"
      :aria-invalid="invalid"
    >
    <small
      class="message"
      :class="{ error: invalid }"
    >{{ invalid ? t('height.invalid') : hint }}</small>
  </label>
</template>
