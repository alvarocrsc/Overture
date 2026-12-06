import { fixedSqlText, sqlHelperName } from './sql-call.mjs';

const BOUND_LIMIT_OR_OFFSET = /\b(?:LIMIT|OFFSET)\s+\?/gi;

function isSqlIntegerCall(node) {
  return (
    node !== null &&
    node.type === 'CallExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'sqlInteger'
  );
}

const sqlLimitInteger = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require every bound LIMIT ? and OFFSET ? to receive a sqlInteger() value.',
    },
    messages: {
      limitNotInteger:
        'Bind each LIMIT ? and OFFSET ? with sqlInteger(n) in an inline params array. mysql2 sends JS numbers to prepared statements as DOUBLE, which MySQL 8.0.22+ rejects for LIMIT and OFFSET.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (sqlHelperName(node) === null) return;
        const [sql, params] = node.arguments;
        const text = fixedSqlText(sql);
        if (text === null) return;
        const placeholders = text.match(BOUND_LIMIT_OR_OFFSET)?.length ?? 0;
        if (placeholders === 0) return;
        const integerArgs =
          params?.type === 'ArrayExpression' ? params.elements.filter(isSqlIntegerCall).length : 0;
        if (integerArgs < placeholders) {
          context.report({ node: params ?? sql, messageId: 'limitNotInteger' });
        }
      },
    };
  },
};

export default sqlLimitInteger;
