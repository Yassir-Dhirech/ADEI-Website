import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';

const loadFileType = () => import('file-type');
export const SERVER_ROOT = path.resolve(__dirname, '..');
export const UPLOAD_DIR = process.env.VERCEL
  ? path.join('/tmp', 'uploads')
  : path.join(SERVER_ROOT, 'uploads');
const STAGING_DIR = path.join(os.tmpdir(), 'adei-upload-staging');
export const PRIVATE_UPLOAD_DIR = path.join(os.tmpdir(), 'adei-private-uploads');
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const FORMATS: Record<string, readonly string[]> = {
  '.jpg': ['image/jpeg'], '.jpeg': ['image/jpeg'], '.png': ['image/png'],
  '.gif': ['image/gif'], '.webp': ['image/webp'], '.pdf': ['application/pdf'],
  '.doc': ['application/msword', 'application/x-cfb'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.txt': ['text/plain']
};
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);
const DOCUMENT_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.txt']);
const IMAGE_FIELDS = new Set(['image', 'photo', 'photos', 'logo']);

export class UploadValidationError extends Error {}

export const safeDeleteUpload = (fileUrl: string | null | undefined): void => {
  if (!fileUrl || !/^\/uploads\/[^/\\]+$/.test(fileUrl)) return;
  const name = fileUrl.slice('/uploads/'.length);
  if (name === '.' || name === '..') return;
  const target = path.join(UPLOAD_DIR, name);
  if (fs.existsSync(target)) fs.unlinkSync(target);
};

function allowedExtension(field: string, originalName: string, mime: string): boolean {
  const ext = path.extname(originalName).toLowerCase();
  const formats = FORMATS[ext];
  const correctField = IMAGE_FIELDS.has(field) ? IMAGE_EXTENSIONS.has(ext)
    : field === 'document' && DOCUMENT_EXTENSIONS.has(ext);
  return Boolean(correctField && formats && (
    formats.includes(mime.toLowerCase().split(';')[0].trim()) ||
    (DOCUMENT_EXTENSIONS.has(ext) && mime.toLowerCase() === 'application/octet-stream')
  ));
}

// Les fichiers restent hors du répertoire public pendant la validation.
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdir(STAGING_DIR, { recursive: true, mode: 0o700 }, (error) => cb(error, STAGING_DIR));
  },
  filename: (_req, file, cb) => {
    cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase());
  }
});

export const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE, files: 10, fields: 30, parts: 40 },
  fileFilter: (_req, file, cb) => {
    if (!allowedExtension(file.fieldname, file.originalname, file.mimetype)) {
      return cb(new UploadValidationError('Format de fichier non autorisé pour ce champ'));
    }
    cb(null, true);
  }
});

export async function validateFileContent(file: Express.Multer.File): Promise<boolean> {
  if (!allowedExtension(file.fieldname, file.originalname, file.mimetype)) return false;
  const stat = await fs.promises.stat(file.path);
  if (!stat.isFile() || stat.size === 0 || stat.size > MAX_FILE_SIZE) return false;
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext === '.txt') {
    const buffer = await fs.promises.readFile(file.path);
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      return !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text);
    } catch { return false; }
  }
  try {
    const { fileTypeFromFile } = await loadFileType();
    const detected = await fileTypeFromFile(file.path);
    if (!detected) return false;
    if (ext === '.doc' && detected.mime === 'application/x-cfb') {
      const buffer = await fs.promises.readFile(file.path);
      return buffer.includes(Buffer.from('WordDocument', 'utf16le'));
    }
    return FORMATS[ext].includes(detected.mime);
  } catch {
    return false;
  }
}

export const validateUploadedFiles = async (req: Request, res: Response, next: NextFunction): Promise<void | Response> => {
  const files: Express.Multer.File[] = [];
  if (req.file) files.push(req.file);
  if (req.files) {
    if (Array.isArray(req.files)) files.push(...req.files);
    else Object.values(req.files).forEach((items) => files.push(...items));
  }
  if (!files.length) return next();

  const cleanup = () => {
    for (const file of files) {
      try { if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch { /* Nettoyage au mieux. */ }
    }
  };
  res.once('finish', () => { if (res.statusCode >= 400) cleanup(); });
  res.once('close', () => { if (!res.writableFinished) cleanup(); });
  try {
    for (const file of files) {
      if (!(await validateFileContent(file))) {
        cleanup();
        return res.status(400).json({ success: false, message: 'Le contenu du fichier ne correspond pas au format autorisé', code: 'UPLOAD_ERROR' });
      }
    }
    const privateEventAttachments = req.baseUrl.endsWith('/events');
    const publicFields = privateEventAttachments ? new Set(['image', 'document']) : null;
    for (const file of files) {
      if (res.destroyed) throw new Error('Requête interrompue');
      const isPrivateEventAttachment = Boolean(publicFields?.has(file.fieldname));
      const destinationDirectory = isPrivateEventAttachment ? PRIVATE_UPLOAD_DIR : UPLOAD_DIR;
      await fs.promises.mkdir(destinationDirectory, { recursive: true, mode: isPrivateEventAttachment ? 0o700 : undefined });
      const destination = path.join(destinationDirectory, file.filename);
      try {
        await fs.promises.rename(file.path, destination);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
        const source = file.path;
        await fs.promises.copyFile(source, destination, fs.constants.COPYFILE_EXCL);
        file.path = destination;
        await fs.promises.unlink(source);
      }
      file.path = destination;
      file.destination = destinationDirectory;
    }
    next();
  } catch (error) {
    cleanup();
    next(error);
  }
};
