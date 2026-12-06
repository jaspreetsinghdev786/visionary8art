/**
 * Seeds the catalogue from the supplied photos.
 *
 *   npm run db:seed
 *
 * Product copy states only what is visible in the photos. Prices, materials,
 * dimensions and certifications are left empty for the business to fill in from
 * the admin dashboard. Safe to re-run: existing rows are left untouched.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { CustomizationFieldType } from "../src/generated/prisma/enums";
import manifest from "../src/data/image-manifest.json";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

type Field = { label: string; type: CustomizationFieldType; helpText?: string; isRequired?: boolean; maxLength?: number };

type SeedProduct = {
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  isFeatured?: boolean;
  isPremium?: boolean;
  collections?: string[];
  fields?: Field[];
};

const categories = [
  { slug: "key-holders", name: "Key Holders", description: "Wall-mounted key holders." },
  { slug: "keychains", name: "Keychains", description: "Keychains, including engraved pieces." },
  { slug: "wall-clocks", name: "Wall Clocks", description: "Statement wall clocks." },
  { slug: "signs-and-name-plates", name: "Signs & Name Plates", description: "Signs and name boards for homes and farms." },
  { slug: "wall-art-and-frames", name: "Wall Art & Frames", description: "Framed art, frame sets and photo frames." },
  { slug: "jewellery", name: "Jewellery", description: "Rings." },
  { slug: "gifts", name: "Gifts", description: "Gift boxes and keepsakes." },
];

const collections = [
  { slug: "heritage", name: "Heritage", description: "Pieces featuring Punjab and Gurmukhi motifs." },
  { slug: "farm-and-stable", name: "Farm & Stable", description: "Horse, horseshoe and farm themed pieces." },
  { slug: "ammunition-series", name: "Ammunition Series", description: "Cartridge-inspired keychains and rings." },
];

const NOTES: Field = { label: "Anything else we should know", type: "TEXTAREA", maxLength: 500 };
const REFERENCE: Field = { label: "Reference image", type: "FILE", helpText: "JPG, PNG or WebP, up to 8 MB." };

const products: SeedProduct[] = [
  {
    slug: "running-horses-key-holder",
    name: "Running Horses Key Holder",
    category: "key-holders",
    shortDescription: "Branch key holder topped with running horse silhouettes, hung on rope.",
    description:
      "A wall key holder built on a glossy finished branch, with a line of black horse silhouettes along the top edge and hooks underneath. It hangs from a rope loop. The photos show it in a dark tone and a lighter flame tone.",
    isFeatured: true,
    collections: ["farm-and-stable"],
  },
  {
    slug: "printed-key-holder-and-car-hanging",
    name: "Printed Key Holder & Car Hanging",
    category: "key-holders",
    shortDescription: "Wooden key holders with a printed panel, and round printed car hangings.",
    description:
      "Wooden key holders with a printed front panel and metal hooks, shown alongside round printed car hangings on gold cord. Made with your choice of artwork or text.",
    isPremium: true,
    fields: [
      { label: "Text or artwork you would like", type: "TEXTAREA", isRequired: true, maxLength: 300 },
      REFERENCE,
    ],
  },
  {
    slug: "engraved-wooden-cartridge-keychain",
    name: "Engraved Wooden Cartridge Keychain",
    category: "keychains",
    shortDescription: "Cartridge-shaped wooden keychain with a brass-tone base and an engraved name.",
    description:
      "A cartridge-shaped keychain with a wooden body, a brass-tone base and a name engraved along its length. It comes on a gold-tone ring.",
    isFeatured: true,
    collections: ["ammunition-series"],
    fields: [{ label: "Name to engrave", type: "TEXT", isRequired: true, maxLength: 20, helpText: "Up to 20 characters." }],
  },
  {
    slug: "dummy-ammunition-keychains",
    name: "Dummy Ammunition Keychains",
    category: "keychains",
    shortDescription: "Brass-tone dummy cartridge keychains in several sizes.",
    description:
      "Decorative dummy cartridge keychains in a brass tone, shown in several sizes on gold-tone rings and clasps. One in the photo carries engraved lettering. These are display pieces, not ammunition.",
    collections: ["ammunition-series"],
  },
  {
    slug: "12-bore-cartridge-keychain",
    name: "12 Bore Cartridge Keychain",
    category: "keychains",
    shortDescription: "12 bore cartridge-style keychain with a gold-tone clasp.",
    description:
      "A 12 bore cartridge-style keychain with a clear body, a brass-tone base and a gold-tone clasp and ring. A display piece, not ammunition.",
    collections: ["ammunition-series"],
  },
  {
    slug: "clutch-plate-wall-clock",
    name: "Clutch Plate Wall Clock",
    category: "wall-clocks",
    shortDescription: "Wall clock built on a clutch plate, with Gurmukhi numerals.",
    description:
      "A round wall clock built on a clutch plate, with green springs at the centre, hex nuts marking the hours and gold-tone Gurmukhi numerals at the quarters.",
    isFeatured: true,
  },
  {
    slug: "photo-collage-wall-clock",
    name: "Photo Collage Wall Clock",
    category: "wall-clocks",
    shortDescription: "Black wall clock with Gurmukhi numerals and twelve photo windows.",
    description:
      "A black wall clock with Gurmukhi numerals, surrounded by twelve photo windows and one at the centre. Send the photos you want shown.",
    collections: ["heritage"],
    fields: [{ ...REFERENCE, label: "Photos to include", helpText: "Upload one image now; you can send the rest after ordering." }, NOTES],
  },
  {
    slug: "punjab-map-wall-clock-and-plaques",
    name: "Punjab Map Wall Clock & Plaques",
    category: "wall-clocks",
    shortDescription: "Matte black ring clock with a Punjab map centre, plus oval Gurmukhi plaques.",
    description:
      "A matte black ring-shaped wall clock with a Punjab map at its centre and gold-tone Gurmukhi numerals. Shown with three oval black plaques carrying raised gold-tone Gurmukhi words.",
    collections: ["heritage"],
  },
  {
    slug: "custom-farm-sign",
    name: "Custom Farm Sign",
    category: "signs-and-name-plates",
    shortDescription: "Glossy green wall sign with your farm emblem and embedded farm details.",
    description:
      "A large glossy green wall sign with a printed farm emblem at the centre. The piece in the photos has horseshoes, straw and a steel bowl set into the surface. Each sign is made around your farm's name and emblem.",
    isFeatured: true,
    collections: ["farm-and-stable"],
    fields: [
      { label: "Farm or family name", type: "TEXT", isRequired: true, maxLength: 40 },
      { ...REFERENCE, label: "Logo or emblem" },
      NOTES,
    ],
  },
  {
    slug: "live-edge-wood-sign",
    name: "Live-Edge Wood Sign",
    category: "signs-and-name-plates",
    shortDescription: "Dark glossy live-edge wood sign with raised gold-tone lettering.",
    description:
      "A wall sign cut from dark wood with a natural live edge and a glossy finish, carrying raised gold-tone Gurmukhi lettering.",
    isFeatured: true,
    collections: ["heritage"],
    fields: [{ label: "Lettering you would like", type: "TEXT", isRequired: true, maxLength: 40 }, NOTES],
  },
  {
    slug: "horseshoe-welcome-sign",
    name: "Horseshoe Welcome Sign",
    category: "signs-and-name-plates",
    shortDescription: "Black horseshoe lettering spelling Welcome, with a hanging name board.",
    description:
      "A wall sign that spells Welcome in black horseshoe-shaped lettering, with a name board hanging beneath it.",
    collections: ["farm-and-stable"],
    fields: [{ label: "Name board text", type: "TEXT", isRequired: true, maxLength: 30 }],
  },
  {
    slug: "heritage-wall-frame-set",
    name: "Heritage Wall Frame Set",
    category: "wall-art-and-frames",
    shortDescription: "Gallery wall set of black ornate frames in arched, square and diamond shapes.",
    description:
      "A gallery wall arrangement of black ornate frames in arched, square and diamond shapes around one large portrait frame. The set in the photo combines family photographs with illustrated prints.",
    isFeatured: true,
    collections: ["heritage"],
    fields: [{ ...REFERENCE, label: "Photos to frame", helpText: "Upload one image now; you can send the rest after ordering." }, NOTES],
  },
  {
    slug: "7d-illusion-wall-art",
    name: "7D Illusion Wall Art",
    category: "wall-art-and-frames",
    shortDescription: "Two framed panels joined by a real shelf that passes through both pictures.",
    description:
      "A two-panel framed artwork joined by a real shelf, so the scene appears to continue from one frame into the other. The shelf in the photo carries a teapot shared by both figures.",
  },
  {
    slug: "7d-photo-memory-frame",
    name: "7D Photo Memory Frame",
    category: "wall-art-and-frames",
    shortDescription: "Layered wall frame with raised name lettering, your photos and decorations.",
    description:
      "A layered wall frame with raised name lettering and a date, printed photographs, fabric curtains, paper butterflies and a soft toy mounted on the front. Each frame is made with the name, date and photos you provide.",
    fields: [
      { label: "Name", type: "TEXT", isRequired: true, maxLength: 40 },
      { label: "Date", type: "TEXT", maxLength: 30 },
      { ...REFERENCE, label: "Photos to include", helpText: "Upload one image now; you can send the rest after ordering." },
      NOTES,
    ],
  },
  {
    slug: "green-gemstone-halo-ring",
    name: "Green Gemstone Halo Ring",
    category: "jewellery",
    shortDescription: "Ring with an oval green stone in a halo setting.",
    description:
      "A ring with an oval green stone surrounded by a halo of small clear stones, with more set along the band. Shown with a green velvet ring box.",
  },
  {
    slug: "blood-and-bullet-rings",
    name: "Blood & Bullet Rings",
    category: "jewellery",
    shortDescription: "A pair of rings: one with a deep red domed stone, one set in a cartridge head.",
    description:
      "Two silver-tone rings shown as a pair. One carries a deep red domed stone; the other is set in a cartridge head with a clear stone at its centre.",
    collections: ["ammunition-series"],
  },
  {
    slug: "rakhi-gift-box",
    name: "Rakhi Gift Box",
    category: "gifts",
    shortDescription: "Printed gift box with a handwritten fabric message scroll.",
    description:
      "A printed gift box for Rakhi, shown with a fabric scroll carrying a handwritten message. The boxes in the photo hold chocolates and rakhis.",
    fields: [{ label: "Message for the scroll", type: "TEXTAREA", maxLength: 300 }],
  },
];

const emailTemplates = [
  {
    key: "order_confirmation",
    name: "Order received",
    subject: "We have your order {{orderNumber}}",
    body: "Hi {{name}},\n\nThank you for your order {{orderNumber}}.\nTotal: {{total}}\nPayment: {{paymentStatus}}\n\nTrack it here: {{orderUrl}}\n\n{{storeName}}",
  },
  {
    key: "payment_received",
    name: "Payment received",
    subject: "Payment received for order {{orderNumber}}",
    body: "Hi {{name}},\n\nWe have received {{amount}} for order {{orderNumber}}.\n\nTrack it here: {{orderUrl}}\n\n{{storeName}}",
  },
  {
    key: "order_status",
    name: "Order status update",
    subject: "Order {{orderNumber}} is now: {{status}}",
    body: "Hi {{name}},\n\nYour order {{orderNumber}} is now: {{status}}.\n{{note}}\n\nTrack it here: {{orderUrl}}\n\n{{storeName}}",
  },
  {
    key: "preorder_confirmation",
    name: "Pre-order confirmed",
    subject: "Your pre-order {{orderNumber}} is confirmed",
    body: "Hi {{name}},\n\nYour pre-order {{orderNumber}} is confirmed.\nExpected availability: {{expectedDate}}\nPaid now: {{amount}}\nBalance due later: {{balance}}\n\nTrack it here: {{orderUrl}}\n\n{{storeName}}",
  },
  {
    key: "preorder_update",
    name: "Pre-order update",
    subject: "Update on your pre-order {{orderNumber}}",
    body: "Hi {{name}},\n\n{{note}}\nExpected availability: {{expectedDate}}\n\nTrack it here: {{orderUrl}}\n\n{{storeName}}",
  },
  {
    key: "custom_request_received",
    name: "Custom request received",
    subject: "We have your custom order request {{reference}}",
    body: "Hi {{name}},\n\nWe have received your custom order request {{reference}} and will review it.\n\nFollow it here: {{requestUrl}}\n\n{{storeName}}",
  },
  {
    key: "custom_request_update",
    name: "Custom request update",
    subject: "Update on your custom order request {{reference}}",
    body: "Hi {{name}},\n\n{{note}}\n\nView it here: {{requestUrl}}\n\n{{storeName}}",
  },
  {
    key: "password_reset",
    name: "Password reset",
    subject: "Reset your {{storeName}} password",
    body: "Hi {{name}},\n\nUse this link to choose a new password. It works once and expires in 60 minutes.\n\n{{resetUrl}}\n\nIf you did not ask for this, you can ignore this email.\n\n{{storeName}}",
  },
];

/** Prompts for the business to rewrite. Seeded switched off so nothing unverified is published. */
const qualityFeatures = [
  { title: "Materials", body: "Describe the materials you use and where they come from.", icon: "layers" },
  { title: "How each piece is made", body: "Describe your production process, step by step.", icon: "hammer" },
  { title: "Finishing", body: "Describe the finish applied and what it protects against.", icon: "sparkles" },
  { title: "Inspection", body: "Describe the checks every piece passes before it ships.", icon: "search-check" },
  { title: "Packaging", body: "Describe how orders are packed for transit.", icon: "package" },
];

