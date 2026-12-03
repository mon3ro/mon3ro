<script setup>
import { useI18n } from 'vue-i18n';
import { computed, ref } from 'vue';

import { CURRENCIES } from '../lib/clients/price.js';
import ForgetWallet from '../components/ForgetWallet.vue';
import HeightInput from '../components/HeightInput.vue';
import NameInput from '../components/NameInput.vue';
import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import {
  defaultWalletName,
  isHeight,
  isWalletName,
} from '../lib/wallet.js';
import {
  rename,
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

const walletName = ref(state.name);
const saving = ref(false);
const nameError = ref('');
const height = ref(String(state.snapshot?.startHeight ?? state.settings.height));
const heightValid = computed(() => isHeight(height.value));
const result = ref('');
const error = ref('');
const currencyError = ref('');
const forgetOpen = ref(false);

async function start() {
  result.value = '';
  error.value = '';
  try {
    await rescan(Number(height.value));
    result.value = state.approvalNeeded
      ? t('server.approval')
      : t('settings.scanStatus', { height: state.snapshot.startHeight });
  } catch (err) {
    console.error(err);
    error.value = t(errorKey(err));
  }
}

async function saveName() {
  saving.value = true;
  nameError.value = '';
  try {
    await rename(walletName.value);
  } catch (err) {
    console.error(err);
    nameError.value = t(errorKey(err));
  } finally {
    saving.value = false;
  }
}

/** @param {Event} event */
async function changeCurrency(event) {
  const select = /** @type {HTMLSelectElement} */ (event.target);
  currencyError.value = '';
  try {
    await setCurrency(select.value);
  } catch (err) {
    console.error(err);
    currencyError.value = t(errorKey(err));
    select.value = state.settings.currency;
  }
}
</script>

<template>
  <div class="settings">
    <form
      class="card group"
      @submit.prevent="saveName"
    >
      <h2>{{ t('settings.sections.wallet') }}</h2>
      <NameInput
        v-model="walletName"
        :default-name="defaultWalletName(id)"
      />
      <NoticeCard
        v-if="nameError"
        tone="error"
      >
        <p>{{ nameError }}</p>
      </NoticeCard>
      <button
        type="submit"
        :disabled="!isWalletName(walletName) || saving"
      >
        {{ t('settings.save') }}
      </button>
    </form>
    <form
      class="card group"
      @submit.prevent="start"
    >
      <h2>{{ t('settings.sections.scan') }}</h2>
      <HeightInput
        v-model="height"
        :invalid="!heightValid"
        :hint="t('settings.heightHint')"
      />
      <NoticeCard
        v-if="result"
        tone="info"
      >
        <p>{{ result }}</p>
      </NoticeCard>
      <NoticeCard
        v-if="error"
        tone="error"
      >
        <p>{{ error }}</p>
      </NoticeCard>
      <button
        type="submit"
        :disabled="!heightValid || state.loading"
      >
        {{ t('settings.rescan') }}
      </button>
    </form>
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
      <NoticeCard
        v-if="currencyError"
        tone="error"
      >
        <p>{{ currencyError }}</p>
      </NoticeCard>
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
      :name="state.name"
    />
    <small class="version">{{ version }}</small>
  </div>
</template>

<style scoped>
.settings {
  display: grid;
  gap: var(--space-4);
}

.group {
  gap: var(--space-4);
}

.version {
  justify-self: center;
  font-size: var(--text-fiat);
}
</style>
