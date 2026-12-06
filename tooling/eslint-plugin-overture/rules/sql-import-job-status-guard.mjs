import { fixedSqlText, sqlHelperName } from './sql-call.mjs';

const IMPORT_JOBS_UPDATE = /^\s*UPDATE\s+import_jobs\b/i;
const WHERE_KEYWORD = /\bWHERE\b/gi;
const STATUS_COLUMN = /\bstatus\b/i;

function whereClause(text) {
  const matches = [...text.matchAll(WHERE_KEYWORD)];
  const last = matches.at(-1);
  return last === undefined ? null : text.slice(last.index);
}

const sqlImportJobStatusGuard = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require every UPDATE of import_jobs to constrain the status the job must still be in.',
    },
    messages: {
      unguardedUpdate:
        'Constrain `status` in the WHERE clause of every import_jobs UPDATE, e.g. `WHERE id = ? AND status = ?` with the status the job must still be in. Shutdown and the stale-heartbeat sweep fail jobs from outside the running import, and an unguarded write would overwrite them.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (sqlHelperName(node) === null) return;
        const [sql] = node.arguments;
        const text = fixedSqlText(sql);
        if (text === null || !IMPORT_JOBS_UPDATE.test(text)) return;
        const where = whereClause(text);
        if (where === null || !STATUS_COLUMN.test(where)) {
          context.report({ node: sql, messageId: 'unguardedUpdate' });
        }
      },
    };
  },
};

export default sqlImportJobStatusGuard;
