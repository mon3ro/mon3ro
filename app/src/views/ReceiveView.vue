<script setup>
import { useI18n } from 'vue-i18n';

import AddressCard from '../components/AddressCard.vue';
import { current } from '../lib/session.js';

const { t } = useI18n();
const { address, subaddress } = current.value;
</script>

<template>
  <div class="receive">
    <AddressCard
      :address="address"
      :label="t('receive.primary')"
    />
    <AddressCard
      :address="subaddress"
      :label="t('receive.subaddress')"
    />
  </div>
</template>

<style scoped>
.receive {
  display: grid;
  gap: var(--space-4);
}
</style>
