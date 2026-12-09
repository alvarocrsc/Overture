import rule from '../rules/no-sql-comments.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('no-sql-comments', rule, {
  valid: [
    "query('SELECT id FROM films WHERE id = ?', [id]);",
    "query(`SELECT COALESCE(p.format, 'stars') AS format FROM user_preferences p`);",
    "query(`SELECT id FROM films WHERE title = '-- not a comment' AND note <> '/* nor this */'`);",
    'query(`SELECT r.value - -1 AS shifted FROM ratings r`);',
    "pool.query('SELECT 1 -- unchecked helper');",
  ],
  invalid: [
    {
      code: 'query(`SELECT id\n       -- the newest first\n     FROM films ORDER BY id DESC`);',
      errors: [{ messageId: 'sqlComment' }],
    },
    {
      code: "execute('UPDATE films SET title = ? /* keep */ WHERE id = ?', [title, id]);",
      errors: [{ messageId: 'sqlComment' }],
    },
    {
      code: 'queryMany(`SELECT id FROM films WHERE id IN (?) --`, [ids]);',
      errors: [{ messageId: 'sqlComment' }],
    },
  ],
});
