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
