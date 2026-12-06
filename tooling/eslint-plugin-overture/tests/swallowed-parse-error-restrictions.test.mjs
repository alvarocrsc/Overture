import { builtinRules } from 'eslint/use-at-your-own-risk';
import { swallowedParseErrorRestrictions } from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');
const options = swallowedParseErrorRestrictions;

ruleTester.run('no-restricted-syntax (swallowed parse errors)', noRestrictedSyntax, {
  valid: [
    {
      code: 'try { rows = parse(text); } catch (err) { if (!(err instanceof CsvError)) throw err; errors.push(err.message); }',
      options,
    },
    {
      code: 'try { value = JSON.parse(raw); } catch (err) { if (err instanceof SyntaxError) value = null; else throw err; }',
      options,
    },
    { code: 'try { await save(row); } catch { failed += 1; }', options },
    { code: 'try { await save(row); } catch { value = JSON.parse(fallback); }', options },
    { code: 'const rows = parse(text);', options },
    { code: 'try { rows = parse(text); } finally { release(); }', options },
  ],
  invalid: [
    { code: 'try { return parse(text, { columns: true }); } catch { return []; }', options, errors: 1 },
    { code: 'try { value = JSON.parse(raw); } catch { value = null; }', options, errors: 1 },
    { code: 'try { body = schema.parse(input); } catch {}', options, errors: 1 },
    {
      code: 'try { if (raw) { const data = JSON.parse(raw); use(data); } } catch { /* ignore */ }',
      options,
      errors: 1,
    },
  ],
});
