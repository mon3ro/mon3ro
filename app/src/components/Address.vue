<script setup>
import { useI18n } from 'vue-i18n';

import CopyButton from './CopyButton.vue';

defineProps({
  address: { type: String, required: true },
  label: { type: String, default: '' },
});

const { t } = useI18n();
</script>

<template>
  <div class="card address">
    <span
      v-if="label"
      class="tag"
    >{{ label }}</span>
    <!-- The QR code is the main way to hand over an address, so it is always shown. -->
    <div class="qr">
      {{ t('address.qrPlaceholder') }}
    </div>
    <code>{{ address }}</code>
    <CopyButton
      class="copy"
      :value="address"
    />
  </div>
</template>

<style scoped>
.qr {
  display: grid;
  place-items: center;
  justify-self: center;
  inline-size: min(100%, 14rem);
  aspect-ratio: 1;
  border: var(--outline);
  border-radius: var(--radius-card);
  color: var(--muted);
}

.copy {
  justify-self: start;
}
</style>
