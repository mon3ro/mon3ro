<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

import BaseIcon from './components/BaseIcon.vue';
import NoticeCard from './components/NoticeCard.vue';
import { init } from './lib/session.js';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

// The screens open after the storage: the wallet does not work without it.
const storage = ref(/** @type {'opening' | 'ready' | 'error'} */ ('opening'));
init().then(() => {
  storage.value = 'ready';
}, (err) => {
  console.error(err);
  storage.value = 'error';
});
</script>

<!-- Back goes to the parent screen from the route, not back in browser history: the wallet can
     open from a direct link, and history would then lead away from it. -->
<template>
  <header class="bar">
    <div class="bar-content">
      <button
        v-if="route.meta.back"
        type="button"
        class="icon"
        :aria-label="t('nav.back')"
        @click="router.push(route.meta.back)"
      >
        <BaseIcon name="arrow-left" />
      </button>
      <h1 v-if="route.meta.title">
        {{ t(route.meta.title) }}
      </h1>
      <div
        id="bar-actions"
        class="actions"
      />
    </div>
  </header>
  <main>
    <RouterView v-if="storage === 'ready'" />
    <NoticeCard
      v-else-if="storage === 'error'"
      tone="error"
    >
      <p>{{ t('storage.errors.open') }}</p>
    </NoticeCard>
    <progress v-else />
  </main>
</template>

<style scoped>
/* The bar spans the window and has an outline below, so content that scrolls under it ends at a
   clear edge. Its content keeps to the column. */
.bar {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
  border-block-end: var(--outline);
  background: var(--sky-wash);
}

.bar-content {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  max-inline-size: 30rem;
  min-block-size: var(--bar);
  margin-inline: auto;
  padding: var(--space-2) var(--gutter);

  & h1 {
    font-size: var(--text-title);
    line-height: 1;
  }

  & .actions {
    display: flex;
    gap: var(--space-2);
    margin-inline-start: auto;
  }
}
</style>
