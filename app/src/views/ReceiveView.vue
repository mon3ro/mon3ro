<script setup>
import { useI18n } from 'vue-i18n';

import AddressCard from '../components/AddressCard.vue';
import { state } from '../lib/session.js';

const { t } = useI18n();
const { address, subaddress } = state;

const addresses = [
  { address, label: t('address.primary') },
  { address: subaddress, label: t('address.subaddress') },
];
</script>

<template>
  <AddressCard :addresses="addresses" />
</template>
