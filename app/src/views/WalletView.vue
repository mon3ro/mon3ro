<script setup>
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  computed,
  onMounted,
  onUnmounted,
} from 'vue';

import BaseIcon from '../components/BaseIcon.vue';
import NoticeCard from '../components/NoticeCard.vue';
import SyncNotice from '../components/SyncNotice.vue';
import TransactionList from '../components/TransactionList.vue';
import XmrAmount from '../components/XmrAmount.vue';
import { errorKey } from '../lib/errors.js';
import { formatNumber } from '../lib/amount.js';
import { refresh, state } from '../lib/session.js';

const { t } = useI18n();
const router = useRouter();
const scanText = computed(() => t('wallet.scan', {
  scanned: formatNumber(state.snapshot.scanned),
  height: formatNumber(state.snapshot.chainHeight),
}));

// The data changes while the tab is in the background.
function onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    refresh();
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
});
</script>

<template>
  <div class="wallet">
    <NoticeCard
      v-if="state.approvalNeeded"
      tone="warn"
    >
      <p>{{ t('server.approval') }}</p>
    </NoticeCard>
    <NoticeCard
      v-if="state.error"
      tone="error"
    >
      <p>{{ t(errorKey(state.error)) }}</p>
    </NoticeCard>
    <SyncNotice />

    <div
      v-if="state.snapshot"
      class="card balance"
    >
      <span class="tag">{{ t('wallet.balance') }}</span>
      <!-- TODO: fiat. -->
      <XmrAmount
        :atomic="state.snapshot.balance"
        display
      />
      <p class="locked">
        {{ t('wallet.locked') }} <XmrAmount :atomic="state.snapshot.locked" />
      </p>
      <progress
        :value="state.snapshot.scanned - state.snapshot.startHeight + 1"
        :max="Math.max(1, state.snapshot.chainHeight - state.snapshot.startHeight + 1)"
      />
      <small>{{ scanText }}</small>
    </div>
    <div class="row">
      <button
        type="button"
        class="primary"
        :disabled="!state.snapshot"
        @click="router.push('/send')"
      >
        <BaseIcon name="send" />{{ t('wallet.send') }}
      </button>
      <button
        type="button"
        @click="router.push('/receive')"
      >
        <BaseIcon name="receive" />{{ t('wallet.receive') }}
      </button>
      <button
        type="button"
        :disabled="state.loading"
        @click="refresh"
      >
        {{ t('wallet.refresh') }}
      </button>
      <button
        type="button"
        @click="router.push('/settings')"
      >
        {{ t('wallet.settings') }}
      </button>
    </div>
    <TransactionList
      v-if="state.snapshot"
      :items="state.snapshot.history"
    />
  </div>
</template>

<style scoped>
.wallet {
  display: grid;
  gap: var(--space-4);
}

.balance {
  --fill: var(--lavender);

  border-radius: var(--radius-hero);
}

.locked {
  display: flex;
  gap: var(--space-2);
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
</style>
