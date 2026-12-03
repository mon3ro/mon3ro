<script setup>
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  computed,
  ref,
  watch,
} from 'vue';

import HeightInput from '../components/HeightInput.vue';
import NameInput from '../components/NameInput.vue';
import NoticeCard from '../components/NoticeCard.vue';
import WalletSheet from '../components/WalletSheet.vue';
import { optionalField } from '../composables/helpers.js';
import { walletSheet } from '../composables/walletSheet.js';
import {
  DEFAULT_NAME_TEMPLATE,
  isHeight,
  walletHeight,
} from '../lib/wallet.js';
import { StorageError, errorKey } from '../lib/errors.js';
import { create, nextHeight } from '../lib/session.js';
import {
  isDerivationPath,
  normalizeMnemonic,
  parseMnemonic,
} from '../lib/keys.js';

const { t } = useI18n();
const router = useRouter();

const mnemonic = ref('');
const name = ref('');
const tried = ref(false);
const advanced = ref(/** @type {HTMLDetailsElement | null} */ (null));
const error = ref('');
const sheet = walletSheet();

const phrase = computed(() => normalizeMnemonic(mnemonic.value));
const parsed = computed(() => parseMnemonic(phrase.value));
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
  const wordCount = parsed.value.error === 'wordCount' && phrase.value !== '';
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
      name.value,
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
    <details ref="advanced">
      <summary>{{ t('common.advanced') }}</summary>
      <div class="advanced-fields">
        <NameInput
          v-model="name"
          :default-name="DEFAULT_NAME_TEMPLATE"
        />
        <label>
          {{ t('restore.type') }}
          <input
            :value="phraseType"
            readonly
          >
        </label>
        <HeightInput
          v-model="height.text"
          :invalid="height.error"
          :hint="heightHint"
        />
        <label v-if="parsed.secret?.type === 'bip39'">
          {{ t('restore.path') }}
          <input
            v-model.trim="path.text"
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
      </div>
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
      :name="sheet.name"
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
</style>
