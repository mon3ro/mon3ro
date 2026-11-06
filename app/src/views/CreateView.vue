<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import MnemonicPhrase from '../components/MnemonicPhrase.vue';
import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { nextBlockHeight } from '../lib/wallet.js';
import { DEFAULT_PATH, generateMnemonic } from '../lib/keys.js';
import { create, ids } from '../lib/session.js';

const CONFIRM_WORDS = 3;
const STEPS = ['notice', 'backup', 'confirm'];

const { t } = useI18n();
const router = useRouter();

if (ids.value.length) {
  router.replace('/');
}

// The steps share one route: the mnemonic stays in this component and not in the URL.
const step = ref(/** @type {'notice' | 'backup' | 'confirm'} */ ('notice'));
const mnemonic = generateMnemonic();
const words = mnemonic.split(' ');
/** @type {import('../lib/keys.js').WalletSecret | null} */
let secret = null;
let height = 0;
const confirm = randomIndexes(words.length, CONFIRM_WORDS);
const confirmed = ref(false);
const busy = ref(false);
const error = ref('');

onBeforeRouteLeave(() => !busy.value);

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

async function finish() {
  busy.value = true;
  error.value = '';
  try {
    await create(secret, { height }, { isNew: true });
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
  <div class="create">
    <header class="intro">
      <span class="tag step">{{ t('create.step', { n: STEPS.indexOf(step) + 1 }) }}</span>
      <h2>{{ t(`create.headings.${step}`) }}</h2>
    </header>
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
        {{ t('backup.continue') }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.create {
  display: grid;
  gap: var(--space-4);
}

.intro {
  display: grid;
  gap: var(--space-3);
  padding-block-end: var(--space-2);
}

.intro h2 {
  font-size: var(--text-display);
  line-height: 0.9;
}

.step {
  --fill: var(--sunburst);
}
</style>
