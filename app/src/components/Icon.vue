<script setup>
const icons = import.meta.glob('../icons/*.svg', { query: '?raw', import: 'default', eager: true });

const props = defineProps({
  name: { type: String, required: true },
});
</script>

<template>
  <span class="icon" aria-hidden="true" v-html="icons[`../icons/${props.name}.svg`]" />
</template>

<style scoped>
.icon {
  display: inline-flex;
  flex: none;

  & :deep(svg) {
    inline-size: var(--icon-size, 1.5rem);
    block-size: var(--icon-size, 1.5rem);
  }

  /* Keep the line 1.5px at any icon size: scaled down, the 1-unit source line gets too thin to see. */
  & :deep(svg *) {
    stroke-width: 1.5px;
    vector-effect: non-scaling-stroke;
  }
}
</style>
