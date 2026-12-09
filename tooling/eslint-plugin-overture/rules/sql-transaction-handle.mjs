import { sqlHelperName } from './sql-call.mjs';

const TRANSACTION_ARGUMENT_INDEX = 2;

function transactionCallback(node) {
  if (node.callee.type !== 'Identifier' || node.callee.name !== 'withTransaction') return null;
  const [work] = node.arguments;
  if (work === undefined) return null;
  if (work.type !== 'ArrowFunctionExpression' && work.type !== 'FunctionExpression') return null;
  const [handle] = work.params;
  return { call: node, handleName: handle?.type === 'Identifier' ? handle.name : null };
}

const sqlTransactionHandle = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require every SQL helper call inside a withTransaction() callback to pass the transaction.',
    },
    messages: {
      missingHandle:
        'Inside withTransaction(), pass the transaction as the third argument: {{helper}}(sql, params, {{handle}}). Without it the statement runs on another pool connection, outside the transaction, and can wait on the transaction\'s own locks until the lock wait timeout.',
    },
    schema: [],
  },
  create(context) {
    const scopes = [];
    return {
      CallExpression(node) {
        const callback = transactionCallback(node);
        if (callback !== null) {
          scopes.push(callback);
          return;
        }
        const helper = sqlHelperName(node);
        const scope = scopes.at(-1);
        if (helper === null || scope === undefined) return;
        const passed = node.arguments[TRANSACTION_ARGUMENT_INDEX];
        const passesHandle =
          scope.handleName !== null &&
          passed?.type === 'Identifier' &&
          passed.name === scope.handleName;
        if (!passesHandle) {
          context.report({
            node,
            messageId: 'missingHandle',
            data: { helper, handle: scope.handleName ?? 'tx' },
          });
        }
      },
      'CallExpression:exit'(node) {
        if (scopes.at(-1)?.call === node) scopes.pop();
      },
    };
  },
};

export default sqlTransactionHandle;
