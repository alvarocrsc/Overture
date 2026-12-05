import eslintComments from '@eslint-community/eslint-plugin-eslint-comments';
import js from '@eslint/js';
import checkFile from 'eslint-plugin-check-file';
import { defineConfig, globalIgnores } from 'eslint/config';
import { configs as tseslintConfigs } from 'typescript-eslint';
import overture, {
  doubleCastRestrictions,
  typescriptRules,
} from '../tooling/eslint-plugin-overture/index.mjs';

const restrictedImports = [
  {
    name: 'bcrypt',
    message: "Import from 'bcryptjs' instead: it is pure JS and installs on every platform.",
  },
  {
    name: 'axios',
    message: 'Use native fetch, through the helpers in src/config (tmdbFetch, youtubeSearch).',
  },
  {
    name: 'express-validator',
    message: 'Validate with a zod schema, through the validate() middleware or schema.parse().',
  },
];

const controllerRestrictions = [
  {
    selector: 'TryStatement',
    message:
      'Controllers never catch: Express 5 forwards thrown errors to the global error handler. Throw AppError for expected failures.',
  },
  {
    selector: "CallExpression[callee.name='next']",
    message:
      'Controllers never call next(): throw AppError and Express 5 forwards it to the error handler.',
  },
];

export default defineConfig([
  globalIgnores(['dist/']),
  js.configs.recommended,
  tseslintConfigs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    plugins: {
      '@eslint-community/eslint-comments': eslintComments,
      'check-file': checkFile,
      overture,
    },
    rules: {
      ...typescriptRules,
      'overture/no-dynamic-sql': 'error',
      'overture/sql-limit-integer': 'error',
      'overture/sql-update-assign-if-sent': 'error',
      '@typescript-eslint/no-restricted-imports': ['error', { paths: restrictedImports }],
      'check-file/filename-naming-convention': [
        'error',
        { 'src/**/*.ts': 'KEBAB_CASE', '*.ts': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
    },
  },
  {
    files: ['src/controllers/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...doubleCastRestrictions, ...controllerRestrictions],
    },
  },
  {
    files: ['src/middleware/error-handler.ts'],
    rules: { 'no-console': ['error', { allow: ['error'] }] },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslintConfigs.disableTypeChecked],
  },
]);
