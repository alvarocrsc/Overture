import { fixedSqlText, sqlHelperName } from './sql-call.mjs';

const UPDATE_STATEMENT = /^\s*UPDATE\b/i;
const COALESCE_BOUND_VALUE = /=\s*COALESCE\(\s*\?/i;

const sqlUpdateAssignIfSent = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require UPDATE statements to keep unsent columns with IF(?, ?, col) instead of COALESCE(?, col).',
    },
    messages: {
      coalescePatch:
        'Assign optional columns in an UPDATE with `col = IF(?, ?, col)` and spread `...assignIfSent(value)` into the params. COALESCE(?, col) cannot tell an omitted field from an explicit null, so a nullable column could never be cleared.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (sqlHelperName(node) === null) return;
        const [sql] = node.arguments;
        const text = fixedSqlText(sql);
        if (text === null) return;
        if (UPDATE_STATEMENT.test(text) && COALESCE_BOUND_VALUE.test(text)) {
          context.report({ node: sql, messageId: 'coalescePatch' });
        }
      },
    };
  },
};

export default sqlUpdateAssignIfSent;
