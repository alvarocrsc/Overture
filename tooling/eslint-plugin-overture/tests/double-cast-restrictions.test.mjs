import { builtinRules } from 'eslint/use-at-your-own-risk';
import { doubleCastRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = doubleCastRestrictions;

ruleTester.run('no-restricted-syntax (double casts)', noRestrictedSyntax, {
  valid: [
    { code: 'const a = value as Film;', options },
    { code: 'const b = rows as const;', options },
    { code: 'const c = value satisfies Film;', options },
  ],
  invalid: [
    {
      code: 'const a = value as unknown as Film;',
      options,
      errors: 2,
    },
    {
      code: 'const b = (value as Partial<Film>) as Film;',
      options,
      errors: 1,
    },
    {
      code: 'const c = value as unknown;',
      options,
      errors: 1,
    },
  ],
});
