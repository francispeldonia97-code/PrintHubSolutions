export interface CloudinaryUploadResult {
  publicId: string;
  resourceType: 'image' | 'raw';
  originalFilename: string;
  bytes: number;
  format?: string;
}

export async function uploadPrintFile(file: File): Promise<CloudinaryUploadResult> {
  const maxBytes = 20 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error('Files must be 20 MB or smaller.');
  const allowed = /\.(pdf|doc|docx|jpg|jpeg|png|webp|heic|tif|tiff)$/i;
  if (!allowed.test(file.name)) throw new Error('Choose a PDF, Word document, or supported image file.');

  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  const resourceType = file.type.startsWith('image/') || /\.(pdf|jpg|jpeg|png|webp|heic|tif|tiff)$/i.test(file.name) ? 'image' : 'raw';
  const signatureResponse = await fetch('/api/uploads/signature', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resourceType, extension }),
  });
  const signatureData = await signatureResponse.json();
  if (!signatureResponse.ok) throw new Error(signatureData.error || 'Unable to prepare file upload.');

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signatureData.apiKey);
  form.append('timestamp', String(signatureData.timestamp));
  form.append('public_id', signatureData.publicId);
  form.append('signature', signatureData.signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/${resourceType}/authenticated`,
    { method: 'POST', body: form }
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'Cloudinary upload failed.');

  return {
    publicId: result.public_id,
    resourceType,
    originalFilename: file.name,
    bytes: file.size,
    format: result.format || file.name.split('.').pop()?.toLowerCase(),
  };
}
