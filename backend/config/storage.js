import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const uploadDir = path.resolve('backend/uploads');
let supabase = null;
if (env.supabaseUrl && env.supabaseServiceRoleKey) {
  supabase = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function ensureStorageBucket() {
  if (!supabase) {
    if (env.nodeEnv === 'production') {
      throw new Error('Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY para guardar archivos de forma persistente.');
    }
    return;
  }
  const { data: bucket, error: getError } = await supabase.storage.getBucket(env.storageBucket);
  if (!getError) {
    if (bucket.public) {
      const { error } = await supabase.storage.updateBucket(env.storageBucket, {
        public: false,
        fileSizeLimit: env.maxFileSize
      });
      if (error) throw error;
    }
    return;
  }
  if (String(getError.statusCode) !== '404' && !/not found|does not exist/i.test(getError.message || '')) {
    throw getError;
  }
  const { error: createError } = await supabase.storage.createBucket(env.storageBucket, {
    public: false,
    fileSizeLimit: env.maxFileSize,
    allowedMimeTypes: [
      'image/jpeg','image/png','image/gif','image/webp',
      'video/mp4','video/webm','audio/mpeg','audio/ogg','application/pdf'
    ]
  });
  if (createError && !/already exists/i.test(createError.message || '')) throw createError;
}

export async function saveFile(file, ownerId) {
  const candidateExt = path.extname(file.originalname || '').toLowerCase();
  const ext = /^\.[a-z0-9]{1,8}$/.test(candidateExt) ? candidateExt : '';
  const key = `${ownerId}/${crypto.randomUUID()}${ext}`;
  if (supabase) {
    const { error } = await supabase.storage.from(env.storageBucket).upload(key, file.buffer, {
      contentType: file.mimetype, upsert: false
    });
    if (error) throw new Error(`No se pudo guardar el archivo: ${error.message}`);
    const { data, error: signedError } = await supabase.storage.from(env.storageBucket).createSignedUrl(key, 3600);
    if (signedError) throw signedError;
    return { storage: 'supabase', key, url: data.signedUrl };
  }
  await fs.mkdir(uploadDir, { recursive: true });
  const safeName = key.replaceAll('/', '_');
  await fs.writeFile(path.join(uploadDir, safeName), file.buffer, { flag: 'wx' });
  return { storage: 'local', key: safeName, url: `/uploads/${encodeURIComponent(safeName)}` };
}

export async function getSignedFile(key, storage) {
  if (storage === 'supabase' && supabase) {
    const { data, error } = await supabase.storage.from(env.storageBucket).createSignedUrl(key, 3600);
    if (error) throw error;
    return data.signedUrl;
  }
  return `/uploads/${encodeURIComponent(key)}`;
}
