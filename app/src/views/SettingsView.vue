<script setup>
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { computed, ref } from 'vue';

import ForgetWallet from '../components/ForgetWallet.vue';
import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { formatNumber } from '../lib/amount.js';
import {
  current,
  rescan,
  state,
} from '../lib/session.js';

const { t } = useI18n();
const router = useRouter();
const { id } = current.value;

const height = ref(String(state.snapshot?.startHeight ?? ''));
const heightValid = computed(() => /^\d+$/.test(height.value.trim()));
const result = ref('');
const error = ref('');

async function start() {
  result.value = '';
  error.value = '';
  try {
    await rescan(Number(height.value.trim()));
    result.value = state.approvalNeeded
      ? t('server.approval')
      : t('settings.rescanDone', { height: formatNumber(state.snapshot.startHeight) });
  } catch (err) {
    error.value = t(errorKey(err));
  }
}
</script>

<template>
  <form
    class="settings"
    @submit.prevent="start"
  >
    <label>
      {{ t('restore.height') }}
      <input
        v-model="height"
        inputmode="numeric"
        autocomplete="off"
        :aria-invalid="!heightValid"
      >
      <small
        class="message"
        :class="{ error: !heightValid }"
      >{{ heightValid ? t('settings.heightHint') : t('restore.heightError') }}</small>
    </label>
    <NoticeCard
      v-if="result"
      tone="info"
    >
      <p>{{ result }}</p>
    </NoticeCard>
    <NoticeCard
      v-if="error"
      tone="error"
    >
      <p>{{ error }}</p>
    </NoticeCard>
    <button
      type="submit"
      :disabled="!heightValid || state.loading"
    >
      {{ t('settings.rescan') }}
    </button>
    <ForgetWallet
      :id="id"
      @forgotten="router.push('/')"
    />
  </form>
</template>

<style scoped>
.settings {
  display: grid;
  gap: var(--space-4);
}
</style>
