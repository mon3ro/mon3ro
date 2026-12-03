<script setup>
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { onMounted, ref } from 'vue';

import NoticeCard from '../components/NoticeCard.vue';
import WalletList from '../components/WalletList.vue';
import WalletSheet from '../components/WalletSheet.vue';
import { isSupported } from '../lib/passkey.js';
import { walletSheet } from '../composables/walletSheet.js';
import { wallets } from '../lib/session.js';

const { t } = useI18n();
const router = useRouter();
const dev = import.meta.env.DEV;

const ready = ref(false);
const supported = ref(true);
const sheet = walletSheet();

onMounted(async () => {
  supported.value = await isSupported();
  ready.value = true;
});
</script>

<template>
  <div
    v-if="ready"
    class="start"
  >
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
        {{ wallets.length ? t('start.unlockText') : t('start.lede') }}
      </p>
    </section>
    <WalletList
      v-if="wallets.length"
      :wallets="wallets"
      :disabled="sheet.busy"
      @select="sheet.select"
      @actions="sheet.show($event, '')"
    />
    <WalletSheet
      :id="sheet.id"
      v-model:open="sheet.open"
      :name="sheet.name"
      :error="sheet.error"
      :elsewhere="sheet.elsewhere"
      @unlock="sheet.unlock"
    />
    <NoticeCard
      v-if="!supported"
      tone="error"
    >
      <p>{{ t('passkey.unsupported') }}</p>
    </NoticeCard>
    <template v-else>
      <button
        type="button"
        :class="{ primary: !wallets.length }"
        :disabled="sheet.busy"
        @click="router.push('/create')"
      >
        {{ t('start.create') }}
      </button>
      <button
        type="button"
        :disabled="sheet.busy"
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
  line-height: 1;
  white-space: nowrap;
}

.marquee-track {
  display: flex;
  inline-size: max-content;
  padding-block: var(--space-3);
  animation: marquee 24s linear infinite;

  & span {
    padding-inline-end: var(--space-2);
  }
}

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

.sticker {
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
    border-radius: var(--radius-tile);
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
