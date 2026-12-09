import { fixedSqlText, sqlHelperName } from './sql-call.mjs';

const noDynamicSql = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require the SQL passed to query(), queryMany(), execute() and executeMany() to be fixed text.',
    },
    messages: {
      dynamicSql:
        '{{helper}}() needs fixed SQL text: a plain string or a template literal without ${}. Bind values with ?, bind LIMIT/OFFSET with sqlInteger(), set optional PATCH columns with IF(?, ?, col) and assignIfSent(), expand lists with queryMany() and IN (?), or write one explicit query per branch.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const helper = sqlHelperName(node);
        if (helper === null) return;
        const [sql] = node.arguments;
        if (sql === undefined || fixedSqlText(sql) !== null) return;
        context.report({ node: sql, messageId: 'dynamicSql', data: { helper } });
      },
    };
  },
};

export default noDynamicSql;
