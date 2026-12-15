<script lang="ts" setup>
import { computed, h } from 'vue';
import { LinkifyIt } from 'linkify-it';

const props = defineProps<{
  text: string;
}>();

const SAFE_URL = /^(https?:\/\/|mailto:)/i;
// Bare domains like `www.example.de` are what managers usually paste.
const linkify = new LinkifyIt({ fuzzyLink: true });

type Part = { text: string; href?: string };

const parts = computed<Part[]>(() => {
  const matches = linkify.match(props.text) ?? [];
  const result: Part[] = [];
  let last = 0;
  for (const match of matches) {
    if (!SAFE_URL.test(match.url)) {
      continue;
    }
    result.push({ text: props.text.slice(last, match.index) });
    // A bare domain has no schema; linkify-it would default it to http.
    const href =
      match.schema === '' ? match.url.replace(/^http:/i, 'https:') : match.url;
    result.push({ text: match.raw, href });
    last = match.lastIndex;
  }
  result.push({ text: props.text.slice(last) });

  return result;
});

// A render function, so no template whitespace leaks between the parts.
const LinkifiedParts = () =>
  parts.value.map((part) =>
    part.href
      ? h(
          'a',
          {
            href: part.href,
            target: '_blank',
            rel: 'noopener noreferrer nofollow',
          },
          part.text,
        )
      : part.text,
  );
</script>

<template>
  <span class="linkified-text"><linkified-parts /></span>
</template>

<style scoped>
/* Links from a render function carry no scope id. */
.linkified-text :deep(a) {
  color: var(--md3-primary);
  text-decoration: underline;
  text-underline-offset: 2px;
  overflow-wrap: anywhere;
}
</style>
