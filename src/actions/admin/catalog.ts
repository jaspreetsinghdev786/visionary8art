"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { checkbox, done, fail, text, type ActionState } from "@/lib/action";
import { dateField, deltaField, intField, isUniqueViolation, moneyField, uploadedFiles } from "@/lib/admin";
import { storeImage, UploadError } from "@/lib/storage";
import { slugify } from "@/lib/utils";

const STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
const DEPOSITS = ["FULL", "PERCENT", "FIXED"] as const;
const FIELD_TYPES = ["TEXT", "TEXTAREA", "SELECT", "SIZE", "COLOR", "MATERIAL", "DESIGN", "FINISH", "FILE", "CHECKBOX"] as const;

type Errors = Record<string, string[]>;
const invalid = (errors: Errors) => fail("Please check the highlighted fields.", errors);
const hasErrors = (errors: Errors) => Object.keys(errors).length > 0;

function pick<T extends string>(formData: FormData, name: string, allowed: readonly T[], fallback: T): T {
  const value = formData.get(name);
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** The storefront caches nothing per product, but these paths hold product lists. */
function refreshCatalog(productId?: string) {
  revalidatePath("/", "layout");
  if (productId) revalidatePath(`/admin/products/${productId}`);
}

// ───────────── Products ─────────────

export async function saveProductAction(productId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("catalog");
  const errors: Errors = {};

  const name = text(formData, "name");
  if (!name || name.length > 160) errors.name = ["Enter a name of up to 160 characters."];
  const slug = slugify(text(formData, "slug") ?? name ?? "");
  if (!slug) errors.slug = ["Enter a URL slug."];
  const sku = text(formData, "sku")?.toUpperCase() ?? "";
  if (!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(sku)) errors.sku = ["Use 2 to 40 letters, digits, dots, dashes or underscores."];

  const price = moneyField(formData, "price", errors);
  const salePrice = moneyField(formData, "salePrice", errors);
  if (salePrice != null && (price == null || salePrice >= price)) errors.salePrice = ["The sale price must be lower than the regular price."];

  const editionSize = intField(formData, "editionSize", errors, 1);
  const leadTimeMinDays = intField(formData, "leadTimeMinDays", errors, 0, 365);
  const leadTimeMaxDays = intField(formData, "leadTimeMaxDays", errors, 0, 365);
  if (leadTimeMinDays != null && leadTimeMaxDays != null && leadTimeMinDays > leadTimeMaxDays) errors.leadTimeMaxDays = ["The longest lead time must not be shorter than the shortest."];

  const preorderEnabled = checkbox(formData, "preorderEnabled");
  const preorderPrice = moneyField(formData, "preorderPrice", errors);
  const preorderAvailableAt = dateField(formData, "preorderAvailableAt", errors);
  const preorderMaxQuantity = intField(formData, "preorderMaxQuantity", errors, 1);
  const preorderDepositType = pick(formData, "preorderDepositType", DEPOSITS, "FULL");
  let preorderDepositValue: number | null = null;
  if (preorderDepositType === "PERCENT") {
    preorderDepositValue = intField(formData, "preorderDepositValue", errors, 1, 100);
    if (preorderDepositValue == null && !errors.preorderDepositValue) errors.preorderDepositValue = ["Enter the deposit percentage (1 to 100)."];
  } else if (preorderDepositType === "FIXED") {
    preorderDepositValue = moneyField(formData, "preorderDepositValue", errors);
    if (!preorderDepositValue && !errors.preorderDepositValue) errors.preorderDepositValue = ["Enter the deposit amount per item."];
  }
  if (preorderEnabled && price == null && preorderPrice == null) errors.preorderPrice = ["Set a price or a pre-order price before opening pre-orders."];

  // "Label: value" per line.
  const specifications = (text(formData, "specifications") ?? "")
    .split("\n")
    .map((line) => line.split(":"))
    .filter((parts) => parts.length >= 2 && parts[0].trim() && parts.slice(1).join(":").trim())
    .map((parts) => ({ label: parts[0].trim().slice(0, 80), value: parts.slice(1).join(":").trim().slice(0, 300) }))
    .slice(0, 30);

  if (hasErrors(errors)) return invalid(errors);

  const categoryId = text(formData, "categoryId");
  const collectionIds = formData.getAll("collectionIds").filter((value): value is string => typeof value === "string");
  const [category, collections] = await Promise.all([
    categoryId ? db.category.findUnique({ where: { id: categoryId }, select: { id: true } }) : null,
    collectionIds.length ? db.collection.findMany({ where: { id: { in: collectionIds } }, select: { id: true } }) : [],
  ]);

  const data = {
    name: name!,
    slug,
    sku,
    shortDescription: text(formData, "shortDescription"),
    description: text(formData, "description"),
    price,
    salePrice,
    status: pick(formData, "status", STATUSES, "DRAFT"),
    categoryId: category?.id ?? null,
    isFeatured: checkbox(formData, "isFeatured"),
    isPremium: checkbox(formData, "isPremium"),
    isLimitedEdition: checkbox(formData, "isLimitedEdition"),
    editionSize,
    materials: text(formData, "materials"),
    dimensions: text(formData, "dimensions"),
    finishing: text(formData, "finishing"),
    careInstructions: text(formData, "careInstructions"),
    certifications: text(formData, "certifications"),
    specifications,
    isCustomizable: checkbox(formData, "isCustomizable"),
    giftWrapAvailable: checkbox(formData, "giftWrapAvailable"),
    leadTimeMinDays,
    leadTimeMaxDays,
    preorderEnabled,
    preorderAvailableAt,
    preorderPrice,
    preorderDepositType,
    preorderDepositValue,
    preorderMaxQuantity,
    seoTitle: text(formData, "seoTitle"),
    seoDescription: text(formData, "seoDescription"),
  };
  const links = collections.map((collection) => ({ collectionId: collection.id }));

  let id = productId;
  try {
    if (productId) {
      await db.product.update({ where: { id: productId }, data: { ...data, collections: { deleteMany: {}, create: links } } });
    } else {
      // New products start as made to order; stock tracking is switched on from the Inventory page.
      const created = await db.product.create({ data: { ...data, collections: { create: links }, inventory: { create: { quantity: 0, isTracked: false } } } });
      id = created.id;
    }
  } catch (error) {
    if (isUniqueViolation(error)) return invalid({ slug: ["Another product already uses this slug or SKU."] });
    throw error;
  }

  await audit({ userId: admin.id, action: productId ? "product.update" : "product.create", entity: "Product", entityId: id, summary: `${data.name} (${data.status})` });
  refreshCatalog(id!);
  if (!productId) redirect(`/admin/products/${id}`);
  return done("Product saved.");
}

export async function deleteProductAction(productId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("catalog");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  const product = await db.product.findUnique({ where: { id: productId }, select: { name: true, status: true } });
  if (!product) return fail("That product no longer exists.");
  if (product.status === "PUBLISHED") return fail("Unpublish or archive the product before deleting it.");
  // Past orders keep their own copy of the product name, SKU and price.
  await db.product.delete({ where: { id: productId } });
  await audit({ userId: admin.id, action: "product.delete", entity: "Product", entityId: productId, summary: product.name });
  refreshCatalog();
  redirect("/admin/products");
}

export async function addProductImagesAction(productId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("catalog");
  const files = uploadedFiles(formData, "images").slice(0, 10);
  if (!files.length) return fail("Choose at least one image.");
  const product = await db.product.findUnique({ where: { id: productId }, select: { name: true, images: { select: { sortOrder: true, isPrimary: true } } } });
  if (!product) return fail("That product no longer exists.");

  let sortOrder = Math.max(-1, ...product.images.map((image) => image.sortOrder));
  let needsPrimary = !product.images.some((image) => image.isPrimary);
  const alt = text(formData, "alt") ?? product.name;
  try {
    for (const file of files) {
      const stored = await storeImage(file, "catalog");
      sortOrder += 1;
      await db.productImage.create({ data: { productId, url: stored.url, width: stored.width, height: stored.height, alt, sortOrder, isPrimary: needsPrimary } });
      needsPrimary = false;
    }
  } catch (error) {
    if (error instanceof UploadError) return fail(error.message);
    throw error;
  }
  await audit({ userId: admin.id, action: "product.images.add", entity: "Product", entityId: productId, summary: `${files.length} image(s) added to ${product.name}` });
  refreshCatalog(productId);
  return done(`${files.length} image${files.length === 1 ? "" : "s"} added.`);
}

export async function updateProductImageAction(imageId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("catalog");
  const errors: Errors = {};
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);
  const image = await db.productImage.findUnique({ where: { id: imageId }, select: { productId: true } });
  if (!image) return fail("That image no longer exists.");

  const makePrimary = formData.get("intent") === "primary";
  await db.$transaction(async (tx) => {
    if (makePrimary) await tx.productImage.updateMany({ where: { productId: image.productId }, data: { isPrimary: false } });
    await tx.productImage.update({ where: { id: imageId }, data: { alt: text(formData, "alt") ?? "", sortOrder, ...(makePrimary ? { isPrimary: true } : {}) } });
  });
  refreshCatalog(image.productId);
  return done(makePrimary ? "Set as the main image." : "Image saved.");
}

