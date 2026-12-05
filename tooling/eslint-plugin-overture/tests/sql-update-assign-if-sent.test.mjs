import rule from '../rules/sql-update-assign-if-sent.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('sql-update-assign-if-sent', rule, {
  valid: [
    'execute(`UPDATE users SET bio = IF(?, ?, bio) WHERE id = ?`, [...assignIfSent(bio), id]);',
    "execute('INSERT INTO prefs (user_id, format) VALUES (?, ?) ON DUPLICATE KEY UPDATE format = COALESCE(?, format)', params);",
    "query('SELECT COALESCE(?, title) AS title FROM films WHERE id = ?', [fallback, id]);",
    "execute('UPDATE films SET title = COALESCE(original_title, title) WHERE id = ?', [id]);",
    'db.execute(`UPDATE users SET bio = COALESCE(?, bio)`, [bio]);',
  ],
  invalid: [
    {
      code: 'execute(`UPDATE users SET bio = COALESCE(?, bio) WHERE id = ?`, [bio, id]);',
      errors: [{ messageId: 'coalescePatch' }],
    },
    {
      code: "execute('\\n  UPDATE lists\\n     SET title = COALESCE( ?, title)\\n   WHERE id = ?', [title, id]);",
      errors: [{ messageId: 'coalescePatch' }],
    },
  ],
});
