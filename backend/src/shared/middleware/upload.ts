import multer from 'multer';
import { BadRequestError } from '../errors.js';

const AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MEDICAL_RECORD_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_RECORD_BYTES = 5 * 1024 * 1024; // 5 MB

export const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!AVATAR_MIME_TYPES.has(file.mimetype)) {
      cb(new BadRequestError('Only JPEG, PNG, and WebP images up to 2 MB are allowed'));
      return;
    }
    cb(null, true);
  },
});

export const uploadMedicalRecord = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RECORD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!MEDICAL_RECORD_MIME_TYPES.has(file.mimetype)) {
      cb(
        new BadRequestError(
          'Only PDF, JPEG, PNG, and WebP clinical documents up to 5 MB are allowed',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

/** Validates magic-byte file signatures against declared MIME type to reject spoofed uploads. */
export function validateFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (!buffer || buffer.length < 12) return false;

  if (mimeType === 'application/pdf') {
    return (
      buffer[0] === 0x25 && // %
      buffer[1] === 0x50 && // P
      buffer[2] === 0x44 && // D
      buffer[3] === 0x46 && // F
      buffer[4] === 0x2d // -
    );
  }

  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}
