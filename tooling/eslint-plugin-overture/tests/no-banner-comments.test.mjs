import rule from '../rules/no-banner-comments.mjs';
import { ruleTester } from './rule-tester.mjs';

const jsx = { parserOptions: { ecmaFeatures: { jsx: true } } };

ruleTester.run('no-banner-comments', rule, {
  valid: [
    '// TMDB answers bursts above 40 requests per second with 429s.\nconst a = 1;',
    "const divider = '----';",
    '// a - b, then c -- d\nconst b = 2;',
    '/* x = y */\nconst c = 3;',
    { code: 'const view = <View>{/* the first child */}<Text /></View>;', languageOptions: jsx },
  ],
  invalid: [
    {
      code: '// ─── Routes ──────────────────────────────\napp.use(router);',
      errors: [{ messageId: 'banner' }],
    },
    {
      code: '// ---------------------------------------------\n// Helpers\n// ---------------------------------------------\nfunction help(): void {}',
      errors: [{ messageId: 'banner' }, { messageId: 'banner' }],
    },
    {
      code: 'const view = <View>{/* ── Header ── */}<Text /></View>;',
      languageOptions: jsx,
      errors: [{ messageId: 'banner' }],
    },
    {
      code: '/* ==== Styles ==== */\nconst styles = {};',
      errors: [{ messageId: 'banner' }],
    },
    {
      code: '// ━━ Left-side constants\nconst LEFT = 1;',
      errors: [{ messageId: 'banner' }],
    },
  ],
});
