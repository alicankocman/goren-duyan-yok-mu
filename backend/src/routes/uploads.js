import { S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { ok, HttpError, requireUser } from '../lib/http.js';
import { newId } from '../lib/db.js';

const s3 = new S3Client({});
const ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

// POST /uploads  { contentType }
// Tarayicinin dogrudan S3'e yuklemesi icin imzali POST formu dondurur (boyut limiti S3 tarafinda zorlanir).
export async function createUpload(event, body) {
  const user = requireUser(event);
  const ext = ALLOWED[body.contentType];
  if (!ext) throw new HttpError(422, 'Yalnızca JPG, PNG veya WEBP yükleyebilirsiniz');

  const key = `posts/${user.id}/${newId()}.${ext}`;
  const { url, fields } = await createPresignedPost(s3, {
    Bucket: process.env.MEDIA_BUCKET,
    Key: key,
    Conditions: [
      ['content-length-range', 1, MAX_BYTES],
      ['eq', '$Content-Type', body.contentType],
    ],
    Fields: { 'Content-Type': body.contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
    Expires: 300,
  });

  return ok({ url, fields, publicUrl: `${process.env.MEDIA_BASE_URL}/${key}`, maxBytes: MAX_BYTES });
}
