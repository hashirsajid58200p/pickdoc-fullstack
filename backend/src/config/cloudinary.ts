import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

let configured = false;

export function isCloudinaryConfigured(): boolean {
  return Boolean(env.CLOUDINARY_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_SECRET_KEY);
}

function ensureConfigured(): void {
  if (!configured && isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_SECRET_KEY,
    });
    configured = true;
  }
}

export async function uploadImageBuffer(
  buffer: Buffer,
  folder = 'clinical-platform/avatars',
): Promise<string> {
  if (!isCloudinaryConfigured()) {
    // Graceful local fallback: convert validated small image into a data URI
    const base64 = buffer.toString('base64');
    return `data:image/webp;base64,${base64}`;
  }

  ensureConfigured();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ width: 640, height: 800, crop: 'limit', quality: 'auto:good' }],
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(error ?? new Error('Cloudinary upload failed'));
          return;
        }
        resolve(result.secure_url);
      },
    );
    stream.end(buffer);
  });
}
