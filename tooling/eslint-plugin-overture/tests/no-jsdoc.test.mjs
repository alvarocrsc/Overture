import rule from '../rules/no-jsdoc.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('no-jsdoc', rule, {
  valid: [
    'const a = 1;',
    '// The socket path bypasses TLS negotiation on MySQL 8.4.\nconst b = 2;',
    '/* plain block comment */\nconst c = 3;',
    '/**/\nconst d = 4;',
    'const doc = "/** not a comment */";',
  ],
  invalid: [
    {
      code: '/** Returns the user. */\nfunction getUser(): void {}',
      errors: [{ messageId: 'jsdoc' }],
    },
    {
      code: '/**\n * @param id - The id.\n */\nexport function find(id: number): number { return id; }',
      errors: [{ messageId: 'jsdoc' }],
    },
    {
      code: 'interface Props {\n  /** Tap handler. */\n  onPress: () => void;\n}',
      errors: [{ messageId: 'jsdoc' }],
    },
    {
      code: '/** One. */\nconst a = 1;\n/** Two. */\nconst b = 2;',
      errors: [{ messageId: 'jsdoc' }, { messageId: 'jsdoc' }],
    },
  ],
});
