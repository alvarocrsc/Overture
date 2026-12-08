import rule from '../rules/sql-rating-threshold-param.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('sql-rating-threshold-param', rule, {
  valid: [
    'query(`SELECT SUM(CASE WHEN r.value >= ? THEN 1 ELSE 0 END) AS positive FROM ratings r`, [7]);',
    'query(`SELECT c.id FROM ratings r GROUP BY c.id HAVING friend_count >= 2 AND (MAX(r.value) - MIN(r.value)) >= ?`, [3]);',
    "execute('INSERT INTO ratings (user_id, film_id, value) VALUES (?, ?, ?)', params);",
    "execute('INSERT INTO ratings (user_id, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = COALESCE(VALUES(value), value)', params);",
    "query('SELECT id FROM ratings WHERE user_id = ? LIMIT 1', [userId]);",
  ],
  invalid: [
    {
      code: 'query(`SELECT SUM(CASE WHEN r.value >= 3.5 THEN 1 ELSE 0 END) AS positive FROM ratings r`);',
      errors: [{ messageId: 'literalThreshold' }],
    },
    {
      code: 'query(`SELECT c.id FROM ratings r GROUP BY c.id HAVING (MAX(r.value) - MIN(r.value)) >= 1.5`);',
      errors: [{ messageId: 'literalThreshold' }],
    },
    {
      code: "query('SELECT COUNT(*) AS loved FROM ratings WHERE 9 <= value AND user_id = ?', [userId]);",
      errors: [{ messageId: 'literalThreshold' }],
    },
  ],
});
