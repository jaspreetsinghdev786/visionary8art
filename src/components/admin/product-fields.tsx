import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { dateInput } from "@/lib/admin";
import { moneyInput } from "@/lib/utils";
import type { Product } from "@/generated/prisma/client";

type Props = {
  product?: Product & { collections: { collectionId: string }[] };
  categories: { id: string; name: string }[];
  collections: { id: string; name: string }[];
  currency: string;
};

const legend = "mb-3 font-sans text-base font-semibold";
const group = "space-y-4 border-t border-line pt-6 first:border-t-0 first:pt-0";

/** Fields of the product form. Rendered inside AdminForm on the "new" and "edit" pages. */
export function ProductFields({ product, categories, collections, currency }: Props) {
  const specs = Array.isArray(product?.specifications)
    ? (product.specifications as { label?: string; value?: string }[]).map((row) => `${row.label ?? ""}: ${row.value ?? ""}`).join("\n")
    : "";
  const inCollection = new Set(product?.collections.map((link) => link.collectionId));
  const deposit = product?.preorderDepositType === "FIXED" ? moneyInput(product.preorderDepositValue) : (product?.preorderDepositValue ?? "");

  return (
    <div className="space-y-6">
      <fieldset className={group}>
        <legend className={legend}>Basics</legend>
        <TextField label="Name" name="name" defaultValue={product?.name} maxLength={160} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="URL slug" name="slug" defaultValue={product?.slug} hint="Leave blank to build it from the name." spellCheck={false} />
          <TextField label="SKU" name="sku" defaultValue={product?.sku} spellCheck={false} autoCapitalize="characters" required />
        </div>
        <TextField label="Short description" name="shortDescription" defaultValue={product?.shortDescription ?? ""} maxLength={200} hint="One line shown on cards and under the title." />
        <TextAreaField label="Description" name="description" defaultValue={product?.description ?? ""} rows={6} hint="Leave a blank line between paragraphs." />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Status" name="status" defaultValue={product?.status ?? "DRAFT"} hint="Only published products appear in the shop.">
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </SelectField>
          <SelectField label="Category" name="categoryId" defaultValue={product?.categoryId ?? ""}>
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
        </div>
      </fieldset>

      <fieldset className={group}>
        <legend className={legend}>Price ({currency})</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Regular price" name="price" defaultValue={moneyInput(product?.price)} inputMode="decimal" hint="Leave blank to show “Price on request” and send shoppers to the quote form." />
          <TextField label="Sale price" name="salePrice" defaultValue={moneyInput(product?.salePrice)} inputMode="decimal" hint="Optional. Must be lower than the regular price." />
        </div>
      </fieldset>

      <fieldset className={group}>
        <legend className={legend}>Where it appears</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <CheckboxField label="Featured on the home page" name="isFeatured" defaultChecked={product?.isFeatured} />
          <CheckboxField label="Premium collection" name="isPremium" defaultChecked={product?.isPremium} />
          <CheckboxField label="Limited edition" name="isLimitedEdition" defaultChecked={product?.isLimitedEdition} />
          <CheckboxField label="Customizable (shown on the Customized page)" name="isCustomizable" defaultChecked={product?.isCustomizable} />
          <CheckboxField label="Gift packaging can be added" name="giftWrapAvailable" defaultChecked={product?.giftWrapAvailable} hint="Also needs gift packaging switched on in Settings." />
        </div>
        <TextField label="Edition size" name="editionSize" type="number" min={1} defaultValue={product?.editionSize ?? ""} wrapperClassName="max-w-xs" hint="Total pieces that will ever be made, for limited editions." />
        {collections.length ? (
          <fieldset>
            <legend className="label">Collections</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {collections.map((collection) => (
                <label key={collection.id} className="flex items-center gap-2.5 text-sm font-medium text-ink-soft">
                  <input type="checkbox" name="collectionIds" value={collection.id} defaultChecked={inCollection.has(collection.id)} />
                  {collection.name}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
      </fieldset>

      <fieldset className={group}>
        <legend className={legend}>Verified product facts</legend>
        <p className="hint !mt-0">Shown to shoppers exactly as written. Fill in only what you have confirmed; empty fields are hidden.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Materials" name="materials" defaultValue={product?.materials ?? ""} />
          <TextField label="Dimensions" name="dimensions" defaultValue={product?.dimensions ?? ""} />
          <TextField label="Finishing" name="finishing" defaultValue={product?.finishing ?? ""} />
          <TextField label="Certifications" name="certifications" defaultValue={product?.certifications ?? ""} hint="Only certifications you hold documents for." />
        </div>
        <TextAreaField label="Care instructions" name="careInstructions" defaultValue={product?.careInstructions ?? ""} rows={3} />
        <TextAreaField label="Other specifications" name="specifications" defaultValue={specs} rows={4} hint="One per line, as “Label: value”. For example “Weight: 1.2 kg”." />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Shortest lead time (working days)" name="leadTimeMinDays" type="number" min={0} max={365} defaultValue={product?.leadTimeMinDays ?? ""} />
          <TextField label="Longest lead time (working days)" name="leadTimeMaxDays" type="number" min={0} max={365} defaultValue={product?.leadTimeMaxDays ?? ""} />
        </div>
      </fieldset>

      <fieldset className={group}>
        <legend className={legend}>Pre-order</legend>
        <CheckboxField label="Sell this product as a pre-order" name="preorderEnabled" defaultChecked={product?.preorderEnabled} hint="The shop then shows it as a pre-order with its expected date, never as in stock." />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Expected availability date" name="preorderAvailableAt" type="date" defaultValue={dateInput(product?.preorderAvailableAt)} />
          <TextField label="Pre-order price" name="preorderPrice" defaultValue={moneyInput(product?.preorderPrice)} inputMode="decimal" hint="Optional. Otherwise the normal price is used." />
          <SelectField label="Payment at checkout" name="preorderDepositType" defaultValue={product?.preorderDepositType ?? "FULL"}>
            <option value="FULL">Full payment</option>
            <option value="PERCENT">Deposit: percentage of the price</option>
            <option value="FIXED">Deposit: fixed amount per item</option>
          </SelectField>
          <TextField label="Deposit value" name="preorderDepositValue" defaultValue={deposit} inputMode="decimal" hint="A percentage (1 to 100) or an amount, to match the choice on the left." />
          <TextField label="Maximum pre-order quantity" name="preorderMaxQuantity" type="number" min={1} defaultValue={product?.preorderMaxQuantity ?? ""} hint={product ? `${product.preorderCount} reserved so far. Blank means no limit.` : "Blank means no limit."} />
        </div>
      </fieldset>

      <fieldset className={group}>
        <legend className={legend}>Search engines</legend>
        <TextField label="SEO title" name="seoTitle" defaultValue={product?.seoTitle ?? ""} maxLength={70} hint="Defaults to the product name." />
        <TextAreaField label="SEO description" name="seoDescription" defaultValue={product?.seoDescription ?? ""} rows={2} maxLength={170} />
      </fieldset>
    </div>
  );
}
