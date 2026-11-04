<script setup>
import { useI18n } from 'vue-i18n';

import AddressCard from '../components/AddressCard.vue';
import { current } from '../lib/session.js';

const { t } = useI18n();
const { address, subaddress } = current.value;

const addresses = [
  { address, label: t('receive.primary') },
  { address: subaddress, label: t('receive.subaddress') },
];
</script>

<template>
  <AddressCard :addresses="addresses" />
</template>
