// @ts-check

import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import security from 'eslint-plugin-security';

export default tseslint.config(
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  security.configs.recommended,
  {
    rules: {
      curly: 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^ignore',
        },
      ],
      'security/detect-object-injection': 'off',
    },
  },
  {
    // Core mechanisms and helpers serve the feature modules, never the reverse:
    // a feature registers what core needs from it (a resolver, a strategy).
    files: ['src/core/**/*.ts', 'src/utils/**/*.ts', 'src/config/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // A regex, as a `group` pattern starting with `#` is a comment.
              regex:
                '^(#(app|routes)/|#modules$|(\\.\\.?/)+(app|routes|modules)\\b)',
              message: 'Core code must not depend on feature modules.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.js', '**/*.cjs'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  { ignores: ['src/generated/**'] },
);
