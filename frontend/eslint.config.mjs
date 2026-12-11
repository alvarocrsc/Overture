import eslintComments from '@eslint-community/eslint-plugin-eslint-comments';
import js from '@eslint/js';
import expoConfig from 'eslint-config-expo/flat.js';
import checkFile from 'eslint-plugin-check-file';
import reactHooks from 'eslint-plugin-react-hooks';
import reactNative from 'eslint-plugin-react-native';
import { defineConfig, globalIgnores } from 'eslint/config';
import { configs as tseslintConfigs } from 'typescript-eslint';
import overture, {
  commentRules,
  apiErrorMessageRestrictions,
  imageLanguageRestrictions,
  syntaxRestrictions,
  typescriptRules,
  youtubeEmbedSourceRestrictions,
  youtubePlaybackStartRestrictions,
  youtubePlayerParamRestrictions,
  youtubeWebViewNavigationRestrictions,
} from '../tooling/eslint-plugin-overture/index.mjs';

const nativeApiRestrictions = [
  {
    name: 'react-native',
    importNames: ['Animated'],
    message: 'Import Animated from react-native-reanimated, not react-native.',
  },
  {
    name: 'react-native',
    importNames: ['PanResponder'],
    message: 'Use the react-native-gesture-handler Gesture API (Gesture.Pan with GestureDetector), not PanResponder.',
  },
  {
    name: 'react-native',
    importNames: ['KeyboardAvoidingView'],
    message: 'Import KeyboardAvoidingView from react-native-keyboard-controller, not react-native.',
  },
  {
    name: 'react-native',
    importNames: ['Image', 'ImageBackground'],
    message:
      'Use Image from expo-image. For a background, render an absolutely positioned expo-image Image behind the content.',
  },
  {
    name: 'react-native-reanimated',
    importNames: ['runOnJS'],
    message: 'runOnJS is deprecated: call scheduleOnRN(fn, ...args) from react-native-worklets.',
  },
  {
    name: 'react-native-worklets',
    importNames: ['runOnJS'],
    message: 'runOnJS is deprecated: call scheduleOnRN(fn, ...args) from react-native-worklets.',
  },
];

const youtubeBackgroundPlayerRestriction = {
  group: ['**/YoutubeBackgroundPlayer'],
  message:
    'Render an autoplaying trailer with BackdropTrailer from src/components/shared/BackdropTrailer.tsx, which keeps the card backdrop over the player whenever YouTube is not PLAYING; only BackdropTrailer imports YoutubeBackgroundPlayer.',
};

const axiosRestriction = {
  name: 'axios',
  allowTypeImports: true,
  message: 'Send requests through the configured axios instance: import api from src/lib/api.ts.',
};

function promoteSetting(setting) {
  if (setting === 'warn' || setting === 1) return 'error';
  if (Array.isArray(setting) && (setting[0] === 'warn' || setting[0] === 1)) {
    return ['error', ...setting.slice(1)];
  }
  return setting;
}

function promoteWarnings(configs) {
  return configs.map((config) =>
    config.rules === undefined
      ? config
      : {
          ...config,
          rules: Object.fromEntries(
            Object.entries(config.rules).map(([name, setting]) => [name, promoteSetting(setting)]),
          ),
        },
  );
}

export default defineConfig([
  globalIgnores(['.expo/', 'ios/', 'android/', 'dist/', 'web-build/', 'expo-env.d.ts']),
  js.configs.recommended,
  promoteWarnings(expoConfig),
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
      'react-hooks': reactHooks,
      'react-native': reactNative,
      overture,
    },
    rules: {
      ...typescriptRules,
      ...commentRules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'react-native/no-inline-styles': 'error',
      'overture/no-await-in-loop': 'error',
      'no-restricted-syntax': [
        'error',
        ...syntaxRestrictions,
        ...apiErrorMessageRestrictions,
        ...imageLanguageRestrictions,
        ...youtubeEmbedSourceRestrictions,
        ...youtubePlayerParamRestrictions,
        ...youtubePlaybackStartRestrictions,
        ...youtubeWebViewNavigationRestrictions,
      ],
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [...nativeApiRestrictions, axiosRestriction],
          patterns: [youtubeBackgroundPlayerRestriction],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Send requests through the axios instance in src/lib/api.ts.' },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message:
            'Random visuals must stay stable for the whole visit: pick with seededPick(items, visitSeed, key) from src/utils/seeded-pick.utils.ts, seeding once per screen with useState(Date.now). Math.random() in render reshuffles on every re-render, recycle and refetch.',
        },
      ],
      'check-file/filename-naming-convention': [
        'error',
        {
          'src/components/**/*.tsx': 'PASCAL_CASE',
          'src/context/**/*.tsx': 'PASCAL_CASE',
          'components/**/*.tsx': 'PASCAL_CASE',
          'src/**/*.ts': 'KEBAB_CASE',
          'components/**/*.ts': 'KEBAB_CASE',
          'constants/**/*.ts': 'KEBAB_CASE',
        },
        { ignoreMiddleExtensions: true },
      ],
    },
  },
  {
    files: ['src/lib/api.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { paths: nativeApiRestrictions, patterns: [youtubeBackgroundPlayerRestriction] },
      ],
      'no-restricted-syntax': [
        'error',
        ...syntaxRestrictions,
        ...imageLanguageRestrictions,
        ...youtubeEmbedSourceRestrictions,
        ...youtubePlayerParamRestrictions,
        ...youtubePlaybackStartRestrictions,
        ...youtubeWebViewNavigationRestrictions,
      ],
    },
  },
  {
    files: ['src/lib/youtube-embed.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...syntaxRestrictions,
        ...apiErrorMessageRestrictions,
        ...imageLanguageRestrictions,
        ...youtubePlayerParamRestrictions,
        ...youtubePlaybackStartRestrictions,
        ...youtubeWebViewNavigationRestrictions,
      ],
    },
  },
  {
    files: ['src/components/shared/BackdropTrailer.tsx'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { paths: [...nativeApiRestrictions, axiosRestriction] },
      ],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslintConfigs.disableTypeChecked],
  },
]);