export async function deleteProductImageAction(imageId: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  await requireAdmin("catalog");
  const image = await db.productImage.findUnique({ where: { id: imageId }, select: { productId: true, isPrimary: true } });
  if (!image) return fail("That image no longer exists.");
  await db.$transaction(async (tx) => {
    await tx.productImage.delete({ where: { id: imageId } });
    if (image.isPrimary) {
      const next = await tx.productImage.findFirst({ where: { productId: image.productId }, orderBy: { sortOrder: "asc" }, select: { id: true } });
      if (next) await tx.productImage.update({ where: { id: next.id }, data: { isPrimary: true } });
    }
  });
  refreshCatalog(image.productId);
  return done("Image removed.");
}

// ───────────── Variants ─────────────

export async function saveVariantAction(productId: string, variantId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("catalog");
  const errors: Errors = {};
  const name = text(formData, "name");
  if (!name || name.length > 80) errors.name = ["Enter a variant name of up to 80 characters."];
  const sku = text(formData, "sku")?.toUpperCase() ?? "";
  if (!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(sku)) errors.sku = ["Use 2 to 40 letters, digits, dots, dashes or underscores."];
  const priceDelta = deltaField(formData, "priceDelta", errors);
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  const data = { name: name!, sku, priceDelta, sortOrder, isActive: checkbox(formData, "isActive") };
  try {
    if (variantId) {
      const changed = await db.productVariant.updateMany({ where: { id: variantId, productId }, data });
      if (changed.count !== 1) return fail("That variant no longer exists.");
    } else {
      await db.productVariant.create({ data: { ...data, productId, inventory: { create: { productId, quantity: 0, isTracked: false } } } });
    }
  } catch (error) {
    if (isUniqueViolation(error)) return invalid({ sku: ["Another variant already uses this SKU."] });
    throw error;
  }
  refreshCatalog(productId);
  return done(variantId ? "Variant saved." : "Variant added.");
}

