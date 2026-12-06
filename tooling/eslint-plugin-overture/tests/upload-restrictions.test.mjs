import { builtinRules } from 'eslint/use-at-your-own-risk';
import { uploadRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = uploadRestrictions;

ruleTester.run('no-restricted-syntax (uploads)', noRestrictedSyntax, {
  valid: [
    {
      code: "multer({ fileFilter: (_req, file, cb) => { cb(new AppError('Only ZIP files are accepted.', 400)); } });",
      options,
    },
    {
      code: 'multer.diskStorage({ filename: (_req, _file, cb) => { cb(null, `import-${randomUUID()}.zip`); } });',
      options,
    },
    { code: "throw new Error('Missing required environment variable');", options },
    { code: 'const destUri = `${cacheDir}letterboxd-${Date.now()}.zip`;', options },
  ],
  invalid: [
    {
      code: "multer({ fileFilter: (_req, file, cb) => { cb(new Error('Only ZIP files are accepted')); } });",
      options,
      errors: 1,
    },
    {
      code: "export const upload = multer({ storage, fileFilter(_req, file, cb) { if (!ok) cb(new Error('Bad type')); else cb(null, true); } });",
      options,
      errors: 1,
    },
    {
      code: 'multer.diskStorage({ filename: (_req, _file, cb) => { cb(null, `import-${Date.now()}.zip`); } });',
      options,
      errors: 1,
    },
  ],
});
