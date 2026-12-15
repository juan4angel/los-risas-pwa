import multer from 'multer';
import { env } from '../config/env.js';

const allowed = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'audio/mpeg', 'audio/ogg',
  'application/pdf'
]);
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileSize, files: 1 },
  fileFilter: (req, file, cb) => cb(null, allowed.has(file.mimetype))
});
