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
import WalletSummary from '../components/WalletSummary.vue';
import { errorKey } from '../lib/errors.js';
import { walletName } from '../lib/wallet.js';
import { refresh, state } from '../lib/session.js';

const { t } = useI18n();
const router = useRouter();
const scanLeft = computed(() => state.snapshot.chainHeight - state.snapshot.scanned);
const scanProgress = computed(() => {
  const {
    scanned,
    startHeight,
    chainHeight,
  } = state.snapshot;
  return scanLeft.value > 0 ? (scanned - startHeight + 1) / (chainHeight - startHeight + 1) : 1;
});
const scanText = computed(() => {
  const start = state.snapshot.startHeight;
  return scanLeft.value > 0
    ? t('wallet.scanning', { start, left: scanLeft.value }, scanLeft.value)
    : t('wallet.scanned', { start });
});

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
    <Teleport to="#bar-actions">
      <button
        type="button"
        class="icon"
        :aria-label="t('wallet.refresh')"
        :aria-disabled="state.loading"
        @click="refresh"
      >
        <BaseIcon
          name="refresh"
          :class="{ spin: state.loading }"
        />
      </button>
      <button
        type="button"
        class="icon"
        :aria-label="t('wallet.settings')"
        @click="router.push('/settings')"
      >
        <BaseIcon name="gear" />
      </button>
    </Teleport>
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

    <WalletSummary
      :name="walletName(state.id)"
      :balance="state.snapshot?.balance ?? null"
      :locked="state.snapshot?.locked"
      :rate="state.rate"
      :progress="state.snapshot ? scanProgress : 0"
      :progress-text="state.snapshot ? scanText : ''"
      @send="router.push('/send')"
      @receive="router.push('/receive')"
    />
    <h2
      v-if="state.snapshot"
      class="activity"
    >
      {{ t('wallet.activity') }}
    </h2>
    <TransactionList
      v-if="state.snapshot"
      :items="state.snapshot.history"
      :rate="state.rate"
      :chain-height="state.snapshot.chainHeight"
    />
  </div>
</template>

<style scoped>
.wallet {
  display: grid;
  gap: var(--space-4);
}

.activity {
  margin-block-start: var(--space-4);
}

@media (prefers-reduced-motion: no-preference) {
  .spin {
    animation: spin 1s linear infinite;
  }
}

@keyframes spin {
  to {
    rotate: 1turn;
  }
}
</style>
