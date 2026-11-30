import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { getDbPath } from '@/lib/server/db';

export const MAX_STUDENT_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

export type DetectedImageFormat = {
  ext: 'jpg' | 'png' | 'webp';
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
};

export function getStudentPhotoUploadDir(): string {
  return path.resolve(path.dirname(getDbPath()), 'uploads', 'students');
}

export function detectImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', contentType: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }

  return null;
}

export function resolveStoredStudentPhotoPath(photoPath: string | null | undefined): string | null {
  if (!photoPath || typeof photoPath !== 'string') return null;
  const trimmed = photoPath.trim();
  if (!trimmed) return null;

  const baseName = path.basename(trimmed);
  if (baseName !== trimmed || baseName === '.' || baseName === '..') {
    return null;
  }

  const baseDir = getStudentPhotoUploadDir();
  const resolved = path.resolve(baseDir, baseName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }

  return resolved;
}

export function saveStudentPhotoFile(
  studentId: number,
  buffer: Buffer,
  previousPhotoPath?: string | null
): { fileName: string; contentType: string } {
  if (!Number.isInteger(studentId) || studentId <= 0) {
    throw new Error('ID murid tidak valid.');
  }
  if (buffer.byteLength === 0) {
    throw new Error('Berkas foto kosong.');
  }
  if (buffer.byteLength > MAX_STUDENT_PHOTO_BYTES) {
    throw new Error('Ukuran foto melebihi batas maksimum 2 MB.');
  }

  const detected = detectImageFormat(buffer);
  if (!detected) {
    throw new Error('Format gambar tidak valid. Gunakan file JPG, PNG, atau WebP.');
  }

  const uploadDir = getStudentPhotoUploadDir();
  fs.mkdirSync(uploadDir, { recursive: true });

  const fileName = `${studentId}-${Date.now()}.${detected.ext}`;
  const targetPath = path.resolve(uploadDir, fileName);
  if (!targetPath.startsWith(uploadDir + path.sep)) {
    throw new Error('Jalur berkas unggahan tidak valid.');
  }

  fs.writeFileSync(targetPath, buffer);

  if (previousPhotoPath && previousPhotoPath !== fileName) {
    deleteStudentPhotoFile(previousPhotoPath);
  }

  return { fileName, contentType: detected.contentType };
}

export function readStudentPhotoFile(
  photoPath: string | null | undefined
): { buffer: Buffer; contentType: string } | null {
  const resolved = resolveStoredStudentPhotoPath(photoPath);
  if (!resolved || !fs.existsSync(resolved)) {
    return null;
  }

  const buffer = fs.readFileSync(resolved);
  const detected = detectImageFormat(buffer);
  if (!detected) return null;

  return { buffer, contentType: detected.contentType };
}

export function deleteStudentPhotoFile(photoPath: string | null | undefined): boolean {
  const resolved = resolveStoredStudentPhotoPath(photoPath);
  if (!resolved || !fs.existsSync(resolved)) {
    return false;
  }

  fs.unlinkSync(resolved);
  return true;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Menghasilkan file PNG pas foto 3x4 (96x128 px) berlatar resmi merah/biru
 * untuk kebutuhan data sampel sekolah tanpa ketergantungan jaringan eksternal.
 */
export function generateSampleStudentPhotoPng(variant = 0): Buffer {
  const width = 96;
  const height = 128;
  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);

  const bgPalette = [
    [185, 28, 28], // Merah pas foto resmi
    [30, 58, 138], // Biru pas foto resmi
  ];
  const skinPalette = [
    [232, 190, 158],
    [216, 168, 134],
    [240, 204, 174],
  ];
  const [bgR, bgG, bgB] = bgPalette[variant % bgPalette.length];
  const [skR, skG, skB] = skinPalette[variant % skinPalette.length];
  const isFemale = variant % 2 === 1;

  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      let r = bgR;
      let g = bgG;
      let b = bgB;

      // Subtle vignette on studio backdrop
      const dxCenter = (x - width / 2) / (width / 2);
      const dyCenter = (y - height / 2) / (height / 2);
      const vig = Math.max(0.84, 1 - 0.12 * (dxCenter * dxCenter + dyCenter * dyCenter));
      r = Math.round(r * vig);
      g = Math.round(g * vig);
      b = Math.round(b * vig);

      // Torso / white school uniform (bottom region y >= 82)
      const dxBody = (x - 48) / 34;
      const dyBody = (y - 128) / 48;
      if (y >= 82 && dxBody * dxBody + dyBody * dyBody <= 1) {
        r = 248;
        g = 250;
        b = 252;
        // Tie / SD red collar accent
        if (Math.abs(x - 48) <= 4 && y >= 90) {
          r = 185;
          g = 28;
          b = 28;
        }
      }

      // Neck
      if (y >= 70 && y <= 88 && Math.abs(x - 48) <= 8) {
        r = skR;
        g = skG;
        b = skB;
      }

      // Hair / Hijab silhouette
      const dxHair = (x - 48) / (isFemale ? 25 : 22);
      const dyHair = (y - 46) / (isFemale ? 29 : 24);
      if (dxHair * dxHair + dyHair * dyHair <= 1) {
        if (isFemale && variant % 4 === 1) {
          // Putih seragam / kerudung
          r = 244;
          g = 247;
          b = 250;
        } else {
          r = 30;
          g = 36;
          b = 48;
        }
      }

      // Face oval
      const dxFace = (x - 48) / 17;
      const dyFace = (y - 50) / 21;
      if (dxFace * dxFace + dyFace * dyFace <= 1) {
        r = skR;
        g = skG;
        b = skB;
        // Hair fringe at top of forehead
        if (y < 36) {
          if (isFemale && variant % 4 === 1) {
            r = 244;
            g = 247;
            b = 250;
          } else {
            r = 30;
            g = 36;
            b = 48;
          }
        }
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}
