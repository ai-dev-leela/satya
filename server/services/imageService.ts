import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

export const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function hasValidMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === '.jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (ext === '.webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

/**
 * Computes a 64-bit DCT perceptual hash (pHash) encoded as a 16-char hex string.
 */
export async function computePerceptualHash(input: Buffer | string): Promise<string | null> {
  try {
    const { data } = await sharp(input)
      .grayscale()
      .resize(32, 32, { fit: 'fill' })
      .raw()
      .toBuffer({ resolveWithObject: true });

    if (data.length !== 1024) {
      return null;
    }

    const N = 32;
    const pixels: number[][] = [];
    for (let y = 0; y < N; y++) {
      const row: number[] = [];
      for (let x = 0; x < N; x++) {
        row.push(data[y * N + x]);
      }
      pixels.push(row);
    }

    // 2D DCT on top-left 8x8 low-frequency coefficients
    const dctCoeffs: number[] = [];
    for (let u = 0; u < 8; u++) {
      for (let v = 0; v < 8; v++) {
        let sum = 0;
        for (let x = 0; x < N; x++) {
          const cosX = Math.cos(((2 * x + 1) * u * Math.PI) / (2 * N));
          for (let y = 0; y < N; y++) {
            const cosY = Math.cos(((2 * y + 1) * v * Math.PI) / (2 * N));
            sum += pixels[x][y] * cosX * cosY;
          }
        }
        const cu = u === 0 ? 1 / Math.SQRT2 : 1;
        const cv = v === 0 ? 1 / Math.SQRT2 : 1;
        dctCoeffs.push(0.25 * cu * cv * sum);
      }
    }

    // Use the 63 AC coefficients for median threshold (keep 64 bits aligned)
    const acCoeffs = dctCoeffs.slice(1).sort((a, b) => a - b);
    const median = acCoeffs[Math.floor(acCoeffs.length / 2)];

    let hex = '';
    for (let i = 0; i < 64; i += 4) {
      let nibble = 0;
      for (let bit = 0; bit < 4; bit++) {
        const idx = i + bit;
        // Bit 0 uses comparison of DC against median, bits 1..63 use AC against median
        const val = idx === 0 ? dctCoeffs[0] / 32 : dctCoeffs[idx];
        if (val > median) {
          nibble |= 1 << (3 - bit);
        }
      }
      hex += nibble.toString(16);
    }
    return hex;
  } catch {
    return null;
  }
}

export function hammingDistanceHex(hashA: string, hashB: string): number {
  if (!hashA || !hashB || hashA.length !== hashB.length) return 64;
  let dist = 0;
  for (let i = 0; i < hashA.length; i++) {
    const xor = parseInt(hashA[i], 16) ^ parseInt(hashB[i], 16);
    if (Number.isNaN(xor)) return 64;
    let v = xor;
    while (v > 0) {
      dist += v & 1;
      v >>= 1;
    }
  }
  return dist;
}

export function computeImageSimilarity(hashA: string | null, hashB: string | null): number | null {
  if (!hashA || !hashB) return null;
  const dist = hammingDistanceHex(hashA, hashB);
  const sim = Math.max(0, 1 - dist / 64) * 100;
  return Math.round(sim * 10) / 10;
}

export async function saveUploadedImage(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): Promise<{ imagePath: string; imageHash: string | null }> {
  const ext = ALLOWED_MIME[file.mimetype.toLowerCase()];
  if (!ext) {
    throw new Error('Unsupported image format. Please upload JPG, PNG, or WEBP.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Image exceeds the 5 MB file size limit.');
  }
  if (!hasValidMagicBytes(file.buffer, ext)) {
    throw new Error('Uploaded file content does not match a valid JPG, PNG, or WEBP image.');
  }

  const filename = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.resolve(uploadsDir, filename);
  if (!targetPath.startsWith(uploadsDir + path.sep)) {
    throw new Error('Invalid upload destination path.');
  }

  // Re-encode safely with sharp to strip EXIF/unsafe chunks while preserving visual structure
  try {
    const pipeline = sharp(file.buffer).rotate();
    if (ext === '.jpg') {
      await pipeline.jpeg({ quality: 88 }).toFile(targetPath);
    } else if (ext === '.png') {
      await pipeline.png({ compressionLevel: 8 }).toFile(targetPath);
    } else {
      await pipeline.webp({ quality: 88 }).toFile(targetPath);
    }
  } catch {
    throw new Error('Corrupt or unreadable image file.');
  }

  const imageHash = await computePerceptualHash(targetPath);
  return {
    imagePath: `/uploads/${filename}`,
    imageHash,
  };
}
