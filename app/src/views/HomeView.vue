<script setup>
import StartView from './StartView.vue';
import WalletView from './WalletView.vue';
import { state } from '../lib/session.js';
</script>

<template>
  <WalletView v-if="state.id" />
  <StartView v-else />
</template>
