import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export class UploadError extends Error {}

/**
 * Validates an uploaded image and stores a clean copy.
 *
 * The bytes are decoded and re-encoded with sharp, so a file that only pretends to be
 * an image is rejected, metadata (EXIF, GPS) is stripped, and nothing the visitor sent
 * is ever served back verbatim. The stored name is random; the original name is not used.
 *
 * Storage: Vercel Blob when BLOB_READ_WRITE_TOKEN is set (required on Vercel, where the
 * local disk is not persistent), otherwise public/uploads for local development.
 */
export async function storeImage(file: File, folder: "customer" | "catalog" | "previews") {
  if (file.size === 0) throw new UploadError("That file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("That file is larger than 8 MB.");

  let output: Buffer;
  let width: number;
  let height: number;
  try {
    const result = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate()
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
    output = result.data;
    width = result.info.width;
    height = result.info.height;
  } catch {
    throw new UploadError("That file is not a JPG, PNG or WebP image we can read.");
  }

  const name = `${folder}/${randomBytes(16).toString("hex")}.webp`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(name, output, { access: "public", contentType: "image/webp", addRandomSuffix: false });
    return { url: blob.url, width, height };
  }

  const target = path.join(process.cwd(), "public", "uploads", name);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, output);
  return { url: `/uploads/${name}`, width, height };
}
