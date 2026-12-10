import { writeFile, mkdir, unlink, readFile, stat } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

export type MediaVisibility = 'PUBLIC' | 'PRIVATE_MEMBER' | 'RESTRICTED';

export interface StoredFileResult {
  storageKey: string;
  url: string;
  width?: number;
  height?: number;
  variants: {
    thumbnail: string;
    card: string;
    content: string;
    banner: string;
    hires: string;
  };
}

const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/webp': ['webp'],
  'image/gif': ['gif'],
  'application/pdf': ['pdf'],
  'text/plain': ['txt'],
};

const FORBIDDEN_EXTENSIONS = [
  '.exe', '.bat', '.cmd', '.ps1', '.sh', '.php', '.jsp', '.asp', '.aspx', '.dll', '.so', '.msi', '.js', '.vbs', '.scr',
];

export const MAX_UPLOAD_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

/**
 * Storage configuration resolved from environment variables.
 * Safe fallback to local disk storage if cloud credentials are not supplied.
 */
interface StorageConfig {
  provider: 's3' | 'local';
  endpoint?: string;
  region: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  publicUrl?: string;
  forcePathStyle: boolean;
}

function isPlaceholderValue(val?: string): boolean {
  if (!val || !val.trim()) return true;
  const lower = val.trim().toLowerCase();
  return (
    lower.includes('<account-id>') ||
    lower.includes('account_id') ||
    lower.includes('your-') ||
    lower.includes('your_') ||
    lower.includes('replace-with') ||
    lower.includes('placeholder')
  );
}

function getStorageConfig(): StorageConfig {
  const providerEnv = (process.env.STORAGE_PROVIDER || 'local').trim().toLowerCase();
  const accessKeyId = process.env.STORAGE_ACCESS_KEY_ID;
  const secretAccessKey = process.env.STORAGE_SECRET_ACCESS_KEY;
  const bucket = process.env.STORAGE_BUCKET;
  const endpoint = process.env.STORAGE_ENDPOINT;

  const isS3Configured =
    !isPlaceholderValue(accessKeyId) &&
    !isPlaceholderValue(secretAccessKey) &&
    !isPlaceholderValue(bucket) &&
    !isPlaceholderValue(endpoint);

  // Strictly respect STORAGE_PROVIDER=local; only use S3 when explicitly set to 's3' with valid credentials
  const provider = providerEnv === 's3' && isS3Configured ? 's3' : 'local';

  // Cloudflare R2 and custom S3 endpoints require path-style URLs to avoid TLS wildcard handshake failures
  const isR2Endpoint = Boolean(endpoint && endpoint.toLowerCase().includes('r2.cloudflarestorage.com'));
  const forcePathStyle =
    process.env.STORAGE_FORCE_PATH_STYLE === 'true' || isR2Endpoint;

  return {
    provider,
    endpoint,
    region: process.env.STORAGE_REGION || 'auto',
    bucket,
    accessKeyId,
    secretAccessKey,
    publicUrl: process.env.STORAGE_PUBLIC_URL?.replace(/\/$/, ''),
    forcePathStyle,
  };
}

/**
 * Validates file safety: checks extension, MIME type, size limit, and magic-byte signatures.
 */
export function validateMediaUpload(
  filename: string,
  mimeType: string,
  size: number,
  buffer: Buffer
): { valid: boolean; error?: string; width?: number; height?: number } {
  if (!filename || size <= 0) {
    return { valid: false, error: 'Empty or invalid file.' };
  }

  if (size > MAX_UPLOAD_SIZE_BYTES) {
    return { valid: false, error: `File exceeds maximum allowed size of 15 MB.` };
  }

  const lower = filename.toLowerCase();
  for (const forbidden of FORBIDDEN_EXTENSIONS) {
    if (lower.endsWith(forbidden) || lower.includes(`${forbidden}.`)) {
      return { valid: false, error: `Security policy blocks executable or script file type (${forbidden}).` };
    }
  }

  // Block Windows PE executable ('MZ') or ELF binary headers regardless of extension
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return { valid: false, error: 'Security violation: Executable binary signature detected.' };
  }
  if (buffer.length >= 4 && buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) {
    return { valid: false, error: 'Security violation: ELF executable signature detected.' };
  }

  if (!ALLOWED_MIME_TYPES[mimeType]) {
    return {
      valid: false,
      error: `Unsupported file type (${mimeType}). Allowed: PNG, JPEG, WebP, GIF, PDF, TXT.`,
    };
  }

  // Inspect magic bytes & extract image dimensions where applicable
  if (mimeType === 'image/png') {
    if (
      buffer.length < 24 ||
      buffer[0] !== 0x89 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x4e ||
      buffer[3] !== 0x47
    ) {
      return { valid: false, error: 'File content does not match a valid PNG image header.' };
    }
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    return { valid: true, width, height };
  }

  if (mimeType === 'image/jpeg') {
    if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
      return { valid: false, error: 'File content does not match a valid JPEG image header.' };
    }
    const dims = parseJpegDimensions(buffer);
    return { valid: true, width: dims?.width, height: dims?.height };
  }

  if (mimeType === 'image/gif') {
    if (buffer.length < 10 || buffer.toString('ascii', 0, 3) !== 'GIF') {
      return { valid: false, error: 'File content does not match a valid GIF header.' };
    }
    const width = buffer.readUInt16LE(6);
    const height = buffer.readUInt16LE(8);
    return { valid: true, width, height };
  }

  if (mimeType === 'image/webp') {
    if (buffer.length < 16 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') {
      return { valid: false, error: 'File content does not match a valid WebP header.' };
    }
    const dims = parseWebpDimensions(buffer);
    return { valid: true, width: dims?.width, height: dims?.height };
  }

  if (mimeType === 'application/pdf') {
    if (buffer.length < 5 || buffer.toString('ascii', 0, 5) !== '%PDF-') {
      return { valid: false, error: 'File content does not match a valid PDF document header.' };
    }
    return { valid: true };
  }

  return { valid: true };
}

