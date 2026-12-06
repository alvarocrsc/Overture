import rule from '../rules/no-unchecked-zip-read.mjs';
import { ruleTester } from './rule-tester.mjs';

const HELPER_FILE = '/repo/backend/src/utils/zip-archive.ts';
const SERVICE_FILE = '/repo/backend/src/services/import.service.ts';

const helperBody = `
export function openZipArchive(filePath: string, limits: ZipReadLimits): ZipArchive {
  const zip = new AdmZip(filePath);
  return {
    readText(entryPath: string): string | null {
      const entry = zip.getEntry(entryPath);
      if (entry === null) return null;
      return entry.getData().toString('utf8');
    },
  };
}`;

ruleTester.run('no-unchecked-zip-read', rule, {
  valid: [
    { code: helperBody, filename: HELPER_FILE },
    {
      code: 'function openZipArchive(): void { const read = () => entry.getDataAsync(done); read(); }',
      filename: HELPER_FILE,
    },
    { code: "const content = archive.readText('diary.csv');", filename: SERVICE_FILE },
    { code: "const entry = zip.getEntry('diary.csv');", filename: SERVICE_FILE },
    { code: 'const size = entry.header.size;', filename: SERVICE_FILE },
    { code: 'const source = { getData(): number { return 1; } };', filename: SERVICE_FILE },
    { code: 'class Store { getData(): number { return 1; } }', filename: SERVICE_FILE },
  ],
  invalid: [
    {
      code: "const content = entry.getData().toString('utf8');",
      filename: SERVICE_FILE,
      errors: [{ messageId: 'uncheckedRead', data: { method: 'getData' } }],
    },
    {
      code: 'entry.getDataAsync((data: Buffer) => data);',
      filename: SERVICE_FILE,
      errors: [{ messageId: 'uncheckedRead', data: { method: 'getDataAsync' } }],
    },
    {
      code: "const data = entry['getData']();",
      filename: SERVICE_FILE,
      errors: [{ messageId: 'uncheckedRead', data: { method: 'getData' } }],
    },
    {
      code: 'const data = entry?.getData();',
      filename: SERVICE_FILE,
      errors: [{ messageId: 'uncheckedRead', data: { method: 'getData' } }],
    },
    {
      code: 'const data = entry.getData.call(entry);',
      filename: SERVICE_FILE,
      errors: [{ messageId: 'uncheckedRead', data: { method: 'getData' } }],
    },
    {
      code: 'const { getData } = entry;',
      filename: SERVICE_FILE,
      errors: [{ messageId: 'uncheckedRead', data: { method: 'getData' } }],
    },
    {
      code: 'function readAll(entry: IZipEntry): Buffer { return entry.getData(); }',
      filename: HELPER_FILE,
      errors: [{ messageId: 'uncheckedRead', data: { method: 'getData' } }],
    },
    {
      code: helperBody,
      filename: SERVICE_FILE,
      errors: [{ messageId: 'uncheckedRead', data: { method: 'getData' } }],
    },
  ],
});