export async function deleteVariantAction(productId: string, variantId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("catalog");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  // Carts holding this variant lose that line; past orders keep their own copy.
  await db.productVariant.deleteMany({ where: { id: variantId, productId } });
  refreshCatalog(productId);
  return done("Variant deleted.");
}

// ───────────── Customization fields ─────────────

export async function saveCustomFieldAction(productId: string, fieldId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("catalog");
  const errors: Errors = {};
  const label = text(formData, "label");
  if (!label || label.length > 80) errors.label = ["Enter a label of up to 80 characters."];
  const maxLength = intField(formData, "maxLength", errors, 1, 2000);
  const priceDelta = deltaField(formData, "priceDelta", errors);
  if (priceDelta < 0) errors.priceDelta = ["A field charge cannot be negative."];
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  const data = {
    label: label!,
    type: pick(formData, "type", FIELD_TYPES, "TEXT"),
    helpText: text(formData, "helpText"),
    isRequired: checkbox(formData, "isRequired"),
    isActive: checkbox(formData, "isActive"),
    maxLength,
    priceDelta,
    sortOrder,
  };
  if (fieldId) {
    const changed = await db.productCustomizationField.updateMany({ where: { id: fieldId, productId }, data });
    if (changed.count !== 1) return fail("That field no longer exists.");
  } else {
    await db.productCustomizationField.create({ data: { ...data, productId } });
    await db.product.update({ where: { id: productId }, data: { isCustomizable: true } });
  }
  refreshCatalog(productId);
  return done(fieldId ? "Field saved." : "Field added.");
}

export async function deleteCustomFieldAction(productId: string, fieldId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("catalog");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  await db.productCustomizationField.deleteMany({ where: { id: fieldId, productId } });
  refreshCatalog(productId);
  return done("Field deleted.");
}

