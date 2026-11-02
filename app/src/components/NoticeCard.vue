<script setup>
import { useI18n } from 'vue-i18n';

import BaseIcon from './BaseIcon.vue';

defineProps({
  /** @type {import('vue').PropType<'info' | 'warn' | 'error'>} */
  tone: { type: String, required: true },
  /** The text of the tag. */
  title: { type: String, default: '' },
  icon: { type: String, default: '' },
});

const TITLES = {
  info: 'notice.info',
  warn: 'notice.important',
  error: 'notice.error',
};

const { t } = useI18n();
</script>

<template>
  <div
    class="card notice"
    :data-tone="tone"
  >
    <span class="tag">
      <BaseIcon
        v-if="icon"
        :name="icon"
      />{{ title || t(TITLES[tone]) }}
    </span>
    <slot />
  </div>
</template>
