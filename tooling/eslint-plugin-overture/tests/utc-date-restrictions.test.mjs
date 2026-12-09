import { builtinRules } from 'eslint/use-at-your-own-risk';
import { utcDateRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = utcDateRestrictions;

ruleTester.run('no-restricted-syntax (UTC dates)', noRestrictedSyntax, {
  valid: [
    { code: 'd.setUTCDate(d.getUTCDate() + 1);', options },
    { code: 'const day = new Date().toISOString().slice(0, 10);', options },
    { code: 'const ms = d.getTime();', options },
    { code: 'const elapsed = d.getMilliseconds();', options },
  ],
  invalid: [
    { code: 'const y = d.getFullYear();', options, errors: 1 },
    { code: 'today.setHours(0, 0, 0, 0);', options, errors: 1 },
    { code: 'd.setDate(d.getDate() - 1);', options, errors: 2 },
    { code: 'const weekday = new Date().getDay();', options, errors: 1 },
  ],
});
