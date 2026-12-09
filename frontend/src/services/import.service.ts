import api from '@/src/lib/api';
import type { ImportJob } from '@/src/types/import.types';

export async function uploadImportFile(zipUri: string): Promise<number> {
  const formData = new FormData();
  formData.append('file', {
    uri: zipUri,
    name: 'letterboxd-export.zip',
    type: 'application/zip',
  });

  const res = await api.post<{ data: { jobId: number }; message: string }>(
    '/import',
    formData,
    {
      headers: { 'Content-Type': undefined },
      transformRequest: (data: FormData) => data,
      timeout: 30000,
    },
  );
  return res.data.data.jobId;
}

export async function pollImportJob(jobId: number): Promise<ImportJob> {
  const res = await api.get<{ data: ImportJob }>(`/import/${jobId}`);
  return res.data.data;
}
