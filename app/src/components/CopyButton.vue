<script setup>
import { useI18n } from 'vue-i18n';

import BaseIcon from './BaseIcon.vue';
import { doneCheck } from '../composables/helpers.js';

const props = defineProps({
  value: { type: String, required: true },
});

const { t } = useI18n();
const check = doneCheck();

async function copy() {
  try {
    await navigator.clipboard.writeText(props.value);
    check.show();
  } catch {
    check.hide();
  }
}
</script>

<!-- Only the icon shows the result: a new label would change the button width. -->
<template>
  <button
    type="button"
    @click="copy"
  >
    <BaseIcon
      :name="check.shown ? 'check' : 'copy'"
      :class="{ done: check.shown }"
    />
    {{ t('action.copy') }}
  </button>
</template>
