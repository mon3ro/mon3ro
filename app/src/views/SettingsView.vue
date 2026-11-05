<script setup>
import { useI18n } from 'vue-i18n';
import { computed, ref } from 'vue';

import { CURRENCIES } from '../lib/clients/price.js';
import ForgetWallet from '../components/ForgetWallet.vue';
import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { isHeight } from '../lib/wallet.js';
import {
  rescan,
  setCurrency,
  state,
} from '../lib/session.js';

const { t, locale } = useI18n();
const { id } = state;
const version = import.meta.env.APP_VERSION;

const currencies = computed(() => CURRENCIES
  .map(({ code }) => ({ code, name: t(`currencies.${code}`) }))
  .sort((a, b) => a.name.localeCompare(b.name, locale.value)));

const height = ref(String(state.snapshot?.startHeight ?? state.settings.height));
const heightValid = computed(() => isHeight(height.value));
const result = ref('');
const error = ref('');
const forgetOpen = ref(false);

async function start() {
  result.value = '';
  error.value = '';
  try {
    await rescan(Number(height.value.trim()));
    result.value = state.approvalNeeded
      ? t('server.approval')
      : t('settings.scanStatus', { height: state.snapshot.startHeight });
  } catch (err) {
    error.value = t(errorKey(err));
  }
}

/** @param {Event} event */
async function changeCurrency(event) {
  error.value = '';
  try {
    await setCurrency(/** @type {HTMLSelectElement} */ (event.target).value);
  } catch (err) {
    error.value = t(errorKey(err));
  }
}
</script>

<template>
  <form
    class="settings"
    @submit.prevent="start"
  >
    <section class="card group">
      <h2>{{ t('settings.sections.scan') }}</h2>
      <label>
        {{ t('settings.height') }}
        <input
          v-model="height"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="!heightValid"
        >
        <small
          class="message"
          :class="{ error: !heightValid }"
        >{{ heightValid ? t('settings.heightHint') : t('settings.errors.height') }}</small>
      </label>
      <NoticeCard
        v-if="result"
        tone="info"
      >
        <p>{{ result }}</p>
      </NoticeCard>
      <button
        type="submit"
        :disabled="!heightValid || state.loading"
      >
        {{ t('settings.rescan') }}
      </button>
    </section>
    <NoticeCard
      v-if="error"
      tone="error"
    >
      <p>{{ error }}</p>
    </NoticeCard>
    <section class="card group">
      <h2>{{ t('settings.sections.display') }}</h2>
      <label>
        {{ t('settings.currency') }}
        <select
          :value="state.settings?.currency"
          @change="changeCurrency"
        >
          <option
            v-for="{ code, name } in currencies"
            :key="code"
            :value="code"
          >{{ name }}</option>
        </select>
      </label>
    </section>
    <section class="card group">
      <h2>{{ t('settings.sections.device') }}</h2>
      <button
        type="button"
        @click="forgetOpen = true"
      >
        {{ t('forget.button') }}
      </button>
    </section>
    <ForgetWallet
      :id="id"
      v-model:open="forgetOpen"
    />
    <small class="version">{{ version }}</small>
  </form>
</template>

<style scoped>
.settings {
  display: grid;
  gap: var(--space-4);
}

/* Each group of settings is its own outlined card, as the bands of the brand: no dividers. */
.group {
  gap: var(--space-4);

  & label {
    gap: var(--space-2);
  }
}

.version {
  justify-self: center;
  font-size: var(--text-fiat);
}
</style>
