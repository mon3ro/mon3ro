<script setup>
import { useI18n } from 'vue-i18n';

import BaseIcon from './BaseIcon.vue';
import { state } from '../lib/session.js';

const { t } = useI18n();
</script>

<template>
  <span
    class="tag"
    role="status"
    :data-tone="state.error ? 'warn' : undefined"
  >
    <BaseIcon :name="state.error ? 'alert' : 'check'" />
    {{ state.error ? t('status.offline') : t('status.online') }}
  </span>
</template>
