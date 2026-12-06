import AdmZip from 'adm-zip';
import { AppError } from './app-error';

const BYTES_PER_MB = 1024 * 1024;
const ADM_ZIP_ERROR_PREFIX = 'ADM-ZIP: ';
const CORRUPT_ENTRY_ERROR_CODES = new Set([
  'ERR_BUFFER_TOO_LARGE',
  'Z_BUF_ERROR',
  'Z_DATA_ERROR',
  'Z_NEED_DICT',
]);

export interface ZipReadLimits {
  maxEntryBytes: number;
  maxTotalBytes: number;
}

export interface ZipArchive {
  declaredBytes(entryPaths: readonly string[]): number;
  readText(entryPath: string): string | null;
}

export function openZipArchive(filePath: string, limits: ZipReadLimits): ZipArchive {
  const zip = rethrowAsInvalidUpload(() => new AdmZip(filePath));
  let reservedBytes = 0;

  function findEntry(entryPath: string): AdmZip.IZipEntry | null {
    return rethrowAsInvalidUpload(() => zip.getEntry(entryPath));
  }

  function checkedEntryBytes(entryPath: string, entry: AdmZip.IZipEntry): number {
    const entryBytes = Math.max(entry.header.size, entry.header.compressedSize);
    if (entryBytes > limits.maxEntryBytes) {
      throw new AppError(
        `${entryPath} is ${toMegabytes(entryBytes)} MB uncompressed; each file in the export may be at most ${toMegabytes(limits.maxEntryBytes)} MB.`,
        413,
      );
    }
    return entryBytes;
  }

  function checkTotalBytes(totalBytes: number): void {
    if (totalBytes > limits.maxTotalBytes) {
      throw new AppError(
        `The export holds more than ${toMegabytes(limits.maxTotalBytes)} MB of data to import.`,
        413,
      );
    }
  }

  return {
    declaredBytes(entryPaths: readonly string[]): number {
      let totalBytes = 0;
      for (const entryPath of entryPaths) {
        const entry = findEntry(entryPath);
        if (entry !== null) totalBytes += checkedEntryBytes(entryPath, entry);
      }
      checkTotalBytes(totalBytes);
      return totalBytes;
    },

    readText(entryPath: string): string | null {
      const entry = findEntry(entryPath);
      if (entry === null) return null;

      const entryBytes = checkedEntryBytes(entryPath, entry);
      checkTotalBytes(reservedBytes + entryBytes);
      reservedBytes += entryBytes;

      return rethrowAsInvalidUpload(() => entry.getData()).toString('utf8');
    },
  };
}

function rethrowAsInvalidUpload<T>(read: () => T): T {
  try {
    return read();
  } catch (err) {
    if (isMalformedZipError(err)) {
      throw new AppError('The upload is not a valid ZIP file.', 400);
    }
    throw err;
  }
}

function isMalformedZipError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (err.message.startsWith(ADM_ZIP_ERROR_PREFIX)) return true;
  return 'code' in err && typeof err.code === 'string' && CORRUPT_ENTRY_ERROR_CODES.has(err.code);
}

function toMegabytes(bytes: number): number {
  return Math.ceil(bytes / BYTES_PER_MB);
}
