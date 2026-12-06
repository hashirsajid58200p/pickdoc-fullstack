import { api } from './api';

function extractFilenameFromHeader(headerValue: unknown, fallback: string): string {
  if (typeof headerValue !== 'string') return fallback;
  const utfMatch = headerValue.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].replace(/["']/g, '').trim());
    } catch {
      return fallback;
    }
  }
  const plainMatch = headerValue.match(/filename="?([^";]+)"?/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }
  return fallback;
}

export async function downloadAuthenticatedFile(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const res = await api.get<Blob>(path, { responseType: 'blob' });
  const filename = extractFilenameFromHeader(
    res.headers['content-disposition'],
    fallbackFilename,
  );
  const blobUrl = URL.createObjectURL(res.data);
  try {
    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  }
}

export async function openAuthenticatedFile(
  path: string,
  fallbackFilename = 'document',
): Promise<void> {
  const res = await api.get<Blob>(path, { responseType: 'blob' });
  const filename = extractFilenameFromHeader(
    res.headers['content-disposition'],
    fallbackFilename,
  );
  const blobUrl = URL.createObjectURL(res.data);
  const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer');
  if (!opened) {
    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}
