import { z } from "zod";

export const emailSchema = z.email("Enter a valid email address.").max(200).transform((value) => value.toLowerCase());

export const passwordSchema = z.string().min(10, "Use at least 10 characters.").max(200);

export const nameSchema = z.string().min(2, "Enter your name.").max(120);

export const phoneSchema = z
  .string()
  .max(30)
  .regex(/^[+()\d\s.-]{6,}$/, "Enter a valid phone number.");

/** One name field, optional postcode: works for addresses in any country. */
export const addressSchema = z.object({
  fullName: nameSchema,
  phone: phoneSchema.optional(),
  line1: z.string().min(3, "Enter the street address.").max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(2, "Enter the city.").max(120),
  region: z.string().min(2, "Enter the state, province or region.").max(120),
  postalCode: z.string().max(20).optional(),
  country: z.string().min(2, "Enter the country.").max(80),
});

export type AddressInput = z.infer<typeof addressSchema>;

/** Reads `prefix.field` entries from FormData into a plain object for addressSchema. */
export function readAddress(formData: FormData, prefix: string) {
  const out: Record<string, string | undefined> = {};
  for (const key of ["fullName", "phone", "line1", "line2", "city", "region", "postalCode", "country"]) {
    const value = formData.get(`${prefix}.${key}`);
    out[key] = typeof value === "string" && value.trim() ? value.trim() : undefined;
  }
  return out;
}

/** Only same-site paths are accepted as post-login destinations. */
export function safeNext(value: unknown, fallback = "/account") {
  return typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : fallback;
}
