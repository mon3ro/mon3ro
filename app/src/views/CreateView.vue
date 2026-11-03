<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

import MnemonicPhrase from '../components/MnemonicPhrase.vue';
import NoticeCard from '../components/NoticeCard.vue';
import { create } from '../lib/vault.js';
import { errorKey } from '../lib/errors.js';
import { nextBlockHeight } from '../lib/wallet.js';
import { signIn } from '../lib/session.js';
import { DEFAULT_PATH, generateMnemonic } from '../lib/keys.js';

const CONFIRM_WORDS = 3;

const { t } = useI18n();
const router = useRouter();

// The steps share one route: the mnemonic stays in this component and not in the URL.
const step = ref(/** @type {'notice' | 'backup' | 'confirm'} */ ('notice'));
const mnemonic = generateMnemonic();
const words = mnemonic.split(' ');
/** @type {import('../lib/keys.js').WalletSecret | null} */
let secret = null;
let height = 0;
let saved = false;
const confirm = randomIndexes(words.length, CONFIRM_WORDS);
const confirmed = ref(false);
const busy = ref(false);
const error = ref('');

function randomIndexes(length, count) {
  const indexes = new Set();
  while (indexes.size < count) {
    indexes.add(Math.floor(Math.random() * length));
  }
  return [...indexes].sort((a, b) => a - b);
}

// The height comes before the words: the wallet is complete before the user writes it down.
// The next block is the first one that can pay the new wallet, so the wallet gets its height.
async function start() {
  busy.value = true;
  error.value = '';
  try {
    secret = {
      type: 'bip39',
      mnemonic,
      path: DEFAULT_PATH,
    };
    height = await nextBlockHeight();
    step.value = 'backup';
  } catch {
    error.value = t('error.network');
  }
  busy.value = false;
}

// The wallet is saved first: it stays on the device when the server does not answer. A retry only
// signs in, so it does not make a second passkey.
async function finish() {
  busy.value = true;
  error.value = '';
  try {
    if (!saved) {
      await create(secret, {
        currency: 'USD',
        height,
      });
      saved = true;
    }
    await signIn(secret, { isNew: true });
    router.push('/wallet');
  } catch (err) {
    error.value = t(errorKey(err));
  }
  busy.value = false;
}
</script>

<template>
  <div class="create">
    <template v-if="step === 'notice'">
      <NoticeCard tone="warn">
        <p>{{ t('create.viewKey') }}</p>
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
        @click="start"
      >
        {{ t('create.ok') }}
      </button>
    </template>

    <template v-else-if="step === 'backup'">
      <MnemonicPhrase :words="words" />
      <NoticeCard tone="warn">
        <p>{{ t('backup.warning') }}</p>
      </NoticeCard>
      <button
        type="button"
        class="primary"
        @click="step = 'confirm'"
      >
        {{ t('backup.done') }}
      </button>
    </template>

    <template v-else>
      <MnemonicPhrase
        v-model:valid="confirmed"
        :words="words"
        :confirm="confirm"
      />
      <NoticeCard
        v-if="error"
        tone="error"
      >
        <p>{{ error }}</p>
      </NoticeCard>
      <button
        type="button"
        class="primary"
        :disabled="!confirmed || busy"
        @click="finish"
      >
        {{ t('confirm.continue') }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.create {
  display: grid;
  gap: var(--space-4);
}
</style>
