<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  onMounted,
  ref,
} from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import ForgetWallet from '../components/ForgetWallet.vue';
import NoticeCard from '../components/NoticeCard.vue';
import { errorKey } from '../lib/errors.js';
import { isSupported } from '../lib/passkey.js';
import { ids, signInSaved } from '../lib/session.js';

const { t } = useI18n();
const router = useRouter();
const dev = import.meta.env.DEV;

const ready = ref(false);
const supported = ref(true);
// One wallet for now: the start opens the first saved one.
const id = computed(() => ids.value[0]);
const busy = ref(false);
const error = ref('');
const forgetOpen = ref(false);

onMounted(async () => {
  supported.value = await isSupported();
  ready.value = true;
});

onBeforeRouteLeave(() => !busy.value);

async function unlock() {
  busy.value = true;
  error.value = '';
  try {
    await signInSaved(id.value);
  } catch (err) {
    error.value = t(errorKey(err));
    return;
  } finally {
    busy.value = false;
  }
  router.push('/wallet');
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
      <button
        type="button"
        :disabled="busy"
        @click="forgetOpen = true"
      >
        {{ t('forget.button') }}
      </button>
      <ForgetWallet
        :id="id"
        v-model:open="forgetOpen"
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
