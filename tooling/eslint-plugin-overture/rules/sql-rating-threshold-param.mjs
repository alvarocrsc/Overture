import { fixedSqlText, sqlHelperName } from './sql-call.mjs';

const OPERATOR = '(?:>=|<=|<>|!=|=|>|<)';
const VALUE_THEN_LITERAL = new RegExp(`\\bvalue\\)*\\s*${OPERATOR}\\s*-?\\d`, 'i');
const LITERAL_THEN_VALUE = new RegExp(`\\d\\s*${OPERATOR}\\s*[\\w.(]*\\bvalue\\b`, 'i');

const sqlRatingThresholdParam = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require rating values in SQL to be compared against bound parameters, never numeric literals.',
    },
    messages: {
      literalThreshold:
        'Compare rating values with a bound parameter (`r.value >= ?`) whose value comes from a named constant on the 0–10 scale, such as DIVIDES_POSITIVE_MIN_RATING. A numeric literal in the SQL hides the threshold from anyone changing the rating scale.',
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
        if (VALUE_THEN_LITERAL.test(text) || LITERAL_THEN_VALUE.test(text)) {
          context.report({ node: sql, messageId: 'literalThreshold' });
        }
      },
    };
  },
};

export default sqlRatingThresholdParam;
