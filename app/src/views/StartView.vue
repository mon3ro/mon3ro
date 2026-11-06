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
import { ids, open } from '../lib/session.js';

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
    await open(id.value);
  } catch (err) {
    error.value = t(errorKey(err));
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div
    v-if="ready"
    class="start"
  >
    <!-- The strip repeats one line; a copy moves in while the other moves out, so it never shows a gap. -->
    <div
      class="marquee"
      aria-hidden="true"
    >
      <div class="marquee-track">
        <span
          v-for="n in 4"
          :key="n"
        >{{ t('start.marquee') }} ·</span>
      </div>
    </div>
    <section class="hero">
      <span
        class="sticker ember"
        aria-hidden="true"
      >ɱ</span>
      <span
        class="sticker mint"
        aria-hidden="true"
      >✓</span>
      <span
        class="sticker lavender"
        aria-hidden="true"
      >✦</span>
      <h2>{{ t('start.headline') }}</h2>
      <p class="lede">
        {{ id ? t('start.unlockText') : t('start.lede') }}
      </p>
    </section>
    <template v-if="id">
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

.marquee {
  overflow: hidden;
  border: var(--outline);
  border-radius: var(--radius-pill);
  background: var(--carbon);
  color: var(--paper);
  font: 700 var(--text-label) / 1 var(--font-ui);
  letter-spacing: 0.032em;
  text-transform: uppercase;
  white-space: nowrap;
}

.marquee-track {
  display: flex;
  inline-size: max-content;
  padding-block: var(--space-3);
  animation: marquee 24s linear infinite;

  /* The space sits inside each copy, not between them, so half the track is exactly two copies. */
  & span {
    padding-inline-end: var(--space-2);
  }
}

/* Four copies of the line: moving by half shows the third copy where the first was. */
@keyframes marquee {
  to {
    transform: translateX(-50%);
  }
}

.hero {
  position: relative;
  display: grid;
  gap: var(--space-6);
  padding-block: var(--space-12) var(--space-6);

  & h2 {
    position: relative;
    /* As wide as the longest word, so each word takes its own line and the block stays centred. */
    max-inline-size: min-content;
    margin-inline: auto;
    font-size: clamp(3.5rem, 22cqi, 7rem);
    line-height: 0.8;
    text-align: center;
  }

  & .lede {
    position: relative;
    max-inline-size: 34ch;
    margin-inline: auto;
    font-size: 1.125rem;
    line-height: 1.3;
    text-align: center;
  }
}

/* Coin stickers float behind the headline; the headline and text sit above them. */
.sticker {
  position: absolute;
  display: grid;
  place-items: center;
  inline-size: 3.5rem;
  block-size: 3.5rem;
  border: var(--outline);
  border-radius: var(--radius-card);
  font: 700 1.75rem / 1 var(--font-display);
  animation: drift 7s ease-in-out infinite;

  &.ember {
    inset: var(--space-6) auto auto 0;
    background: var(--ember);
    color: var(--paper);
    rotate: -8deg;
  }

  &.mint {
    inset: 40% auto auto var(--space-4);
    background: var(--mint);
    rotate: 9deg;
    animation-duration: 8.5s;
  }

  &.lavender {
    inset: var(--space-4) var(--space-6) auto auto;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    border-radius: 1rem;
    background: var(--lavender);
    font-size: 1.25rem;
    rotate: 6deg;
    animation-duration: 9.5s;
  }
}

@keyframes drift {
  50% {
    translate: 0 -0.75rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .marquee-track,
  .sticker {
    animation: none;
  }
}
</style>
