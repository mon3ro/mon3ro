<script setup>
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const dev = import.meta.env.DEV;
</script>

<template>
  <div class="home">
    <p>{{ t('home.soon') }}</p>
    <RouterLink
      v-if="dev"
      to="/design"
    >
      {{ t('design.title') }}
    </RouterLink>
  </div>
</template>

<style scoped>
.home {
  display: grid;
  gap: var(--space-4);
}
</style>
