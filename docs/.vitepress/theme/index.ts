import { h } from 'vue';
import DefaultTheme from 'vitepress/theme';
import type { Theme } from 'vitepress';
import FeedbackNote from './FeedbackNote.vue';
import './custom.css';

export default {
  extends: DefaultTheme,
  // The site footer only shows on pages without a sidebar, so every doc page
  // gets the invitation to give feedback above its own footer.
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'doc-footer-before': () => h(FeedbackNote),
    }),
} satisfies Theme;
