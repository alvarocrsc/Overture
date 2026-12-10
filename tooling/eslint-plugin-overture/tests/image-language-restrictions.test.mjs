import { builtinRules } from 'eslint/use-at-your-own-risk';
import { imageLanguageRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = imageLanguageRestrictions;

ruleTester.run('no-restricted-syntax (image languages)', noRestrictedSyntax, {
  valid: [
    { code: 'const images = tmdbFetch(`/movie/${id}/images`);', options },
    { code: "const detail = tmdbFetch(`/movie/${id}`, { language: 'en-US' });", options },
    { code: 'const clean = backdrops.filter((image) => image.iso_639_1 === null);', options },
    { code: 'const titled = backdrops.filter((image) => image.iso_639_1 !== null);', options },
    { code: 'const match = logos.find((logo) => logo.iso_639_1 === language);', options },
    { code: 'const same = a.iso_639_1 === b.iso_639_1;', options },
  ],
  invalid: [
    {
      code: "const images = tmdbFetch(path, { include_image_language: 'en,null' });",
      options,
      errors: 1,
    },
    {
      code: "const images = tmdbFetch(path, { include_image_language: languages.join(',') });",
      options,
      errors: 1,
    },
    { code: "const images = tmdbFetch(path, { 'include_image_language': value });", options, errors: 1 },
    { code: "url.searchParams.set('include_image_language', value);", options, errors: 1 },
    { code: 'const url = `${base}/movie/1/images?include_image_language=${languages}`;', options, errors: 1 },
    { code: "const english = logos.find((logo) => logo.iso_639_1 === 'en');", options, errors: 1 },
    { code: "const foreign = logos.filter((logo) => 'en' !== logo.iso_639_1);", options, errors: 1 },
    { code: "const english = logos.find(({ iso_639_1 }) => iso_639_1 == 'en');", options, errors: 1 },
  ],
});
