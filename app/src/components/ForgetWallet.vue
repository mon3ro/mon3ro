<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

import BottomSheet from './BottomSheet.vue';
import NoticeCard from './NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { remove } from '../lib/vault.js';
import { signOut } from '../lib/session.js';

const props = defineProps({
  id: { type: String, required: true },
});
const emit = defineEmits(['forgotten']);

const { t } = useI18n();
const sheet = ref(null);
const busy = ref(false);
const error = ref('');

async function forget() {
  busy.value = true;
  error.value = '';
  try {
    await remove(props.id);
    signOut();
    sheet.value.close();
    emit('forgotten');
  } catch (err) {
    error.value = t(errorKey(err));
  }
  busy.value = false;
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
