<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

import BottomSheet from './BottomSheet.vue';
import NoticeCard from './NoticeCard.vue';
import { remove } from '../lib/vault.js';
import { signOut } from '../lib/session.js';

const props = defineProps({
  id: { type: String, required: true },
});
const emit = defineEmits(['forgotten']);

const { t } = useI18n();
const sheet = ref(null);
const busy = ref(false);

async function forget() {
  busy.value = true;
  await remove(props.id);
  signOut();
  busy.value = false;
  sheet.value.close();
  emit('forgotten');
}
</script>

<template>
  <button
    type="button"
    @click="sheet.open()"
  >
    {{ t('forget.button') }}
  </button>
  <BottomSheet ref="sheet">
    <h2>{{ t('forget.title') }}</h2>
    <NoticeCard tone="warn">
      <p>{{ t('forget.warning') }}</p>
    </NoticeCard>
    <button
      type="button"
      class="primary"
      :disabled="busy"
      @click="forget"
    >
      {{ t('forget.confirm') }}
    </button>
    <button
      type="button"
      @click="sheet.close()"
    >
      {{ t('forget.cancel') }}
    </button>
  </BottomSheet>
</template>
