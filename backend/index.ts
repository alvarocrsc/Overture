import 'dotenv/config';
import type { Server } from 'http';
import app from './src/app';
import { startImportWorker } from './src/services/import.service';
import type { ImportWorker } from './src/services/import.service';
import { logError } from './src/utils/log-error';

const PORT = process.env['PORT'] ?? '3000';

function shutDown(server: Server, importWorker: ImportWorker): void {
  server.close();
  importWorker
    .shutDown()
    .then(() => {
      process.exit(0);
    })
    .catch((err: unknown) => {
      logError('Could not fail the import jobs of this instance at shutdown', err);
      process.exit(1);
    });
}

startImportWorker()
  .then((importWorker) => {
    const server = app.listen(Number(PORT), '0.0.0.0');
    process.once('SIGTERM', () => {
      shutDown(server, importWorker);
    });
  })
  .catch((err: unknown) => {
    logError('Could not recover import jobs at startup', err);
    process.exit(1);
  });
