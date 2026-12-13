<script setup lang="ts">
import { onMounted, ref, useId, watch } from 'vue';
import { useData } from 'vitepress';

// A ```mermaid block (`mermaidFence` in config.mts). Rendered in the browser
// only: Mermaid needs the DOM, so the static build ships the source.
const props = defineProps<{ graph: string }>();

const { isDark } = useData();
const svg = ref('');
// Mermaid uses the id in CSS selectors.
const id = `mermaid-${useId().replace(/[^\w-]/g, '')}`;

async function render() {
  const mermaid = await loadMermaid();
  mermaid.initialize({
    startOnLoad: false,
    theme: isDark.value ? 'dark' : 'default',
    layout: 'elk',
  });
  const { svg: rendered } = await mermaid.render(
    id,
    decodeURIComponent(props.graph),
  );
  svg.value = rendered;
}

onMounted(render);
watch(isDark, render);
</script>

<script lang="ts">
let mermaidLoaded: Promise<typeof import('mermaid').default> | undefined;

function loadMermaid() {
  mermaidLoaded ??= Promise.all([
    import('mermaid'),
    import('@mermaid-js/layout-elk'),
  ]).then(([{ default: mermaid }, { default: elkLayouts }]) => {
    mermaid.registerLayoutLoaders(elkLayouts);
    return mermaid;
  });

  return mermaidLoaded;
}
</script>

<template>
  <div
    class="mermaid-diagram"
    v-html="svg"
  />
</template>

<style scoped>
.mermaid-diagram {
  display: flex;
  justify-content: center;
  margin: 16px 0;
}
</style>