function parseWebpDimensions(buffer: Buffer): { width: number; height: number } | null {
  try {
    if (buffer.length < 30) return null;
    const chunk = buffer.toString('ascii', 12, 16);
    if (chunk === 'VP8X' && buffer.length >= 30) {
      const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
      const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
      return { width, height };
    }
    if (chunk === 'VP8 ' && buffer.length >= 30) {
      const width = buffer.readUInt16LE(26) & 0x3fff;
      const height = buffer.readUInt16LE(28) & 0x3fff;
      return { width, height };
    }
    if (chunk === 'VP8L' && buffer.length >= 25) {
      const bits = buffer.readUInt32LE(21);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      return { width, height };
    }
    return null;
  } catch {
    return null;
  }
}

function parseJpegDimensions(buffer: Buffer): { width: number; height: number } | null {
  try {
    let offset = 2;
    while (offset < buffer.length) {
      while (buffer[offset] === 0xff) offset++;
      const marker = buffer[offset];
      offset++;
      if (marker === 0xd8 || marker === 0xd9) continue;
      const length = buffer.readUInt16BE(offset);
      if (marker >= 0xc0 && marker <= 0xc3) {
        const height = buffer.readUInt16BE(offset + 3);
        const width = buffer.readUInt16BE(offset + 5);
        return { width, height };
      }
      offset += length;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Lightweight native S3 SigV4 client for zero-dependency cloud object storage.
 * Supports AWS S3, Cloudflare R2, MinIO, Wasabi, Supabase Storage, and Backblaze B2.
 */
async function s3Request(
  method: 'GET' | 'PUT' | 'DELETE',
  key: string,
  config: StorageConfig,
  body?: Buffer,
  contentType?: string
): Promise<{ status: number; body?: Buffer }> {
  if (!config.bucket || !config.accessKeyId || !config.secretAccessKey) {
    throw new Error('Incomplete S3 credentials');
  }

  let endpointUrl = config.endpoint || 'https://s3.amazonaws.com';
  if (!endpointUrl.startsWith('http://') && !endpointUrl.startsWith('https://')) {
    endpointUrl = `https://${endpointUrl}`;
  }
  const endpointParsed = new URL(endpointUrl);

  let host = endpointParsed.host;
  let pathname = `/${key}`;

  if (config.forcePathStyle) {
    pathname = `/${config.bucket}/${key}`;
  } else {
    host = `${config.bucket}.${host}`;
  }

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  const payloadHash = crypto
    .createHash('sha256')
    .update(body || Buffer.alloc(0))
    .digest('hex');

  const headers: Record<string, string> = {
    host,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
  };

  if (contentType && method === 'PUT') {
    headers['content-type'] = contentType;
  }

  const canonicalHeaders = Object.keys(headers)
    .sort()
    .map((k) => `${k}:${headers[k].trim()}\n`)
    .join('');

  const signedHeaders = Object.keys(headers).sort().join(';');

  const canonicalRequest = [
    method,
    pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n');

  function hmac(key: Buffer | string, data: string): Buffer {
    return crypto.createHmac('sha256', key).update(data).digest();
  }

  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  headers['authorization'] = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const requestUrl = `${endpointParsed.protocol}//${host}${pathname}`;
  const response = await fetch(requestUrl, {
    method,
    headers,
    body: body ? new Uint8Array(body) : undefined,
  });

  const arrayBuf = await response.arrayBuffer();
  return {
    status: response.status,
    body: Buffer.from(arrayBuf),
  };
}

/**
 * Stores binary file in persistent object storage partitioned by visibility policy:
 * - When cloud S3/R2 storage is configured: Uploads to cloud bucket.
 * - When running locally: Partitions into local storage.
 * - PUBLIC files -> public/uploads/<year>/<month>/<safeFilename> or cloud public bucket URL.
 * - PRIVATE_MEMBER / RESTRICTED -> private/<year>/<month>/<safeFilename> (served through /api/media/deliver with RBAC check).
 */
export async function storePersistentMediaFile(
  filename: string,
  buffer: Buffer,
  visibility: MediaVisibility,
  mimeType: string = 'application/octet-stream'
): Promise<StoredFileResult> {
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const sanitized = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${sanitized}`;

  const isPrivate = visibility === 'PRIVATE_MEMBER' || visibility === 'RESTRICTED';
  const partition = isPrivate ? 'private' : 'public';
  const storageKey = `${partition}/${year}/${month}/${uniqueName}`;

  const config = getStorageConfig();

  if (config.provider === 's3') {
    // Upload directly to Cloud S3 / Cloudflare R2 bucket
    const s3Res = await s3Request('PUT', storageKey, config, buffer, mimeType);
    if (s3Res.status < 200 || s3Res.status >= 300) {
      throw new Error(`S3 upload failed with HTTP ${s3Res.status}`);
    }
  } else {
    // Local storage fallback
    const targetSubdir = isPrivate
      ? path.join(process.cwd(), 'storage', 'private', year, month)
      : path.join(process.cwd(), 'public', 'uploads', 'public', year, month);

    await mkdir(targetSubdir, { recursive: true });
    await writeFile(path.join(targetSubdir, uniqueName), buffer);
  }

  let baseUrl = '';
  if (isPrivate) {
    // Private files are ALWAYS served via the authenticated server-side delivery gateway
    baseUrl = `/api/media/deliver?key=${encodeURIComponent(storageKey)}`;
  } else if (config.provider === 's3' && config.publicUrl) {
    // Public CDN / custom domain URL (e.g. https://media.ridhali.mv/public/2026/10/...)
    baseUrl = `${config.publicUrl}/${storageKey}`;
  } else {
    // Local delivery URL
    baseUrl = `/uploads/${storageKey}`;
  }

  // Responsive delivery variants for thumbnails, cards, banners, etc.
  const sep = baseUrl.includes('?') ? '&' : '?';
  const variants = {
    thumbnail: `${baseUrl}${sep}w=240&q=75`,
    card: `${baseUrl}${sep}w=640&q=80`,
    content: `${baseUrl}${sep}w=1024&q=85`,
    banner: `${baseUrl}${sep}w=1600&q=85`,
    hires: `${baseUrl}${sep}w=2400&q=92`,
  };

  return {
    storageKey,
    url: baseUrl,
    variants,
  };
}

/**
 * Deletes media file from persistent storage (S3/R2 cloud or local fallback).
 */
export async function deletePersistentMediaFile(storageKey: string): Promise<void> {
  if (!storageKey) return;
  const config = getStorageConfig();

  try {
    if (config.provider === 's3') {
      await s3Request('DELETE', storageKey, config);
    } else {
      if (storageKey.startsWith('private/')) {
        const fullPath = path.join(process.cwd(), 'storage', storageKey);
        await stat(fullPath);
        await unlink(fullPath);
      } else if (storageKey.startsWith('public/')) {
        const fullPath = path.join(process.cwd(), 'public', 'uploads', storageKey);
        await stat(fullPath);
        await unlink(fullPath);
      }
    }
  } catch {
    // Ignore if file was already removed
  }
}

/**
 * Securely retrieves private stored binary for authenticated server-side delivery.
 * Used exclusively by /api/media/deliver route after verifying member authorization.
 */
export async function readPrivateStoredFile(storageKey: string): Promise<Buffer | null> {
  try {
    if (!storageKey.startsWith('private/') || storageKey.includes('..')) {
      return null;
    }

    const config = getStorageConfig();
    if (config.provider === 's3') {
      const res = await s3Request('GET', storageKey, config);
      if (res.status === 200 && res.body) {
        return res.body;
      }
      return null;
    }

    const fullPath = path.join(process.cwd(), 'storage', storageKey);
    return await readFile(fullPath);
  } catch {
    return null;
  }
}
