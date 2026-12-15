import path from 'node:path';
import { query } from '../config/database.js';
import { saveFile, getSignedFile } from '../config/storage.js';

function hasValidSignature(file) {
  const b = file.buffer;
  const starts = (...bytes) => bytes.every((value, index) => b[index] === value);
  switch (file.mimetype) {
    case 'image/jpeg': return starts(0xff, 0xd8, 0xff);
    case 'image/png': return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case 'image/gif': return b.subarray(0, 6).toString('ascii') === 'GIF87a' || b.subarray(0, 6).toString('ascii') === 'GIF89a';
    case 'image/webp': return b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP';
    case 'video/mp4': return b.length >= 12 && b.subarray(4, 8).toString('ascii') === 'ftyp';
    case 'video/webm': return starts(0x1a, 0x45, 0xdf, 0xa3);
    case 'audio/mpeg': return b.subarray(0, 3).toString('ascii') === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
    case 'audio/ogg': return b.subarray(0, 4).toString('ascii') === 'OggS';
    case 'application/pdf': return b.subarray(0, 5).toString('ascii') === '%PDF-';
    default: return false;
  }
}

export async function uploadFile(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: 'Archivo no válido o formato no admitido.' });
    if (!hasValidSignature(req.file)) return res.status(415).json({ error: 'El contenido del archivo no coincide con su formato declarado.' });
    const saved = await saveFile(req.file, req.user.id);
    const { rows } = await query(
      `INSERT INTO files(owner_id,storage,key,original_name,mime_type,size_bytes)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
      [req.user.id, saved.storage, saved.key, req.file.originalname, req.file.mimetype, req.file.size]
    );
    return res.status(201).json({
      file: { id: rows[0].id, url: `/api/files/${rows[0].id}`, mimeType: req.file.mimetype, name: req.file.originalname }
    });
  } catch (error) {
    return next(error);
  }
}

export async function downloadFile(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT f.id,f.owner_id,f.storage,f.key,f.original_name,f.mime_type
       FROM files f
       WHERE f.id=$1 AND (
         f.owner_id=$2
         OR EXISTS (SELECT 1 FROM chat_members cm WHERE cm.chat_id=f.chat_id AND cm.user_id=$2)
         OR EXISTS (SELECT 1 FROM memories m WHERE m.id=f.memory_id AND m.visibility='family')
         OR EXISTS (SELECT 1 FROM states s WHERE s.id=f.state_id AND s.visibility='family' AND s.expires_at>NOW())
       )`,
      [req.params.id, req.user.id]
    );
    const file = rows[0];
    if (!file) return res.status(404).json({ error: 'Archivo no encontrado.' });
    res.setHeader('Cache-Control', 'private, no-store');
    const disposition = file.mime_type === 'application/pdf' ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(file.original_name)}`);
    if (file.storage === 'supabase') {
      const signedUrl = await getSignedFile(file.key, 'supabase');
      return res.redirect(302, signedUrl);
    }
    const uploadRoot = path.resolve('backend/uploads');
    const fullPath = path.resolve(uploadRoot, file.key);
    if (!fullPath.startsWith(`${uploadRoot}${path.sep}`)) return res.status(404).json({ error: 'Archivo no encontrado.' });
    res.type(file.mime_type);
    return res.sendFile(fullPath);
  } catch (error) {
    return next(error);
  }
}
