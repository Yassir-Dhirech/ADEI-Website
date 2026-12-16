import type { ApiResponse } from '@/types/api';

// En dev : 'http://localhost:5001' | En prod Vercel (rewrite) : '' (relatif)
export const API_BASE = import.meta.env.VITE_API_URL !== undefined
  ? import.meta.env.VITE_API_URL
  : (import.meta.env.DEV ? 'http://localhost:5001' : '');

export interface ImageTransformOptions {
  width?: number;
}

export function getImageUrl(path?: string | null, options: ImageTransformOptions = {}): string {
  if (!path) return '/images/default.jpg';
  if (path.includes('res.cloudinary.com') && path.includes('/image/upload/')) {
    const widthPart = options.width ? `,c_limit,w_${options.width}` : '';
    return path.replace('/image/upload/', `/image/upload/f_auto,q_auto${widthPart}/`);
  }
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/uploads/')) return `${API_BASE}${path}`;
  if (/^\/api\/events\/\d+\/attachments\/(image|document)$/.test(path)) return `${API_BASE}${path}`;
  return path.startsWith('/') ? path : `/${path}`;
}

export function getCloudinarySrcSet(path?: string | null, widths: number[] = [400, 800, 1200]): string | undefined {
  if (!path || !path.includes('res.cloudinary.com') || !path.includes('/image/upload/')) {
    return undefined;
  }
  return widths.map((w) => `${getImageUrl(path, { width: w })} ${w}w`).join(', ');
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const isFormData = options.body instanceof FormData;
  const headers = new Headers(options.headers);
  if (!isFormData && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes((options.method || 'GET').toUpperCase())) {
    headers.set('X-Requested-With', 'ADEI-Web');
  }

  const res = await fetch(`${API_BASE}/api${endpoint}`, {
    ...options,
    credentials: 'include', // Envoie le cookie httpOnly automatiquement
    headers
  });

  const payload = (await res.json()) as ApiResponse<T>;
  if (!res.ok || !payload.success) {
    const errorObj = new Error(payload.error?.message || payload.message || 'Erreur API') as Error & {
      details?: Array<{ field?: string; message: string }>;
    };
    if (payload.error?.details) {
      errorObj.details = payload.error.details;
    }
    throw errorObj;
  }
  return payload;
}
