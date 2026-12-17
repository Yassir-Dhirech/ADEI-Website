import fs from 'fs';
import path from 'path';
import { PRIVATE_UPLOAD_DIR, safeDeleteUpload } from '../config/upload';
const logger = require('../utils/logger');

const PRIVATE_REF_PREFIX = 'adei-private:v1:';
const PUBLIC_PREVIEW_FOLDER = 'adei-preview';
const PRIVATE_PREVIEW_FOLDER = 'adei-private-preview';

function isVercelPreview(): boolean {
  return process.env.VERCEL_ENV === 'preview';
}

function publicUploadFolder(folder: string): string {
  return isVercelPreview() ? `${PUBLIC_PREVIEW_FOLDER}/${folder}` : folder;
}

function privateUploadFolder(folder: string): string {
  return isVercelPreview() ? `${PRIVATE_PREVIEW_FOLDER}/${folder}` : `adei-private/${folder}`;
}

type PrivateFileReference =
  | { provider: 'local'; filename: string; contentType: string }
  | { provider: 'cloudinary'; publicId: string; resourceType: 'image' | 'raw' | 'video'; format: string; contentType: string };

function encodePrivateReference(reference: PrivateFileReference): string {
  return PRIVATE_REF_PREFIX + Buffer.from(JSON.stringify(reference)).toString('base64url');
}

export function decodePrivateEventFileReference(value: unknown): PrivateFileReference | null {
  if (typeof value !== 'string' || !value.startsWith(PRIVATE_REF_PREFIX)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value.slice(PRIVATE_REF_PREFIX.length), 'base64url').toString('utf8')) as PrivateFileReference;
    const allowedContentType = typeof parsed.contentType === 'string' && /^(image\/(jpeg|png|gif|webp)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|text\/plain)$/.test(parsed.contentType);
    if (!allowedContentType) return null;
    if (parsed.provider === 'local' && path.basename(parsed.filename) === parsed.filename && /^[\w.-]+$/.test(parsed.filename)) return parsed;
    if (parsed.provider === 'cloudinary' && typeof parsed.publicId === 'string' && /^[\w/-]+$/.test(parsed.publicId) && ['image', 'raw'].includes(parsed.resourceType) && /^[\w]+$/.test(parsed.format)) return parsed;
  } catch { /* invalid marker */ }
  return null;
}

export interface StoredFileResult {
  url: string;
  publicId?: string;
}

export interface IStorageProvider {
  saveFile(file: Express.Multer.File, folder?: string): Promise<StoredFileResult>;
  savePrivateEventFile(file: Express.Multer.File, folder: string): Promise<string>;
  streamPrivateEventFile(reference: PrivateFileReference): Promise<{ stream: NodeJS.ReadableStream; contentType: string }>;
  deleteFile(fileUrl?: string | null): Promise<void>;
}

class LocalDiskStorageProvider implements IStorageProvider {
  async saveFile(file: Express.Multer.File): Promise<StoredFileResult> {
    return { url: `/uploads/${file.filename}` };
  }

  async savePrivateEventFile(file: Express.Multer.File): Promise<string> {
    if (process.env.VERCEL) throw new Error('Stockage privé non configuré sur le serveur de production');
    await fs.promises.mkdir(PRIVATE_UPLOAD_DIR, { recursive: true, mode: 0o700 });
    const destination = path.join(PRIVATE_UPLOAD_DIR, path.basename(file.filename));
    if (path.resolve(file.path) !== path.resolve(destination)) await fs.promises.rename(file.path, destination);
    return encodePrivateReference({ provider: 'local', filename: path.basename(file.filename), contentType: file.mimetype });
  }

  async streamPrivateEventFile(reference: PrivateFileReference) {
    if (reference.provider !== 'local') throw new Error('Référence de stockage incompatible');
    const filePath = path.join(PRIVATE_UPLOAD_DIR, reference.filename);
    await fs.promises.access(filePath, fs.constants.R_OK);
    return { stream: fs.createReadStream(filePath), contentType: reference.contentType };
  }

  async deleteFile(fileUrl?: string | null): Promise<void> {
    const privateReference = decodePrivateEventFileReference(fileUrl);
    if (privateReference?.provider === 'local') {
      await fs.promises.unlink(path.join(PRIVATE_UPLOAD_DIR, privateReference.filename)).catch(() => undefined);
      return;
    }
    safeDeleteUpload(fileUrl);
  }
}

class CloudinaryStorageProvider implements IStorageProvider {
  private isConfigured = false;

