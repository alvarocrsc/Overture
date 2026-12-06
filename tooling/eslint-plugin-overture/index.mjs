import noDynamicSql from './rules/no-dynamic-sql.mjs';
import noJsdoc from './rules/no-jsdoc.mjs';
import noUncheckedZipRead from './rules/no-unchecked-zip-read.mjs';
import sqlImportJobStatusGuard from './rules/sql-import-job-status-guard.mjs';
import sqlLimitInteger from './rules/sql-limit-integer.mjs';
import sqlUpdateAssignIfSent from './rules/sql-update-assign-if-sent.mjs';

export {
  apiErrorMessageRestrictions,
  doubleCastRestrictions,
  syntaxRestrictions,
  typescriptRules,
  uploadRestrictions,
} from './shared.mjs';

const plugin = {
  meta: { name: 'eslint-plugin-overture', version: '1.0.0' },
  rules: {
    'no-dynamic-sql': noDynamicSql,
    'no-jsdoc': noJsdoc,
    'no-unchecked-zip-read': noUncheckedZipRead,
    'sql-import-job-status-guard': sqlImportJobStatusGuard,
    'sql-limit-integer': sqlLimitInteger,
    'sql-update-assign-if-sent': sqlUpdateAssignIfSent,
  },
};

export default plugin;
