import { randomUUID } from 'crypto';
import multer from 'multer';
import os from 'os';
import { AppError } from '../utils/app-error';

const MAX_IMPORT_ZIP_BYTES = 50 * 1024 * 1024;

export const importUpload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (_req, _file, cb) => {
      cb(null, `letterboxd-import-${randomUUID()}.zip`);
    },
  }),
  limits: { fileSize: MAX_IMPORT_ZIP_BYTES },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype === 'application/zip' ||
      file.mimetype === 'application/x-zip-compressed' ||
      file.originalname.endsWith('.zip')
    ) {
      cb(null, true);
    } else {
      cb(new AppError('Only ZIP files are accepted.', 400));
    }
  },
});
