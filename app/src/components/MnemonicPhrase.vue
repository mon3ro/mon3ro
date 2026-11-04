<script setup>
import { useI18n } from 'vue-i18n';
import {
  computed,
  reactive,
  watch,
} from 'vue';

const props = defineProps({
  words: { type: Array, required: true },
  /** Zero-based word indexes the user must type. Without them the component only shows the words. */
  confirm: { type: Array, default: null },
});
const valid = defineModel('valid', { type: Boolean, default: false });

const { t } = useI18n();
const answers = reactive(/** @type {Record<number, string>} */ ({}));

const matches = computed(() => props.confirm?.every((i) => answers[i]?.trim().toLowerCase() === props.words[i]));
watch(matches, (value) => { valid.value = Boolean(value); }, { immediate: true });
</script>

<template>
  <div
    v-if="confirm"
    class="confirm"
  >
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
  </div>
  <ol
    v-else
    class="card"
  >
    <li
      v-for="(word, i) in words"
      :key="i"
    >
      {{ word }}
    </li>
  </ol>
</template>

<style scoped>
.confirm {
  display: grid;
  gap: var(--space-4);
}

ol {
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2) var(--space-4);
  margin: 0;
  padding-inline-start: calc(var(--space-6) + 2.5ch);
  font: var(--text-field) / 1.5 var(--font-mono);
}

li::marker {
  color: var(--muted);
}
</style>
