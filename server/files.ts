import { GridFSBucket, ObjectId } from 'mongodb';
import { getMongoDb } from './db.ts';

// Files are stored in the same MongoDB database (GridFS: printFiles.files / printFiles.chunks).
// 4 MB keeps each request under Vercel's default 4.5 MB body limit.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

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

const FILE_ID = /^printhub\/[a-zA-Z0-9_-]+\/([a-f0-9]{24})$/;

async function bucket(): Promise<GridFSBucket> {
  const db = await getMongoDb();
  if (!db) throw new Error('Database unavailable. Configure MONGODB_URI before using PrintHub.');
  return new GridFSBucket(db, { bucketName: 'printFiles' });
}

export async function saveFile(ownerUid: string, filename: string, extension: string, data: Buffer): Promise<string> {
  const stream = (await bucket()).openUploadStream(filename, {
    metadata: { ownerUid, contentType: CONTENT_TYPES[extension] },
  });
  await new Promise<void>((resolve, reject) => {
    stream.once('error', reject);
    stream.once('finish', () => resolve());
    stream.end(data);
  });
  return `printhub/${ownerUid}/${stream.id.toString()}`;
}

export async function openFile(publicId: string) {
  const match = FILE_ID.exec(publicId);
  if (!match) return null;
  const files = await bucket();
  const id = new ObjectId(match[1]);
  const [file] = await files.find({ _id: id }).limit(1).toArray();
  if (!file) return null;
  return {
    filename: file.filename,
    length: file.length,
    contentType: String(file.metadata?.contentType || 'application/octet-stream'),
    stream: files.openDownloadStream(id),
  };
}
