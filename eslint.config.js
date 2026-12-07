import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Import boundaries from docs/architecture.md section 3.3.
// Patterns match the import text, so each zone bans both the `src/...` form
// and relative forms such as `../../core/...`.
const banned = (group, message) => ({ group, message });

const NETWORK_GLOBALS = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({
  name,
  message: 'Network requests are not allowed here (docs/plugin-api.md section 5.5).',
}));

export default tseslint.config(
  {
    ignores: [
      'dist',
      'coverage',
      'node_modules',
      'playwright-report',
      'test-results',
      'blob-report',
      '.playwright-mcp',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // Browser tests drive the built app through its UI only.
  {
    files: ['e2e/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            banned(
              ['../src', '../src/**', '**/src/**'],
              "Browser tests drive the UI only; don't import app code.",
            ),
          ],
        },
      ],
    },
  },

  // Plugins: only src/plugin-api, src/ui, own folder, preact.
  {
    files: ['src/plugins/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'dexie', message: 'Plugins must not import Dexie.' }],
          patterns: [
            banned(
              [
                '**/core',
                '**/core/**',
                '**/storage',
                '**/storage/**',
                '**/app',
                '**/app/**',
                '**/plugin-host',
                '**/plugin-host/**',
                '**/platform',
                '**/platform/**',
                'dexie',
                'dexie/**',
              ],
              'Plugins may import only src/plugin-api, src/ui, their own folder and preact (section 3.3).',
            ),
            banned(
              ['../../*', '!../../plugin-api', '!../../plugin-api/**', '!../../ui', '!../../ui/**'],
              'A plugin must not import another plugin or anything outside plugin-api and ui.',
            ),
            {
              regex: '^\\.\\./(?!\\.\\./|registry$|plugin-api(/|$)|ui(/|$))',
              message:
                'A plugin must not import another plugin: its own files start with ./ (section 3.3).',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...NETWORK_GLOBALS],
    },
  },

  // Core: no app, plugins, plugin-host, dexie, preact.
  {
    files: ['src/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'dexie', message: 'Only src/storage/dexie may import Dexie.' },
            { name: 'preact', message: 'The core must not import preact.' },
          ],
          patterns: [
            banned(['preact/**'], 'The core must not import preact.'),
            banned(['dexie/**'], 'Only src/storage/dexie may import Dexie.'),
            banned(
              [
                '**/app',
                '**/app/**',
                '**/plugins',
                '**/plugins/**',
                '**/plugin-host',
                '**/plugin-host/**',
                '**/storage/dexie',
                '**/storage/dexie/**',
                '**/platform/web',
                '**/platform/web/**',
              ],
              'The core must not import app, plugins, plugin-host, or concrete storage/platform code (section 3.3).',
            ),
          ],
        },
      ],
      'no-restricted-globals': ['error', ...NETWORK_GLOBALS],
    },
  },

  // Storage: Dexie lives here only; may not reach into the rest of src/.
  {
    files: ['src/storage/dexie/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            banned(
              [
                '**/app',
                '**/app/**',
                '**/plugins',
                '**/plugins/**',
                '**/plugin-host',
                '**/plugin-host/**',
                '**/plugin-api',
                '**/plugin-api/**',
                '**/ui',
                '**/ui/**',
                '**/platform',
                '**/platform/**',
                '**/core/!(model)',
                '**/core/!(model)/**',
                'preact',
                'preact/**',
              ],
              'src/storage/dexie may import only dexie, src/core/model and src/storage/repository.ts (section 3.3).',
            ),
          ],
        },
      ],
    },
  },

  // Plugin host: may not import plugins except via the registry.
  {
    files: ['src/plugin-host/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'dexie', message: 'Only src/storage/dexie may import Dexie.' }],
          patterns: [
            banned(
              [
                '**/plugins/*',
                '**/plugins/*/**',
                '!**/plugins/registry',
                '!**/plugins/registry.ts',
              ],
              'The plugin host may reach plugins only through src/plugins/registry.ts (section 3.3).',
            ),
            banned(
              ['**/app', '**/app/**', '**/storage/dexie', '**/storage/dexie/**'],
              'Not allowed in the plugin host.',
            ),
          ],
        },
      ],
    },
  },

  // App: no plugins, no dexie.
  {
    files: ['src/app/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'dexie', message: 'Only src/storage/dexie may import Dexie.' }],
          patterns: [
            banned(['dexie/**'], 'Only src/storage/dexie may import Dexie.'),
            banned(
              ['**/plugins', '**/plugins/**'],
              'The app must not import plugins (section 3.3).',
            ),
            banned(
              ['**/storage/dexie', '**/storage/dexie/**'],
              'Only src/main.tsx wires Dexie in.',
            ),
          ],
        },
      ],
    },
  },

  // UI kit: preact only, nothing else from src/.
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'dexie', message: 'Only src/storage/dexie may import Dexie.' }],
          patterns: [
            banned(
              [
                '**/core',
                '**/core/**',
                '**/storage',
                '**/storage/**',
                '**/app',
                '**/app/**',
                '**/plugins',
                '**/plugins/**',
                '**/plugin-api',
                '**/plugin-api/**',
                '**/plugin-host',
                '**/plugin-host/**',
                '**/platform',
                '**/platform/**',
              ],
              'src/ui may import only preact (section 3.3).',
            ),
          ],
        },
      ],
    },
  },
);
