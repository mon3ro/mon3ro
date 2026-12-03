<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

import NoticeCard from './NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { state, sync } from '../lib/session.js';

const { t } = useI18n();
const error = ref('');

async function unlock() {
  error.value = '';
  try {
    await sync();
  } catch (err) {
    console.error(err);
    error.value = t(errorKey(err));
  }
}
</script>

<template>
  <NoticeCard
    v-if="state.keysNeeded"
    tone="warn"
    :title="t('sync.notSynced')"
  >
    <p>{{ t('sync.notice') }}</p>
    <p v-if="error">
      {{ error }}
    </p>
    <button
      type="button"
      :disabled="state.loading"
      @click="unlock"
    >
      {{ t('common.unlock') }}
    </button>
  </NoticeCard>
</template>
