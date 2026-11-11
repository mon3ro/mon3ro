<script setup>
import { useI18n } from 'vue-i18n';
import { computed, ref } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import {
  create,
  ids,
  nextHeight,
} from '../lib/session.js';
import { isHeight, walletHeight } from '../lib/wallet.js';
import { normalizeMnemonic, parseMnemonic } from '../lib/keys.js';

const WORD_COUNTS = [12, 15, 16, 18, 21, 24];

const { t } = useI18n();
const router = useRouter();

if (ids.value.length) {
  router.replace('/');
}

const mnemonic = ref('');
const typed = ref(/** @type {string | null} */ (null));
const invalid = ref(/** @type {import('../lib/keys.js').MnemonicErrorCode | null} */ (null));
const busy = ref(false);
const error = ref('');

const parsed = computed(() => parseMnemonic(mnemonic.value));
const mnemonicError = computed(() => {
  const words = normalizeMnemonic(mnemonic.value);
  if (words && !WORD_COUNTS.includes(words.split(' ').length)) {
    return t('restore.errors.wordCount');
  }
  return invalid.value ? t(`restore.errors.${invalid.value}`) : '';
});
const defaultHeight = computed(() => {
  const result = parsed.value;
  return walletHeight(nextHeight.value, 'error' in result ? null : result.birthday);
});
const height = computed({
  get: () => typed.value ?? String(defaultHeight.value),
  set: (value) => { typed.value = value; },
});
// An empty field takes the default height: this is not an error.
const heightError = computed(() => height.value.trim() !== '' && !isHeight(height.value));
const heightHint = computed(() => {
  const result = parsed.value;
  return 'error' in result || result.birthday === null ? t('restore.heightHint') : t('restore.heightHintPhrase');
});

onBeforeRouteLeave(() => !busy.value);

function secretFromForm() {
  const result = parsed.value;
  invalid.value = 'error' in result ? result.error : null;
  if ('error' in result || mnemonicError.value || heightError.value) {
    return null;
  }
  return result.secret;
}

async function restore() {
  const secret = secretFromForm();
  if (!secret) {
    return;
  }
  busy.value = true;
  error.value = '';
  const text = height.value.trim();
  try {
    await create(secret, { height: text === '' ? defaultHeight.value : Number(text) }, { isNew: false });
  } catch (err) {
    console.error(err);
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
        @input="invalid = null"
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
      >{{ heightError ? t('restore.errors.height') : heightHint }}</small>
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
