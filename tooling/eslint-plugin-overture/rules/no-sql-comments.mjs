import { fixedSqlText, sqlHelperName } from './sql-call.mjs';

const QUOTED_TEXT = /'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g;
const SQL_COMMENT = /(?:^|\s)--(?:\s|$)|\/\*/m;

const noSqlComments = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow -- and /* */ comments inside SQL passed to the query helpers.',
    },
    messages: {
      sqlComment:
        'Delete the SQL comment: the comment rules cannot see inside strings. Move its meaning into column aliases or names, or keep a rare why as a // comment above the call.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (sqlHelperName(node) === null) return;
        const text = fixedSqlText(node.arguments[0]);
        if (text === null) return;
        if (SQL_COMMENT.test(text.replace(QUOTED_TEXT, "''"))) {
          context.report({ node: node.arguments[0], messageId: 'sqlComment' });
        }
      },
    };
  },
};

export default noSqlComments;
