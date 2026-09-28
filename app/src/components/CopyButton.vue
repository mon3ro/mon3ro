<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

import Icon from './Icon.vue';

const props = defineProps({
  value: { type: String, required: true },
});

const { t } = useI18n();
const copied = ref(false);

async function copy() {
  await navigator.clipboard.writeText(props.value);
  copied.value = true;
  setTimeout(() => { copied.value = false; }, 1500);
}
</script>

<!-- Only the icon shows the result: a new label would change the button width. -->
<template>
  <button
    type="button"
    @click="copy"
  >
    <Icon :name="copied ? 'check' : 'copy'" />
    {{ t('address.copy') }}
  </button>
</template>