  constructor() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    this.isConfigured = Boolean(cloudName && apiKey && apiSecret);
  }

  async saveFile(file: Express.Multer.File, folder = 'adei-ensaf'): Promise<StoredFileResult> {
    if (!this.isConfigured) {
      console.warn('⚠️ Cloudinary non configuré dans .env. Utilisation du stockage local.');
      return { url: `/uploads/${file.filename}` };
    }

    try {
      const cloudinary = require('cloudinary').v2;
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
      });

      const result = await cloudinary.uploader.upload(file.path, {
        folder: publicUploadFolder(folder),
        resource_type: 'auto'
      });

      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }

      return {
        url: result.secure_url,
        publicId: result.public_id
      };
    } catch (error) {
      logger.error('Échec du téléversement Cloudinary', error);
      return { url: `/uploads/${file.filename}` };
    }
  }

  async savePrivateEventFile(file: Express.Multer.File, folder: string): Promise<string> {
    if (!this.isConfigured) {
      if (process.env.VERCEL) throw new Error('Stockage privé Cloudinary indisponible');
      const local = new LocalDiskStorageProvider();
      return local.savePrivateEventFile(file);
    }
    const cloudinary = require('cloudinary').v2;
    cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
    const resourceType = file.mimetype.startsWith('image/') ? 'image' : 'raw';
    const result = await cloudinary.uploader.upload(file.path, { folder: privateUploadFolder(folder), resource_type: resourceType, type: 'authenticated' });
    await fs.promises.unlink(file.path).catch(() => undefined);
    return encodePrivateReference({ provider: 'cloudinary', publicId: result.public_id, resourceType, format: result.format, contentType: file.mimetype });
  }

  async streamPrivateEventFile(reference: PrivateFileReference) {
    if (reference.provider !== 'cloudinary' || !this.isConfigured) throw new Error('Stockage privé indisponible');
    const cloudinary = require('cloudinary').v2;
    cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
    const url: string = cloudinary.utils.private_download_url(reference.publicId, reference.format, {
      resource_type: reference.resourceType, type: 'authenticated', expires_at: Math.floor(Date.now() / 1000) + 90
    });
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error('Fichier privé indisponible');
    const { Readable } = await import('stream');
    return { stream: Readable.fromWeb(response.body as import('stream/web').ReadableStream), contentType: reference.contentType };
  }

  async deleteFile(fileUrl?: string | null): Promise<void> {
    if (!fileUrl) return;

    const privateReference = decodePrivateEventFileReference(fileUrl);
    if (privateReference) {
      if (privateReference.provider === 'local') {
        await fs.promises.unlink(path.join(PRIVATE_UPLOAD_DIR, privateReference.filename)).catch(() => undefined);
      } else if (this.isConfigured) {
        if (isVercelPreview() && !privateReference.publicId.startsWith(`${PRIVATE_PREVIEW_FOLDER}/`)) return;
        try {
          const cloudinary = require('cloudinary').v2;
          cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
          await cloudinary.uploader.destroy(privateReference.publicId, { resource_type: privateReference.resourceType, type: 'authenticated' });
        } catch (err) { logger.error('Erreur lors de la suppression du fichier privé Cloudinary', err); }
      }
      return;
    }

    if (fileUrl.startsWith('/uploads/')) {
      safeDeleteUpload(fileUrl);
      return;
    }

    if (fileUrl.includes('cloudinary.com') && this.isConfigured) {
      if (isVercelPreview()) {
        // Preview may contain copied Production media URLs. Only allow it to delete assets
        // created inside its own Cloudinary folder.
        const previewAsset = fileUrl.match(/\/image\/upload\/(?:v\d+\/)?(.+?)(?:\.[^/.]+)?(?:\?.*)?$/);
        const publicId = previewAsset?.[1];
        if (!publicId?.startsWith(`${PUBLIC_PREVIEW_FOLDER}/`)) return;
        try {
          const cloudinary = require('cloudinary').v2;
          cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
          await cloudinary.uploader.destroy(publicId);
        } catch (err) {
          logger.error('Erreur lors de la suppression du fichier Preview Cloudinary', err);
        }
        return;
      }
      try {
        const cloudinary = require('cloudinary').v2;
        const matches = fileUrl.match(/\/v\d+\/(adei-ensaf\/[^.]+)/);
        if (matches && matches[1]) {
          await cloudinary.uploader.destroy(matches[1]);
        }
      } catch (err) {
      logger.error('Erreur lors de la suppression sur Cloudinary', err);
      }
    }
  }
}

function createStorageService(): IStorageProvider {
  const provider = process.env.STORAGE_PROVIDER?.toLowerCase();
  if (provider === 'cloudinary' || process.env.CLOUDINARY_CLOUD_NAME) {
    return new CloudinaryStorageProvider();
  }
  return new LocalDiskStorageProvider();
}

export const storageService = createStorageService();
