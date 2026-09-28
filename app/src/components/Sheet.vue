<script setup>
import { ref } from 'vue';

const props = defineProps({
  /** False for a sheet the user must not dismiss, for example while a transaction is signed. */
  closable: { type: Boolean, default: true },
});

const dialog = ref(/** @type {HTMLDialogElement | null} */ (null));

defineExpose({
  open: () => dialog.value.showModal(),
  close: () => dialog.value.close(),
});

// closedby="none" keeps the dialog open. The cancel handler is for browsers without closedby.
function onCancel(event) {
  if (!props.closable) {
    event.preventDefault();
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    :closedby="closable ? 'any' : 'none'"
    @cancel="onCancel"
  >
    <slot />
  </dialog>
</template>

<style scoped>
dialog[open] {
  container-type: inline-size;
  display: grid;
  gap: var(--space-4);
  inline-size: min(100%, 30rem);
  max-inline-size: none;
  margin-block-end: 0;
  padding-block-end: calc(var(--space-6) + env(safe-area-inset-bottom));
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}
</style>
