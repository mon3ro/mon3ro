<script setup>
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  computed,
  onMounted,
  onUnmounted,
  ref,
  watch,
} from 'vue';

import BaseIcon from '../components/BaseIcon.vue';
import NoticeCard from '../components/NoticeCard.vue';
import SyncNotice from '../components/SyncNotice.vue';
import TransactionDetails from '../components/TransactionDetails.vue';
import TransactionList from '../components/TransactionList.vue';
import WalletSummary from '../components/WalletSummary.vue';
import { errorKey } from '../lib/errors.js';
import { walletName } from '../lib/wallet.js';
import {
  nextHeight,
  refresh,
  state,
} from '../lib/session.js';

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
const progress = computed(() => {
  if (state.loading) {
    return null;
  }
  return state.snapshot ? scanProgress.value : 0;
});
const progressText = computed(() => {
  if (state.loading) {
    return t('wallet.updating');
  }
  return state.snapshot ? scanText.value : '';
});
// The hash and not the record: each update of the wallet makes new records.
const selectedHash = ref(/** @type {string | null} */ (null));
const selected = computed(() => state.snapshot?.history.find((item) => item.hash === selectedHash.value) ?? null);

// Without this the sheet opens by itself when a record that left the history comes back.
watch(selected, (item) => {
  if (!item) {
    selectedHash.value = null;
  }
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
        :title="t('wallet.height', { height: nextHeight - 1 })"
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
      :progress="progress"
      :progress-text="progressText"
    />
    <div class="actions">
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
    </div>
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
      @select="selectedHash = $event"
    />
    <TransactionDetails
      v-if="state.snapshot"
      :item="selected"
      :rate="state.rate"
      :chain-height="state.snapshot.chainHeight"
      @close="selectedHash = null"
    />
  </div>
</template>

<style scoped>
.wallet {
  display: grid;
  gap: var(--space-4);
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2);

  & button {
    min-block-size: calc(var(--tap) + var(--space-2));
  }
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
