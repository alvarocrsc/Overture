function isBoundary(node) {
  return (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression' ||
    (node.type === 'ForOfStatement' && node.await === true)
  );
}

function isLooped(node, parent) {
  switch (parent.type) {
    case 'ForStatement':
      return node === parent.test || node === parent.update || node === parent.body;
    case 'ForOfStatement':
    case 'ForInStatement':
      return node === parent.body || (node === parent.left && node.kind === 'await using');
    case 'WhileStatement':
    case 'DoWhileStatement':
      return node === parent.test || node === parent.body;
    default:
      return false;
  }
}

const noAwaitInLoop = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow await inside a loop body, test or update.',
    },
    messages: {
      awaitInLoop:
        "Don't await inside a loop: batch rows into one multi-row statement with executeMany, run independent calls together with Promise.all, or bound a fan-out with mapWithConcurrency (backend/src/utils/concurrency.ts).",
    },
    schema: [],
  },
  create(context) {
    function check(awaitNode) {
      if (awaitNode.type === 'VariableDeclaration' && awaitNode.kind !== 'await using') return;
      if (awaitNode.type === 'ForOfStatement' && awaitNode.await !== true) return;
      let node = awaitNode;
      let parent = node.parent;
      while (parent && !isBoundary(parent)) {
        if (isLooped(node, parent)) {
          context.report({ node: awaitNode, messageId: 'awaitInLoop' });
          return;
        }
        node = parent;
        parent = parent.parent;
      }
    }

    return {
      AwaitExpression: check,
      ForOfStatement: check,
      VariableDeclaration: check,
    };
  },
};

export default noAwaitInLoop;
