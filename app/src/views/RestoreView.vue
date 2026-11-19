<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  ref,
  watch,
} from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { optionalField } from '../composables/helpers.js';
import {
  create,
  ids,
  nextHeight,
} from '../lib/session.js';
import { isDerivationPath, parseMnemonic } from '../lib/keys.js';
import { isHeight, walletHeight } from '../lib/wallet.js';

const { t } = useI18n();
const router = useRouter();

if (ids.value.length) {
  router.replace('/');
}

const mnemonic = ref('');
const tried = ref(false);
const advanced = ref(/** @type {HTMLDetailsElement | null} */ (null));
const busy = ref(false);
const error = ref('');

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

onBeforeRouteLeave(() => !busy.value);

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
  busy.value = true;
  error.value = '';
  try {
    await create(
      withPath ? { ...secret, path: path.chosen } : secret,
      { height: Number(height.chosen) },
      { isNew: false }
    );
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
