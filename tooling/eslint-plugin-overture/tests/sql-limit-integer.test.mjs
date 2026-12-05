import rule from '../rules/sql-limit-integer.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('sql-limit-integer', rule, {
  valid: [
    "query('SELECT id FROM films LIMIT ?', [sqlInteger(limit)]);",
    'query(`SELECT id FROM films WHERE user_id = ? LIMIT ? OFFSET ?`, [userId, sqlInteger(limit), sqlInteger(offset)]);',
    "query('SELECT id FROM films LIMIT 1');",
    "query('SELECT id FROM films WHERE id = ?', [id]);",
    'pool.query(`SELECT id FROM films LIMIT ?`, [limit]);',
  ],
  invalid: [
    {
      code: "query('SELECT id FROM films LIMIT ?', [limit]);",
      errors: [{ messageId: 'limitNotInteger' }],
    },
    {
      code: 'query(`SELECT id FROM films LIMIT ? OFFSET ?`, [sqlInteger(limit), offset]);',
      errors: [{ messageId: 'limitNotInteger' }],
    },
    {
      code: "query('SELECT id FROM films LIMIT ?', params);",
      errors: [{ messageId: 'limitNotInteger' }],
    },
    {
      code: "query('SELECT id FROM films LIMIT ?');",
      errors: [{ messageId: 'limitNotInteger' }],
    },
  ],
});
