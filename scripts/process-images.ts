/**
 * Builds web-ready product images from assets/source.
 *
 *   npm run images
 *
 * For each crop in scripts/image-map.ts this writes
 *   public/products/<slug>/<n>.webp        (max 1600px on the long edge)
 *   public/products/<slug>/<n>-thumb.webp  (max 480px on the long edge)
 * and records dimensions plus a blur placeholder in src/data/image-manifest.json.
 * It also turns the supplied logo into a transparent PNG.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { imageMap } from "./image-map";

const root = path.resolve(__dirname, "..");
const sourceDir = path.join(root, "assets/source/products");
const outDir = path.join(root, "public/products");

export type ManifestImage = {
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  alt: string;
  blurDataUrl: string;
  source: string;
};

async function buildProducts() {
  const manifest: Record<string, ManifestImage[]> = {};
  const hashes = new Map<string, string>();

  for (const entry of imageMap) {
    const file = path.join(sourceDir, entry.source);
    const buffer = await readFile(file);

    const hash = createHash("sha256").update(buffer).digest("hex");
    const duplicateOf = hashes.get(hash);
    if (duplicateOf) {
      console.warn(`duplicate skipped: ${entry.source} is identical to ${duplicateOf}`);
      continue;
    }
    hashes.set(hash, entry.source);

    const dir = path.join(outDir, entry.product);
    await mkdir(dir, { recursive: true });
    manifest[entry.product] ??= [];

    for (const crop of entry.crops) {
      const index = manifest[entry.product].length + 1;
      let image = sharp(buffer).rotate();
      if (crop.box) {
        const [left, top, width, height] = crop.box;
        image = image.extract({ left, top, width, height });
      }
      const cropped = await image.toBuffer();

      const full = await sharp(cropped)
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      await writeFile(path.join(dir, `${index}.webp`), full.data);

      const thumb = await sharp(cropped)
        .resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 76 })
        .toBuffer();
      await writeFile(path.join(dir, `${index}-thumb.webp`), thumb);

      const blur = await sharp(cropped).resize(16, 16, { fit: "inside" }).webp({ quality: 40 }).toBuffer();

      manifest[entry.product].push({
        url: `/products/${entry.product}/${index}.webp`,
        thumbUrl: `/products/${entry.product}/${index}-thumb.webp`,
        width: full.info.width,
        height: full.info.height,
        alt: crop.alt,
        blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}`,
        source: entry.source,
      });
    }
  }

  const manifestPath = path.join(root, "src/data/image-manifest.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  const count = Object.values(manifest).reduce((sum, list) => sum + list.length, 0);
  console.log(`${count} images for ${Object.keys(manifest).length} products`);
}

/** The supplied logo is black ink on white. Ink darkness becomes the alpha channel. */
async function buildLogo() {
  const source = path.join(root, "assets/source/brand/visionary-art-logo.png");
  const brandDir = path.join(root, "public/brand");
  await mkdir(brandDir, { recursive: true });

  const { data, info } = await sharp(source).greyscale().raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const ink = 255 - data[i * info.channels];
    rgba[i * 4 + 3] = ink < 24 ? 0 : ink;
  }

  const logo = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim()
    .resize({ width: 900, withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toBuffer({ resolveWithObject: true });
  await writeFile(path.join(brandDir, "logo.png"), logo.data);
  console.log(`logo ${logo.info.width}x${logo.info.height}`);
}

async function main() {
  await buildProducts();
  await buildLogo();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
