import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { getSupabase } from './db.ts';

// Files are stored in a private Supabase Storage bucket ("print-files"); their
// metadata lives in the public.print_files table. See supabase/schema.sql.
// 4 MB keeps each request under Vercel's default 4.5 MB body limit.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const BUCKET = 'print-files';

export const CONTENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  tif: 'image/tiff',
  tiff: 'image/tiff',
};

// publicId format (unchanged for the frontend): printhub/<owner-uid>/<file-uuid>
const FILE_ID = /^printhub\/[a-zA-Z0-9_-]+\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

export async function saveFile(ownerUid: string, filename: string, extension: string, data: Buffer): Promise<string> {
  const db = getSupabase();
  const id = randomUUID();
  const contentType = CONTENT_TYPES[extension] || 'application/octet-stream';
  const storagePath = `${ownerUid}/${id}.${extension}`;

  const upload = await db.storage.from(BUCKET).upload(storagePath, data, { contentType, upsert: false });
  if (upload.error) throw new Error(`Supabase storage upload failed: ${upload.error.message}`);

  const insert = await db.from('print_files').insert({
    id,
    owner_uid: ownerUid,
    filename,
    content_type: contentType,
    size_bytes: data.length,
    storage_path: storagePath,
  });
  if (insert.error) {
    await db.storage.from(BUCKET).remove([storagePath]).catch(() => {});
    throw new Error(`Supabase error: ${insert.error.message}`);
  }
  return `printhub/${ownerUid}/${id}`;
}

export async function openFile(publicId: string) {
  const match = FILE_ID.exec(publicId);
  if (!match) return null;
  const db = getSupabase();

  const { data: meta, error } = await db
    .from('print_files')
    .select('filename, content_type, size_bytes, storage_path')
    .eq('id', match[1])
    .maybeSingle();
  if (error) throw new Error(`Supabase error: ${error.message}`);
  if (!meta) return null;

  const download = await db.storage.from(BUCKET).download(meta.storage_path);
  if (download.error || !download.data) return null;
  const buffer = Buffer.from(await download.data.arrayBuffer());

  return {
    filename: String(meta.filename),
    length: buffer.length,
    contentType: String(meta.content_type || 'application/octet-stream'),
    stream: Readable.from(buffer),
  };
}
