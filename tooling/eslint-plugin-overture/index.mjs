import expressHidePoweredBy from './rules/express-hide-powered-by.mjs';
import noAwaitInLoop from './rules/no-await-in-loop.mjs';
import noDynamicSql from './rules/no-dynamic-sql.mjs';
import noJsdoc from './rules/no-jsdoc.mjs';
import noUncheckedZipRead from './rules/no-unchecked-zip-read.mjs';
import sqlImportJobStatusGuard from './rules/sql-import-job-status-guard.mjs';
import sqlLimitInteger from './rules/sql-limit-integer.mjs';
import sqlRatingThresholdParam from './rules/sql-rating-threshold-param.mjs';
import sqlTransactionHandle from './rules/sql-transaction-handle.mjs';
import sqlUpdateAssignIfSent from './rules/sql-update-assign-if-sent.mjs';

export {
  apiErrorMessageRestrictions,
  doubleCastRestrictions,
  errorResponseRestrictions,
  syntaxRestrictions,
  typescriptRules,
  uploadRestrictions,
  utcDateRestrictions,
} from './shared.mjs';

const plugin = {
  meta: { name: 'eslint-plugin-overture', version: '1.0.0' },
  rules: {
    'express-hide-powered-by': expressHidePoweredBy,
    'no-await-in-loop': noAwaitInLoop,
    'no-dynamic-sql': noDynamicSql,
    'no-jsdoc': noJsdoc,
    'no-unchecked-zip-read': noUncheckedZipRead,
    'sql-import-job-status-guard': sqlImportJobStatusGuard,
    'sql-limit-integer': sqlLimitInteger,
    'sql-rating-threshold-param': sqlRatingThresholdParam,
    'sql-transaction-handle': sqlTransactionHandle,
    'sql-update-assign-if-sent': sqlUpdateAssignIfSent,
  },
};

export default plugin;
