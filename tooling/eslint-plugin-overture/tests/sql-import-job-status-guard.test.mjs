import rule from '../rules/sql-import-job-status-guard.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('sql-import-job-status-guard', rule, {
  valid: [
    "execute('UPDATE import_jobs SET current_step = ? WHERE id = ? AND status = ?', [step, id, 'processing']);",
    'execute(`UPDATE import_jobs SET heartbeat_at = NOW() WHERE instance_id = ? AND status IN (?, ?)`, params);',
    "execute('\\n  UPDATE import_jobs ij\\n     SET ij.status = ?\\n   WHERE ij.id = ? AND ij.status = ?', params);",
    "execute('UPDATE users SET bio = ? WHERE id = ?', [bio, id]);",
    "query('SELECT status FROM import_jobs WHERE id = ?', [id]);",
    "execute('INSERT INTO import_jobs (user_id, status) VALUES (?, ?)', [userId, 'pending']);",
  ],
  invalid: [
    {
      code: "execute('UPDATE import_jobs SET current_step = ? WHERE id = ?', [step, id]);",
      errors: [{ messageId: 'unguardedUpdate' }],
    },
    {
      code: 'execute(`UPDATE import_jobs SET status = ?, error_log = ? WHERE id = ?`, params);',
      errors: [{ messageId: 'unguardedUpdate' }],
    },
    {
      code: "execute('UPDATE import_jobs SET status = ?', ['failed']);",
      errors: [{ messageId: 'unguardedUpdate' }],
    },
    {
      code: "execute('UPDATE import_jobs SET failed_items = failed_items + 1 WHERE id = ? AND current_status = ?', params);",
      errors: [{ messageId: 'unguardedUpdate' }],
    },
  ],
});