export async function saveCustomOptionAction(productId: string, fieldId: string, optionId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("catalog");
  const errors: Errors = {};
  const label = text(formData, "label");
  if (!label || label.length > 80) errors.label = ["Enter a label of up to 80 characters."];
  const swatch = text(formData, "swatch");
  if (swatch && !/^#[0-9a-fA-F]{6}$/.test(swatch)) errors.swatch = ["Use a hex colour such as #3d2616."];
  const priceDelta = deltaField(formData, "priceDelta", errors);
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  const field = await db.productCustomizationField.findFirst({ where: { id: fieldId, productId }, select: { id: true } });
  if (!field) return fail("That field no longer exists.");
  const data = { label: label!, swatch, priceDelta, sortOrder, isActive: checkbox(formData, "isActive") };
  if (optionId) {
    const changed = await db.productCustomizationOption.updateMany({ where: { id: optionId, fieldId }, data });
    if (changed.count !== 1) return fail("That option no longer exists.");
  } else {
    await db.productCustomizationOption.create({ data: { ...data, fieldId } });
  }
  refreshCatalog(productId);
  return done(optionId ? "Option saved." : "Option added.");
}

export async function deleteCustomOptionAction(productId: string, optionId: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  await requireAdmin("catalog");
  await db.productCustomizationOption.deleteMany({ where: { id: optionId, field: { productId } } });
  refreshCatalog(productId);
  return done("Option deleted.");
}

// ───────────── Categories and collections ─────────────

async function optionalImage(formData: FormData) {
  const [file] = uploadedFiles(formData, "image");
  return file ? (await storeImage(file, "catalog")).url : undefined;
}

export async function saveCategoryAction(categoryId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("catalog");
  const errors: Errors = {};
  const name = text(formData, "name");
  if (!name || name.length > 80) errors.name = ["Enter a name of up to 80 characters."];
  const slug = slugify(text(formData, "slug") ?? name ?? "");
  if (!slug) errors.slug = ["Enter a URL slug."];
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  try {
    const imageUrl = await optionalImage(formData);
    const data = {
      name: name!,
      slug,
      sortOrder,
      description: text(formData, "description"),
      seoTitle: text(formData, "seoTitle"),
      seoDescription: text(formData, "seoDescription"),
      isActive: checkbox(formData, "isActive"),
      ...(imageUrl ? { imageUrl } : checkbox(formData, "removeImage") ? { imageUrl: null } : {}),
    };
    const saved = categoryId ? await db.category.update({ where: { id: categoryId }, data }) : await db.category.create({ data });
    await audit({ userId: admin.id, action: categoryId ? "category.update" : "category.create", entity: "Category", entityId: saved.id, summary: saved.name });
  } catch (error) {
    if (error instanceof UploadError) return fail(error.message);
    if (isUniqueViolation(error)) return invalid({ slug: ["Another category already uses this slug."] });
    throw error;
  }
  refreshCatalog();
  if (categoryId) redirect("/admin/categories");
  return done("Category added.");
}

export async function deleteCategoryAction(categoryId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("catalog");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  const count = await db.product.count({ where: { categoryId } });
  if (count) return fail(`Move its ${count} product${count === 1 ? "" : "s"} to another category first.`);
  await db.category.deleteMany({ where: { id: categoryId } });
  await audit({ userId: admin.id, action: "category.delete", entity: "Category", entityId: categoryId });
  refreshCatalog();
  redirect("/admin/categories");
}

export async function saveCollectionAction(collectionId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("catalog");
  const errors: Errors = {};
  const name = text(formData, "name");
  if (!name || name.length > 80) errors.name = ["Enter a name of up to 80 characters."];
  const slug = slugify(text(formData, "slug") ?? name ?? "");
  if (!slug) errors.slug = ["Enter a URL slug."];
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  try {
    const imageUrl = await optionalImage(formData);
    const data = {
      name: name!,
      slug,
      sortOrder,
      description: text(formData, "description"),
      isExclusive: checkbox(formData, "isExclusive"),
      isLimitedEdition: checkbox(formData, "isLimitedEdition"),
      isActive: checkbox(formData, "isActive"),
      ...(imageUrl ? { imageUrl } : checkbox(formData, "removeImage") ? { imageUrl: null } : {}),
    };
    const saved = collectionId ? await db.collection.update({ where: { id: collectionId }, data }) : await db.collection.create({ data });
    await audit({ userId: admin.id, action: collectionId ? "collection.update" : "collection.create", entity: "Collection", entityId: saved.id, summary: saved.name });
  } catch (error) {
    if (error instanceof UploadError) return fail(error.message);
    if (isUniqueViolation(error)) return invalid({ slug: ["Another collection already uses this slug."] });
    throw error;
  }
  refreshCatalog();
  if (collectionId) redirect("/admin/collections");
  return done("Collection added.");
}

export async function deleteCollectionAction(collectionId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("catalog");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  // Products stay; only their membership of this collection is removed.
  await db.collection.deleteMany({ where: { id: collectionId } });
  await audit({ userId: admin.id, action: "collection.delete", entity: "Collection", entityId: collectionId });
  refreshCatalog();
  redirect("/admin/collections");
}
