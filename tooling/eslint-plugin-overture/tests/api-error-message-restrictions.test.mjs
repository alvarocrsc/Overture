import { builtinRules } from 'eslint/use-at-your-own-risk';
import { apiErrorMessageRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = apiErrorMessageRestrictions;

ruleTester.run('no-restricted-syntax (api error messages)', noRestrictedSyntax, {
  valid: [
    { code: "const message = getApiErrorMessage(err, 'Something went wrong.');", options },
    { code: 'const films = response.data.data;', options },
    { code: 'const status = err.response?.status;', options },
  ],
  invalid: [
    {
      code: "const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Something went wrong.';",
      options,
      errors: 1,
    },
    { code: 'const message = error.response.data.error;', options, errors: 1 },
  ],
});
