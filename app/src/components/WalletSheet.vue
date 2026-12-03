<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

import BottomSheet from './BottomSheet.vue';
import ForgetWallet from './ForgetWallet.vue';
import NoticeCard from './NoticeCard.vue';

defineProps({
  id: { type: String, required: true },
  name: { type: String, required: true },
  /** Of the last unlock: it takes the place of the slot. */
  error: { type: String, default: '' },
  /** The wallet is open in another tab. */
  elsewhere: { type: Boolean, default: false },
});
const open = defineModel('open', { type: Boolean, default: false });

defineEmits(['unlock']);

const { t } = useI18n();
const forgetOpen = ref(false);

function showForget() {
  open.value = false;
  forgetOpen.value = true;
}
</script>

<template>
  <BottomSheet v-model:open="open">
    <h2>{{ t('start.unlockTitle') }}</h2>
    <span class="tag">{{ name }}</span>
    <NoticeCard
      v-if="error"
      tone="error"
    >
      <p>{{ error }}</p>
    </NoticeCard>
    <slot v-else />
    <NoticeCard
      v-if="elsewhere"
      tone="info"
    >
      <p>{{ t('start.elsewhere') }}</p>
    </NoticeCard>
    <button
      type="button"
      class="primary"
      @click="$emit('unlock')"
    >
      {{ t('common.unlock') }}
    </button>
    <button
      type="button"
      @click="showForget"
    >
      {{ t('forget.button') }}
    </button>
    <button
      type="button"
      @click="open = false"
    >
      {{ t('common.close') }}
    </button>
  </BottomSheet>
  <ForgetWallet
    :id="id"
    v-model:open="forgetOpen"
    :name="name"
  />
</template>
