import { defineConfig } from 'vitepress';
import { tabsMarkdownPlugin } from 'vitepress-plugin-tabs';
import { writeScriptHashes } from './csp';
import { mermaidFence } from './mermaid';
import pkg from '../package.json' with { type: 'json' };

// Served by every instance at `/docs` (backend/src/routes/docs.ts), so the
// pages always match the version a self-hoster runs.
export default defineConfig({
  base: '/docs/',
  // Pages live in `src/`, apart from the workspace's own files.
  srcDir: 'src',
  cleanUrls: true,
  title: 'Inscriva',
  description: 'User documentation for Inscriva',
  head: [['link', { rel: 'icon', href: '/docs/logo.svg' }]],

  // English only for now. New languages are added as further locales (with
  // their pages under `src/<lang>/`) without moving the English ones.
  locales: {
    root: { label: 'English', lang: 'en-US' },
  },

  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/getting-started' },
      { text: 'For participants', link: '/participants/' },
      { text: 'Self-hosting', link: '/self-hosting/' },
      { text: 'Feedback', link: '/feedback' },
      { text: `v${pkg.version}`, link: '/' },
    ],
    sidebar: {
      // Everything outside Self-hosting; the longer prefix below wins there.
      '/': [
        {
          text: 'Start here',
          items: [{ text: 'Getting started', link: '/getting-started' }],
        },
        {
          text: 'Concepts',
          items: [
            {
              text: 'How Inscriva is organized',
              link: '/concepts/how-inscriva-is-organized',
            },
            {
              text: 'Organizations & verification',
              link: '/concepts/organizations',
            },
            {
              text: 'Roles & permissions',
              link: '/concepts/roles-and-permissions',
            },
            { text: 'Privacy & your data', link: '/concepts/privacy' },
            { text: 'Languages', link: '/concepts/languages' },
          ],
        },
        {
          text: 'Events',
          items: [
            {
              text: 'Basics',
              collapsed: false,
              items: [
                { text: 'Lifecycle & presets', link: '/events/lifecycle' },
                { text: 'Registrations', link: '/events/registrations' },
                { text: 'Groups', link: '/events/groups' },
                { text: 'Money', link: '/events/money' },
              ],
            },
            {
              text: 'During registration',
              collapsed: false,
              items: [
                { text: 'Participants', link: '/events/participants' },
                { text: 'Internal fields', link: '/events/internal-fields' },
                { text: 'Table templates', link: '/events/table-templates' },
                { text: 'Messages', link: '/events/messages' },
                {
                  text: 'Automated emails',
                  link: '/events/automated-emails',
                },
                { text: 'Writing emails', link: '/events/writing-emails' },
              ],
            },
            {
              text: 'Setting up',
              collapsed: false,
              items: [
                { text: 'Event settings', link: '/events/settings' },
                { text: 'Team & roles', link: '/events/team' },
              ],
            },
            {
              text: 'Preparing & running',
              collapsed: false,
              items: [
                { text: 'Room planner', link: '/events/rooms' },
                { text: 'Duty roster', link: '/events/duty-roster' },
                { text: 'Program', link: '/events/program' },
                { text: 'Tasks', link: '/events/tasks' },
                { text: 'Noticeboard', link: '/events/noticeboard' },
              ],
            },
            {
              text: 'Wrapping up',
              collapsed: false,
              items: [
                { text: 'Finances', link: '/events/finances' },
                {
                  text: 'Data & deletion',
                  link: '/events/data-and-deletion',
                },
                { text: 'Audit log', link: '/events/audit-log' },
              ],
            },
            {
              text: 'Registration form',
              collapsed: false,
              items: [
                { text: 'The form editor', link: '/events/form/' },
                { text: 'Editor controls', link: '/events/form/controls' },
                { text: 'Data tags', link: '/events/form/data-tags' },
                {
                  text: 'Built-in questions',
                  link: '/events/form/questions',
                },
                {
                  text: 'Variables & functions',
                  link: '/events/form/variables',
                },
                { text: 'Prices', link: '/events/form/prices' },
                { text: 'Privacy in the form', link: '/events/form/privacy' },
                {
                  text: 'Multilingual forms',
                  link: '/events/form/languages',
                },
                { text: 'Files in forms', link: '/events/form/files' },
                {
                  text: 'Changing a form with registrations',
                  link: '/events/form/changing',
                },
              ],
            },
          ],
        },
        {
          text: 'Organizations',
          items: [
            { text: 'Managing an organization', link: '/organizations/' },
            { text: 'Privacy notice', link: '/organizations/privacy-notice' },
          ],
        },
        {
          text: 'Newsletters',
          items: [{ text: 'Newsletters', link: '/newsletters/' }],
        },
        {
          text: 'For participants',
          items: [
            { text: 'Registering for an event', link: '/participants/' },
            { text: 'Your data', link: '/participants/your-data' },
            { text: 'Newsletters', link: '/participants/newsletters' },
          ],
        },
        {
          text: 'Help',
          items: [
            { text: 'Your account', link: '/account' },
            { text: 'Common questions', link: '/faq' },
            { text: 'Feedback & support', link: '/feedback' },
          ],
        },
      ],
      '/self-hosting/': [
        {
          text: 'Self-hosting',
          items: [
            { text: 'Overview', link: '/self-hosting/' },
            { text: 'Installation', link: '/self-hosting/installation' },
            { text: 'Coolify', link: '/self-hosting/coolify' },
            { text: 'Reverse proxy', link: '/self-hosting/reverse-proxy' },
            { text: 'Email', link: '/self-hosting/email' },
            { text: 'Storage', link: '/self-hosting/storage' },
            {
              text: 'Form editor license',
              link: '/self-hosting/form-editor-license',
            },
            {
              text: 'Optional features',
              link: '/self-hosting/optional-features',
            },
            { text: 'Backups', link: '/self-hosting/backups' },
            { text: 'Upgrading', link: '/self-hosting/upgrading' },
            { text: 'Moving to PostgreSQL', link: '/self-hosting/postgres' },
            {
              text: 'Administration',
              link: '/self-hosting/administration',
            },
          ],
        },
        {
          text: 'Reference',
          items: [
            { text: 'Configuration', link: '/self-hosting/configuration' },
            { text: 'Monitoring', link: '/self-hosting/monitoring' },
            {
              text: 'Several instances',
              link: '/self-hosting/several-instances',
            },
          ],
        },
      ],
    },
    outline: [2, 3],
    footer: {
      message:
        'Found a bug or missing a feature? <a href="/docs/feedback">Tell us on GitHub</a>.',
    },
    search: { provider: 'local' },
    editLink: {
      pattern:
        'https://github.com/marvin-wtt/Inscriva/edit/main/docs/src/:path',
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/marvin-wtt/Inscriva' },
    ],
  },

  // The app's CSP allows no inline scripts; the backend adds these hashes for
  // `/docs` responses.
  buildEnd: (siteConfig) => writeScriptHashes(siteConfig.outDir),

  // Mermaid pulls in CommonJS packages the dev server must pre-bundle.
  vite: {
    optimizeDeps: { include: ['mermaid'] },
  },

  markdown: {
    config: (md) => {
      md.use(tabsMarkdownPlugin);
      md.use(mermaidFence);
    },
  },
});
