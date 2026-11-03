<script setup>
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  computed,
  onMounted,
  ref,
  shallowRef,
} from 'vue';

import NoticeCard from '../components/NoticeCard.vue';
import { create } from '../lib/vault.js';
import { errorKey } from '../lib/errors.js';
import { signIn } from '../lib/session.js';
import {
  DEFAULT_PATH,
  isValidMnemonic,
  normalizeMnemonic,
} from '../lib/keys.js';
import { defaultRestoreHeight, isHeight } from '../lib/wallet.js';

const WORD_COUNTS = [12, 15, 18, 21, 24];

const { t } = useI18n();
const router = useRouter();

const mnemonic = ref('');
const height = ref('');
const invalid = ref(false);
const busy = ref(false);
const error = ref('');
/** @type {import('vue').ShallowRef<import('../lib/keys.js').WalletSecret | null>} */
const saved = shallowRef(null);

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

// The wallet is saved first: it stays on the device when the server does not answer. After the save
// the form does not change, and a retry only signs in, so it does not make a second passkey.
async function restore() {
  const secret = saved.value ?? secretFromForm();
  if (!secret) {
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    if (!saved.value) {
      await create(secret, {
        currency: 'USD',
        height: Number(height.value.trim()),
      });
      saved.value = secret;
    }
    await signIn(secret, { isNew: false });
    router.push('/wallet');
  } catch (err) {
    error.value = t(errorKey(err));
  }
  busy.value = false;
}
</script>

<template>
  <form
    class="restore"
    @submit.prevent="restore"
  >
    <label>
      {{ t('restore.mnemonic') }}
      <textarea
        v-model="mnemonic"
        rows="3"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        :readonly="Boolean(saved)"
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
        :readonly="Boolean(saved)"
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
</style>