async function main() {
  await db.siteSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", tagline: "Personalised decor, keepsakes and gifts." },
  });

  for (const [index, category] of categories.entries()) {
    await db.category.upsert({ where: { slug: category.slug }, update: {}, create: { ...category, sortOrder: index } });
  }
  for (const [index, collection] of collections.entries()) {
    await db.collection.upsert({ where: { slug: collection.slug }, update: {}, create: { ...collection, sortOrder: index } });
  }

  const images = manifest as Record<string, { url: string; thumbUrl: string; width: number; height: number; alt: string; blurDataUrl: string }[]>;
  let created = 0;

  for (const [index, product] of products.entries()) {
    const productImages = images[product.slug];
    if (!productImages?.length) throw new Error(`No images mapped for ${product.slug}`);
    if (await db.product.findUnique({ where: { slug: product.slug } })) continue;

    const category = await db.category.findUniqueOrThrow({ where: { slug: product.category } });
    const linked = await db.collection.findMany({ where: { slug: { in: product.collections ?? [] } } });

    await db.product.create({
      data: {
        slug: product.slug,
        sku: `V8A-${String(index + 1).padStart(3, "0")}`,
        name: product.name,
        shortDescription: product.shortDescription,
        description: product.description,
        status: "PUBLISHED",
        categoryId: category.id,
        isFeatured: product.isFeatured ?? false,
        isPremium: product.isPremium ?? false,
        isCustomizable: Boolean(product.fields?.length),
        images: {
          create: productImages.map((image, i) => ({
            url: image.url,
            thumbUrl: image.thumbUrl,
            alt: image.alt,
            width: image.width,
            height: image.height,
            blurDataUrl: image.blurDataUrl,
            isPrimary: i === 0,
            sortOrder: i,
          })),
        },
        // Made to order until the business enters real stock counts.
        inventory: { create: { quantity: 0, isTracked: false } },
        collections: { create: linked.map((collection) => ({ collectionId: collection.id })) },
        customizationFields: {
          create: (product.fields ?? []).map((field, i) => ({ ...field, sortOrder: i })),
        },
      },
    });
    created++;
  }

  for (const category of categories) {
    const first = await db.product.findFirst({
      where: { category: { slug: category.slug } },
      orderBy: { createdAt: "asc" },
      select: { images: { where: { isPrimary: true }, select: { url: true } } },
    });
    await db.category.updateMany({ where: { slug: category.slug, imageUrl: null }, data: { imageUrl: first?.images[0]?.url ?? null } });
  }
  for (const collection of collections) {
    const first = await db.product.findFirst({
      where: { collections: { some: { collection: { slug: collection.slug } } } },
      orderBy: { createdAt: "asc" },
      select: { images: { where: { isPrimary: true }, select: { url: true } } },
    });
    await db.collection.updateMany({ where: { slug: collection.slug, imageUrl: null }, data: { imageUrl: first?.images[0]?.url ?? null } });
  }

  for (const template of emailTemplates) {
    await db.emailTemplate.upsert({ where: { key: template.key }, update: {}, create: template });
  }

  if ((await db.qualityFeature.count()) === 0) {
    await db.qualityFeature.createMany({ data: qualityFeatures.map((feature, i) => ({ ...feature, sortOrder: i })) });
  }

  if ((await db.banner.count()) === 0) {
    await db.banner.create({
      data: {
        placement: "HOME_HERO",
        eyebrow: "Visionary8Art",
        title: "Art for the home. Personal to you.",
        body: "Wall art, key holders, clocks and keepsakes, personalised with your name or a favourite photo.",
        imageUrl: "/brand/hero-home.webp",
        ctaLabel: "Shop the collection",
        ctaHref: "/shop",
      },
    });
  }

  console.log(`Seed complete: ${created} products created, ${products.length - created} already present.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
