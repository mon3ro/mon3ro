<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  onMounted,
  ref,
} from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import {
  DEFAULT_PATH,
  isValidMnemonic,
  normalizeMnemonic,
} from '../lib/keys.js';
import { create, ids } from '../lib/session.js';
import { defaultRestoreHeight, isHeight } from '../lib/wallet.js';

const WORD_COUNTS = [12, 15, 18, 21, 24];

const { t } = useI18n();
const router = useRouter();

if (ids.value.length) {
  router.replace('/');
}

const mnemonic = ref('');
const height = ref('');
const invalid = ref(false);
const busy = ref(false);
const error = ref('');

const mnemonicError = computed(() => {
  const words = normalizeMnemonic(mnemonic.value);
  if (words && !WORD_COUNTS.includes(words.split(' ').length)) {
    return t('restore.errors.wordCount');
  }
  return invalid.value ? t('restore.errors.phrase') : '';
});
const heightValid = computed(() => isHeight(height.value));
// The field is empty until the default height comes from the server: this is not an error.
const heightError = computed(() => height.value.trim() !== '' && !heightValid.value);

onMounted(async () => {
  try {
    height.value = String(await defaultRestoreHeight());
  } catch {
    error.value = t('error.network');
  }
});

onBeforeRouteLeave(() => !busy.value);

function secretFromForm() {
  const words = normalizeMnemonic(mnemonic.value);
  invalid.value = !isValidMnemonic(words);
  if (mnemonicError.value || !heightValid.value) {
    return null;
  }
  return {
    type: 'bip39',
    mnemonic: words,
    path: DEFAULT_PATH,
  };
}

async function restore() {
  const secret = secretFromForm();
  if (!secret) {
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    await create(secret, { height: Number(height.value.trim()) }, { isNew: false });
  } catch (err) {
    error.value = t(errorKey(err));
    return;
  } finally {
    busy.value = false;
  }
  router.push('/');
}
</script>

<template>
  <form
    class="restore"
    @submit.prevent="restore"
  >
    <header class="intro">
      <h2 class="display">
        {{ t('restore.heading') }}
      </h2>
    </header>
    <label>
      {{ t('restore.mnemonic') }}
      <textarea
        v-model="mnemonic"
        rows="3"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        :aria-invalid="Boolean(mnemonicError)"
        @input="invalid = false"
      />
      <small class="message error">{{ mnemonicError }}</small>
    </label>
    <label>
      {{ t('restore.height') }}
      <input
        v-model="height"
        inputmode="numeric"
        autocomplete="off"
        :aria-invalid="heightError"
      >
      <small
        class="message"
        :class="{ error: heightError }"
      >{{ heightError ? t('restore.errors.height') : t('restore.heightHint') }}</small>
    </label>
    <NoticeCard
      v-if="error"
      tone="error"
    >
      <p>{{ error }}</p>
    </NoticeCard>
    <button
      type="submit"
      class="primary"
      :disabled="busy"
    >
      {{ t('restore.submit') }}
    </button>
  </form>
</template>

<style scoped>
.restore {
  display: grid;
  gap: var(--space-4);
}

.intro {
  padding-block-end: var(--space-4);
}
</style>
