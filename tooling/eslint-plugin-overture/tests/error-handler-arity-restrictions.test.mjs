import { builtinRules } from 'eslint/use-at-your-own-risk';
import { errorHandlerArityRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = errorHandlerArityRestrictions;

ruleTester.run('no-restricted-syntax (error handler arity)', noRestrictedSyntax, {
  valid: [
    { code: 'const handler: ErrorRequestHandler = (err, _req, res, _next) => { res.end(); };', options },
    { code: 'const handler: RequestHandler = (_req, res) => { res.end(); };', options },
    { code: 'const handler: ErrorRequestHandler = function (err, req, res, next) { next(err); };', options },
  ],
  invalid: [
    { code: 'const handler: ErrorRequestHandler = (err, _req, res) => { res.end(); };', options, errors: 1 },
    { code: 'const handler: ErrorRequestHandler = function (err, req, res) { res.end(); };', options, errors: 1 },
  ],
});
