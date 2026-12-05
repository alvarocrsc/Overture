import noDynamicSql from './rules/no-dynamic-sql.mjs';
import noJsdoc from './rules/no-jsdoc.mjs';
import sqlLimitInteger from './rules/sql-limit-integer.mjs';
import sqlUpdateAssignIfSent from './rules/sql-update-assign-if-sent.mjs';

export { doubleCastRestrictions, typescriptRules } from './shared.mjs';

const plugin = {
  meta: { name: 'eslint-plugin-overture', version: '1.0.0' },
  rules: {
    'no-dynamic-sql': noDynamicSql,
    'no-jsdoc': noJsdoc,
    'sql-limit-integer': sqlLimitInteger,
    'sql-update-assign-if-sent': sqlUpdateAssignIfSent,
  },
};

export default plugin;
