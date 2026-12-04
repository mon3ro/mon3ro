<script setup>
const icons = import.meta.glob('../icons/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const props = defineProps({
  name: { type: String, required: true },
});
</script>

<template>
  <!-- The SVGs are local files from the repository, not user input. -->
  <!-- eslint-disable vue/no-v-html -->
  <span
    class="icon"
    aria-hidden="true"
    v-html="icons[`../icons/${props.name}.svg`]"
  />
  <!-- eslint-enable vue/no-v-html -->
</template>

<style scoped>
.icon {
  display: inline-flex;
  flex: none;

  & :deep(svg) {
    inline-size: var(--icon-size, 1.5rem);
    block-size: var(--icon-size, 1.5rem);
  }

  /* Keep the line width at any icon size: scaled down, the 1-unit source line gets too thin to see. */
  & :deep(svg *) {
    stroke-width: var(--icon-stroke, 1.5px);
    vector-effect: non-scaling-stroke;
  }
}
</style>
