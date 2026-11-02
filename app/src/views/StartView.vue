<script setup>
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { onMounted, ref } from 'vue';

import ForgetWallet from '../components/ForgetWallet.vue';
import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { isSupported } from '../lib/passkey.js';
import { list } from '../lib/vault.js';
import { signInSaved } from '../lib/session.js';

const { t } = useI18n();
const router = useRouter();
const dev = import.meta.env.DEV;

const ready = ref(false);
const supported = ref(true);
// One wallet for now: the start opens the first saved one.
const id = ref(/** @type {string | undefined} */ (undefined));
const busy = ref(false);
const error = ref('');

onMounted(async () => {
  [id.value] = await list();
  supported.value = await isSupported();
  ready.value = true;
});

async function unlock() {
  busy.value = true;
  error.value = '';
  try {
    await signInSaved(id.value);
    router.push('/wallet');
  } catch (err) {
    error.value = t(errorKey(err));
  }
  busy.value = false;
}
</script>

<template>
  <div
    v-if="ready"
    class="start"
  >
    <template v-if="id">
      <p>{{ t('start.unlockText') }}</p>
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
        @click="unlock"
      >
        {{ t('start.unlock') }}
      </button>
      <ForgetWallet
        :id="id"
        @forgotten="id = undefined"
      />
    </template>
    <NoticeCard
      v-else-if="!supported"
      tone="error"
    >
      <p>{{ t('passkey.unsupported') }}</p>
    </NoticeCard>
    <template v-else>
      <button
        type="button"
        class="primary"
        @click="router.push('/create')"
      >
        {{ t('start.create') }}
      </button>
      <button
        type="button"
        @click="router.push('/restore')"
      >
        {{ t('start.restore') }}
      </button>
    </template>
    <RouterLink
      v-if="dev"
      to="/design"
    >
      Design
    </RouterLink>
  </div>
</template>

<style scoped>
.start {
  display: grid;
  gap: var(--space-4);
}
</style>
