<script setup>
import { useI18n } from 'vue-i18n';
import { ref, watch } from 'vue';

import BottomSheet from './BottomSheet.vue';
import NoticeCard from './NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { forget } from '../lib/session.js';
import { walletName } from '../lib/wallet.js';

const props = defineProps({
  id: { type: String, required: true },
});
const open = defineModel('open', { type: Boolean, default: false });

const { t } = useI18n();
const busy = ref(false);
const error = ref('');

// One sheet serves different wallets: the error of the last one must not stay.
watch(open, (value) => {
  if (value) {
    error.value = '';
  }
});

async function confirm() {
  busy.value = true;
  error.value = '';
  try {
    await forget(props.id);
    open.value = false;
  } catch (err) {
    console.error(err);
    error.value = t(errorKey(err));
  }
  busy.value = false;
}
</script>

<template>
  <BottomSheet
    v-model:open="open"
    :closable="!busy"
  >
    <h2>{{ t('forget.title') }}</h2>
    <span class="tag">{{ walletName(id) }}</span>
    <NoticeCard tone="warn">
      <p>{{ t('forget.warning') }}</p>
    </NoticeCard>
    <NoticeCard
      v-if="error"
      tone="error"
    >
      <p>{{ error }}</p>
    </NoticeCard>
    <button
      type="button"
      class="primary"
      :disabled="busy"
      @click="confirm"
    >
      {{ t('forget.confirm') }}
    </button>
    <button
      type="button"
      :disabled="busy"
      @click="open = false"
    >
      {{ t('forget.cancel') }}
    </button>
  </BottomSheet>
</template>
