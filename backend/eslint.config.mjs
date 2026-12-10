import eslintComments from '@eslint-community/eslint-plugin-eslint-comments';
import js from '@eslint/js';
import checkFile from 'eslint-plugin-check-file';
import { defineConfig, globalIgnores } from 'eslint/config';
import { configs as tseslintConfigs } from 'typescript-eslint';
import overture, {
  clientImageSizeRestrictions,
  commentRules,
  errorHandlerArityRestrictions,
  errorResponseRestrictions,
  imageLanguageRestrictions,
  syntaxRestrictions,
  typescriptRules,
  uploadRestrictions,
  utcDateRestrictions,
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

const restrictedGlobals = [
  {
    name: 'fetch',
    message:
      'Call external services through fetchUpstream or fetchUpstreamJson from src/utils/upstream-fetch.ts: they apply a timeout and turn upstream failures into AppError 404 or 502.',
  },
];

const upstreamFetchModule = 'src/utils/upstream-fetch.ts';

const zipArchiveModule = 'src/utils/zip-archive.ts';

const admZipRestriction = {
  name: 'adm-zip',
  message: `Only ${zipArchiveModule} may import adm-zip. Open uploaded ZIPs with openZipArchive(filePath, limits) and read entries with readText(entryPath): it size-checks every entry before inflating.`,
};

const backendSyntaxRestrictions = [
  ...syntaxRestrictions,
  ...uploadRestrictions,
  ...errorResponseRestrictions,
  ...errorHandlerArityRestrictions,
  ...utcDateRestrictions,
  ...clientImageSizeRestrictions,
  ...imageLanguageRestrictions,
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
      ...commentRules,
      'overture/no-await-in-loop': 'error',
      'overture/no-dynamic-sql': 'error',
      'overture/no-sql-comments': 'error',
      'overture/sql-limit-integer': 'error',
      'overture/sql-update-assign-if-sent': 'error',
      'overture/sql-import-job-status-guard': 'error',
      'overture/sql-rating-threshold-param': 'error',
      'overture/sql-transaction-handle': 'error',
      'overture/express-hide-powered-by': 'error',
      'overture/express-route-order': 'error',
      'overture/no-unchecked-zip-read': 'error',
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
      'no-restricted-syntax': ['error', ...backendSyntaxRestrictions],
      'no-restricted-globals': ['error', ...restrictedGlobals],
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { paths: [...restrictedImports, admZipRestriction] },
      ],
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
      'no-restricted-syntax': ['error', ...backendSyntaxRestrictions, ...controllerRestrictions],
    },
  },
  {
    files: [zipArchiveModule],
    rules: { '@typescript-eslint/no-restricted-imports': ['error', { paths: restrictedImports }] },
  },
  {
    files: [upstreamFetchModule],
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    files: ['src/utils/log-error.ts'],
    rules: { 'no-console': ['error', { allow: ['error'] }] },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslintConfigs.disableTypeChecked],
  },
]);
