export interface UploadResult {
  publicId: string;
  resourceType: 'image' | 'raw';
  originalFilename: string;
  bytes: number;
  format?: string;
}

const MAX_BYTES = 4 * 1024 * 1024;

export async function uploadPrintFile(file: File): Promise<UploadResult> {
  if (file.size > MAX_BYTES) throw new Error('Files must be 4 MB or smaller.');
  if (!/\.(pdf|doc|docx|jpg|jpeg|png|webp|heic|tif|tiff)$/i.test(file.name)) {
    throw new Error('Choose a PDF, Word document, or supported image file.');
  }

  const response = await fetch(`/api/uploads?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'File upload failed.');
  return result as UploadResult;
}
