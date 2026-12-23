import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'mediapipe/**',
      '.cache/**',
      'coverage/**',
      'artifacts/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  js.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['sw.js'], languageOptions: { globals: globals.serviceworker } },
  {
    files: ['*.config.js', 'scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tests/e2e/**/*.js', 'scripts/screenshots.js', 'scripts/benchmark.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    rules: {
      'no-debugger': 'error',
      'no-constant-binary-expression': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'prefer-const': 'error',
      eqeqeq: ['error', 'always'],
    },
  },
  { files: ['src/**/*.js', 'sw.js'], rules: { 'no-console': 'error' } },
];
