<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  closable: { type: Boolean, default: true },
});
const open = defineModel('open', { type: Boolean, default: false });

const dialog = ref(/** @type {HTMLDialogElement | null} */ (null));

// showModal() and not the open attribute: the attribute gives a dialog that is not modal.
watch(open, (value) => {
  if (value) {
    dialog.value.showModal();
  } else {
    dialog.value.close();
  }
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
    @close="open = false"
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
