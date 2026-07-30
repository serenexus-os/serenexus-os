import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/.next/**', '**/.turbo/**', '**/coverage/**'],
  },

  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },

  // ---------------------------------------------------------------------
  // Engine determinism rules.
  //
  // These packages are replayed. Anything that reads the wall clock, draws
  // real entropy, or generates an id out of thin air makes a log that cannot
  // be reproduced - and the failure is silent, because the first run always
  // looks fine. `Date.now()` for event ids shipped in ActionEvaluator once
  // already; a rule enforced by memory is a rule that comes back.
  // ---------------------------------------------------------------------
  {
    files: [
      'packages/core-domain/src/**/*.ts',
      'packages/core-rng/src/**/*.ts',
      'packages/dice-engine/src/**/*.ts',
      'packages/rules-runtime/src/**/*.ts',
    ],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'Engine code must not read the wall clock. Derive timestamps from the reduced clock; derive ids from seq.' },
        { object: 'Math', property: 'random', message: 'Engine code must not draw entropy. All randomness comes from RNG, derived from the session root.' },
        { object: 'crypto', property: 'randomUUID', message: 'Ids must be derivable on replay. Derive from seq.' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date']", message: 'Engine code must not read the wall clock. Derive timestamps from the reduced clock.' },
        { selector: "CallExpression[callee.property.name='localeCompare']", message: 'localeCompare depends on runtime ICU data and can order the same two ids differently across engines. Use plain < / > comparison.' },
      ],
    },
  },
);
