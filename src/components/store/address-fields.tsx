import { TextField } from "@/components/ui/field";

export type AddressValues = Partial<Record<"fullName" | "phone" | "line1" | "line2" | "city" | "region" | "postalCode" | "country", string | null>>;

type Props = {
  /** Field-name prefix, e.g. "shipping" gives "shipping.line1". */
  prefix: string;
  /** Autofill section, so browsers fill delivery and billing addresses separately. */
  section: "shipping" | "billing";
  defaults?: AddressValues;
  errors?: Record<string, string[]>;
  disabled?: boolean;
};

/** One address, in the order people write it. Single name field; postcode optional. */
export function AddressFields({ prefix, section, defaults, errors, disabled }: Props) {
  const name = (key: string) => `${prefix}.${key}`;
  const auto = (token: string) => `${section} ${token}`;
  const required = !disabled;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField label="Full name" name={name("fullName")} autoComplete={auto("name")} defaultValue={defaults?.fullName ?? ""} errors={errors?.[name("fullName")]} required={required} disabled={disabled} wrapperClassName="sm:col-span-2" />
      <TextField label="Street address" name={name("line1")} autoComplete={auto("address-line1")} defaultValue={defaults?.line1 ?? ""} errors={errors?.[name("line1")]} required={required} disabled={disabled} wrapperClassName="sm:col-span-2" />
      <TextField label="Apartment, suite, landmark (optional)" name={name("line2")} autoComplete={auto("address-line2")} defaultValue={defaults?.line2 ?? ""} errors={errors?.[name("line2")]} disabled={disabled} wrapperClassName="sm:col-span-2" />
      <TextField label="City" name={name("city")} autoComplete={auto("address-level2")} defaultValue={defaults?.city ?? ""} errors={errors?.[name("city")]} required={required} disabled={disabled} />
      <TextField label="State / province / region" name={name("region")} autoComplete={auto("address-level1")} defaultValue={defaults?.region ?? ""} errors={errors?.[name("region")]} required={required} disabled={disabled} />
      <TextField label="Postal code (optional)" name={name("postalCode")} autoComplete={auto("postal-code")} defaultValue={defaults?.postalCode ?? ""} errors={errors?.[name("postalCode")]} disabled={disabled} />
      <TextField label="Country" name={name("country")} autoComplete={auto("country-name")} defaultValue={defaults?.country ?? ""} errors={errors?.[name("country")]} required={required} disabled={disabled} />
      <TextField label="Phone (optional)" name={name("phone")} type="tel" autoComplete={auto("tel")} defaultValue={defaults?.phone ?? ""} errors={errors?.[name("phone")]} hint="Only used if there is a question about delivery." disabled={disabled} wrapperClassName="sm:col-span-2" />
    </div>
  );
}
