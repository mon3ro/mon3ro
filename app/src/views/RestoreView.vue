<script setup>
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  computed,
  ref,
  watch,
} from 'vue';

import NoticeCard from '../components/NoticeCard.vue';
import WalletSheet from '../components/WalletSheet.vue';
import { optionalField } from '../composables/helpers.js';
import { walletSheet } from '../composables/walletSheet.js';
import { StorageError, errorKey } from '../lib/errors.js';
import { create, nextHeight } from '../lib/session.js';
import { isDerivationPath, parseMnemonic } from '../lib/keys.js';
import { isHeight, walletHeight } from '../lib/wallet.js';

const { t } = useI18n();
const router = useRouter();

const mnemonic = ref('');
const tried = ref(false);
const advanced = ref(/** @type {HTMLDetailsElement | null} */ (null));
const error = ref('');
const sheet = walletSheet();

const parsed = computed(() => parseMnemonic(mnemonic.value));
const height = optionalField(
  () => String(walletHeight(nextHeight.value, 'error' in parsed.value ? null : parsed.value.birthday)),
  isHeight
);
const path = optionalField(
  () => ('error' in parsed.value || parsed.value.secret.type !== 'bip39' ? '' : parsed.value.secret.path),
  isDerivationPath
);

const mnemonicError = computed(() => {
  if (!('error' in parsed.value)) {
    return '';
  }
  const wordCount = parsed.value.error === 'wordCount' && mnemonic.value.trim() !== '';
  return wordCount || tried.value ? t(`restore.errors.${parsed.value.error}`) : '';
});
const heightHint = computed(() => ('error' in parsed.value || parsed.value.birthday === null
  ? t('restore.heightHint')
  : t('restore.heightHintPhrase')));
const phraseType = computed(() => ('error' in parsed.value ? '' : t(`restore.types.${parsed.value.secret.type}`)));

watch(() => ('error' in parsed.value ? null : parsed.value.secret.mnemonic), () => {
  height.reset();
  path.reset();
});

async function restore() {
  tried.value = true;
  if ('error' in parsed.value) {
    return;
  }
  const { secret } = parsed.value;
  const withPath = secret.type === 'bip39';
  if (height.error || (withPath && path.error)) {
    advanced.value.open = true;
    return;
  }
  sheet.busy = true;
  error.value = '';
  try {
    await create(
      withPath ? { ...secret, path: path.chosen } : secret,
      { height: Number(height.chosen) },
      { isNew: false }
    );
  } catch (err) {
    // Not an error: the sheet offers to unlock the saved wallet.
    if (err instanceof StorageError && err.code === 'exists') {
      sheet.show(err.id, '');
    } else {
      console.error(err);
      error.value = t(errorKey(err));
    }
    return;
  } finally {
    sheet.busy = false;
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
        @input="tried = false"
      />
      <small class="message error">{{ mnemonicError }}</small>
    </label>
    <details
      ref="advanced"
      class="advanced"
    >
      <summary class="advanced-toggle">
        {{ t('restore.advanced') }}
      </summary>
      <label class="phrase-type">
        {{ t('restore.type') }}
        <input
          :value="phraseType"
          readonly
        >
      </label>
      <label>
        {{ t('restore.height') }}
        <input
          v-model="height.text"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="height.error"
        >
        <small
          class="message"
          :class="{ error: height.error }"
        >{{ height.error ? t('restore.errors.height') : heightHint }}</small>
      </label>
      <label
        v-if="parsed.secret?.type === 'bip39'"
        class="path"
      >
        {{ t('restore.path') }}
        <input
          v-model="path.text"
          class="mono"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          :aria-invalid="path.error"
        >
        <small
          class="message"
          :class="{ error: path.error }"
        >{{ path.error ? t('restore.errors.path') : t('restore.pathHint') }}</small>
      </label>
    </details>
    <NoticeCard
      v-if="error"
      tone="error"
    >
      <p>{{ error }}</p>
    </NoticeCard>
    <button
      type="submit"
      class="primary"
      :disabled="sheet.busy"
    >
      {{ t('restore.submit') }}
    </button>
    <WalletSheet
      :id="sheet.id"
      v-model:open="sheet.open"
      :error="sheet.error"
      :elsewhere="sheet.elsewhere"
      @unlock="sheet.unlock"
    >
      <NoticeCard tone="warn">
        <p>{{ t('storage.errors.exists') }}</p>
      </NoticeCard>
    </WalletSheet>
  </form>
</template>

<style scoped>
.restore {
  display: grid;
  gap: var(--space-4);
}

.advanced[open] .advanced-toggle {
  margin-block-end: var(--space-4);
}

.phrase-type {
  margin-block-end: var(--space-4);
}

.path {
  margin-block-start: var(--space-4);
}
</style>
