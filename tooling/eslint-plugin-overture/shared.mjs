const CAST = ':matches(TSAsExpression, TSTypeAssertion)';

export const doubleCastRestrictions = [
  {
    selector: `${CAST}[expression.type=/^(TSAsExpression|TSTypeAssertion)$/]`,
    message:
      'Double casts hide type errors. Fix the type at its source: correct the declaration, add a module augmentation, or write a typed helper or type guard.',
  },
  {
    selector: `${CAST}[typeAnnotation.type='TSUnknownKeyword']`,
    message:
      'Casting to unknown is the first half of a double cast. Fix the type at its source: correct the declaration, add a module augmentation, or write a typed helper or type guard.',
  },
];

export const typescriptRules = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/consistent-type-imports': [
    'error',
    { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
  ],
  '@typescript-eslint/no-unused-vars': [
    'error',
    {
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
      caughtErrorsIgnorePattern: '^_',
      ignoreRestSiblings: true,
    },
  ],
  '@typescript-eslint/explicit-module-boundary-types': 'error',
  '@typescript-eslint/ban-ts-comment': [
    'error',
    { 'ts-check': true, 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
  ],
  '@eslint-community/eslint-comments/no-use': ['error', { allow: [] }],
  'no-console': 'error',
  'no-restricted-syntax': ['error', ...doubleCastRestrictions],
};
