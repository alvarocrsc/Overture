function isExpressAppFactory(node) {
  return node.callee.type === 'Identifier' && node.callee.name === 'express' && node.arguments.length === 0;
}

function disablesPoweredBy(node) {
  const { callee, arguments: args } = node;
  if (callee.type !== 'MemberExpression' || callee.property.type !== 'Identifier') return false;
  const [setting] = args;
  return callee.property.name === 'disable' && setting?.type === 'Literal' && setting.value === 'x-powered-by';
}

const expressHidePoweredBy = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require every Express app to disable the X-Powered-By header.',
    },
    messages: {
      poweredByEnabled:
        "Call app.disable('x-powered-by') right after creating the Express app, so responses don't advertise the framework.",
    },
    schema: [],
  },
  create(context) {
    const appFactories = [];
    let disabled = false;
    return {
      CallExpression(node) {
        if (isExpressAppFactory(node)) appFactories.push(node);
        if (disablesPoweredBy(node)) disabled = true;
      },
      'Program:exit'() {
        if (disabled) return;
        for (const node of appFactories) {
          context.report({ node, messageId: 'poweredByEnabled' });
        }
      },
    };
  },
};

export default expressHidePoweredBy;
