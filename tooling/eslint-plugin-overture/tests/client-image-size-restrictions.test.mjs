import { builtinRules } from 'eslint/use-at-your-own-risk';
import { clientImageSizeRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = clientImageSizeRestrictions;

ruleTester.run('no-restricted-syntax (client image sizes)', noRestrictedSyntax, {
  valid: [
    { code: "const schema = z.object({ file_path: z.string().startsWith('/') });", options },
    { code: 'const banner = { source_width: image.width, source_height: image.height };', options },
    { code: 'const schema = z.object({ crop: z.object({ w: z.number(), h: z.number() }) });', options },
    { code: 'const schema = z.object({ widthUnit: z.string() });', options },
  ],
  invalid: [
    {
      code: 'const schema = z.object({ source_width: z.number(), source_height: z.number() });',
      options,
      errors: 2,
    },
    { code: 'const schema = base.extend({ width: z.number().int() });', options, errors: 1 },
    { code: "const schema = z.strictObject({ 'height': z.number() });", options, errors: 1 },
  ],
});
