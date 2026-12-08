import { builtinRules } from 'eslint/use-at-your-own-risk';
import { errorResponseRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = errorResponseRestrictions;

ruleTester.run('no-restricted-syntax (error responses)', noRestrictedSyntax, {
  valid: [
    { code: "res.status(500).json({ error: 'An unexpected error occurred' });", options },
    { code: 'res.status(err.statusCode).json({ error: err.message });', options },
    { code: "res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.message });", options },
  ],
  invalid: [
    { code: 'res.status(500).json({ error: err.message });', options, errors: 1 },
    {
      code: "res.status(500).json({ error: err instanceof Error ? err.message : 'Unexpected' });",
      options,
      errors: 1,
    },
    { code: 'res.status(500).send(error.message);', options, errors: 1 },
  ],
});
