const noJsdoc = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow JSDoc blocks; names and types document the code.',
    },
    messages: {
      jsdoc:
        'JSDoc blocks are not allowed. Delete it, and move its meaning into names or types. If it states a non-obvious why the code cannot express, rewrite it as a short // comment.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === 'Block' && comment.value.startsWith('*')) {
            context.report({ loc: comment.loc, messageId: 'jsdoc' });
          }
        }
      },
    };
  },
};

export default noJsdoc;
