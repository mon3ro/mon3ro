<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  reactive,
  ref,
} from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import CopyButton from '../components/CopyButton.vue';
import NameInput from '../components/NameInput.vue';
import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { DEFAULT_NAME_TEMPLATE, walletHeight } from '../lib/wallet.js';
import { create, nextHeight } from '../lib/session.js';
import { generateMnemonic, normalizeMnemonic } from '../lib/keys.js';

const CONFIRM_WORDS = 3;
const STEPS = ['notice', 'backup', 'confirm'];

const { t } = useI18n();
const router = useRouter();

// The steps share one route: the mnemonic stays in this component and not in the URL.
const step = ref(/** @type {'notice' | 'backup' | 'confirm'} */ ('notice'));
const { secret, birthday } = generateMnemonic();
const words = secret.mnemonic.split(' ');
const confirm = randomIndexes(words.length, CONFIRM_WORDS);
const answers = reactive(/** @type {Record<number, string>} */ ({}));
const confirmed = computed(() => confirm.every((i) => normalizeMnemonic(answers[i] ?? '') === words[i]));
const name = ref('');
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

async function finish() {
  busy.value = true;
  error.value = '';
  try {
    await create(secret, name.value, { height: walletHeight(nextHeight.value, birthday) }, { isNew: true });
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
  <div class="create">
    <header class="intro">
      <span
        class="tag"
        data-tone="warn"
      >{{ t('common.step', { n: STEPS.indexOf(step) + 1, total: STEPS.length }) }}</span>
      <h2 class="display">
        {{ t(`create.headings.${step}`) }}
      </h2>
    </header>
    <template v-if="step === 'notice'">
      <NoticeCard tone="warn">
        <p>{{ t('create.viewKey') }}</p>
      </NoticeCard>
      <button
        type="button"
        class="primary"
        @click="step = 'backup'"
      >
        {{ t('action.accept') }}
      </button>
    </template>

    <template v-else-if="step === 'backup'">
      <ol class="card phrase">
        <li
          v-for="(word, i) in words"
          :key="i"
          class="word"
        >
          {{ word }}
        </li>
      </ol>
      <CopyButton :value="secret.mnemonic" />
      <NoticeCard tone="warn">
        <p>{{ t('backup.warning') }}</p>
      </NoticeCard>
      <button
        type="button"
        class="primary"
        @click="step = 'confirm'"
      >
        {{ t('action.backupDone') }}
      </button>
    </template>

    <template v-else>
      <label
        v-for="i in confirm"
        :key="i"
      >
        {{ t('mnemonic.word', { n: i + 1 }) }}
        <input
          v-model="answers[i]"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
        >
      </label>
      <details>
        <summary>{{ t('common.advanced') }}</summary>
        <div class="advanced-fields">
          <NameInput
            v-model="name"
            :default-name="DEFAULT_NAME_TEMPLATE"
          />
        </div>
      </details>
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
        {{ t('action.continue') }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.create {
  display: grid;
  gap: var(--space-4);
}

.phrase {
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2) var(--space-4);
  margin: 0;
  padding-inline-start: calc(var(--space-6) + 2.5ch);
  font: var(--text-field) / 1.5 var(--font-mono);
}

.word::marker {
  color: var(--muted);
}
</style>
