<template>
  <p
    v-if="frontmatter.feedbackNote !== false"
    class="feedback-note"
  >
    Found a bug, or missing a feature?
    <a :href="withBase('/feedback')">Tell us on GitHub</a>.
  </p>
</template>

<script setup lang="ts">
import { useData, withBase } from 'vitepress';

// Off on the page it links to (`feedbackNote: false` in its frontmatter).
const { frontmatter } = useData();
</script>

<style scoped>
.feedback-note {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--vp-c-text-2);
}
</style>
