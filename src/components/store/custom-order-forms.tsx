"use client";

import Image from "next/image";
import { useActionState, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { postRequestMessageAction, submitCustomRequestAction } from "@/actions/custom-order";
import { idle } from "@/lib/action";
import { Button } from "@/components/ui/button";
import { FormMessage, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { useFormAction } from "@/components/ui/use-form-action";

type Props = {
  categories: { id: string; name: string }[];
  defaults: { name: string; email: string; phone: string };
  product: { slug: string; name: string } | null;
};

export function CustomRequestForm({ categories, defaults, product }: Props) {
  const { state, action, pending, onSubmit } = useFormAction(submitCustomRequestAction);
  const [files, setFiles] = useState<string[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);
  const more = useRef<HTMLDetailsElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok || !state.errors) return;
    // A problem in a folded field must not stay hidden.
    if (["size", "colour", "design", "occasion", "neededBy"].some((name) => state.errors?.[name])) more.current!.open = true;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setUploadError(null);
    try {
      const added: string[] = [];
      const batch = Array.from(list).slice(0, 5 - files.length);
      for (const [position, file] of batch.entries()) {
        setUploading(`Uploading photo ${position + 1} of ${batch.length}…`);
        const body = new FormData();
        body.append("file", file);
        const response = await fetch("/api/uploads", { method: "POST", body });
        const result = (await response.json()) as { url?: string; error?: string };
        if (!response.ok || !result.url) throw new Error(result.error ?? "Upload failed.");
        added.push(result.url);
      }
      setFiles((current) => [...current, ...added].slice(0, 5));
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(null);
    }
  }

  return (
    <form ref={form} action={action} onSubmit={onSubmit} className="space-y-8">
      {product ? <input type="hidden" name="productSlug" value={product.slug} /> : null}
      {/* Honeypot: hidden from people and assistive tech. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="visually-hidden" />

      <fieldset className="space-y-4">
        <legend className="mb-4 font-display text-2xl">Your details</legend>
        <TextField label="Full name" name="name" autoComplete="name" defaultValue={defaults.name} errors={state.errors?.name} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Email" name="email" type="email" autoComplete="email" spellCheck={false} defaultValue={defaults.email} errors={state.errors?.email} hint="We send your quote here." required />
          <TextField label="Phone (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={defaults.phone} errors={state.errors?.phone} />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-4 font-display text-2xl">What would you like made?</legend>
        {product ? (
          <p className="rounded-sm border border-line bg-card px-4 py-3 text-sm">
            About: <strong>{product.name}</strong>
          </p>
        ) : (
          <SelectField label="Type of piece (optional)" name="categoryId" defaultValue="" errors={state.errors?.categoryId}>
            <option value="">Not sure / something else</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
        )}
        <TextAreaField label="Describe your idea" name="description" rows={5} maxLength={4000} errors={state.errors?.description} hint="Names, wording, what it is for, where it will go. The more detail, the better the quote." required />
      </fieldset>

      <details ref={more} className="group rounded-sm border border-line bg-card">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 font-semibold [&::-webkit-details-marker]:hidden">
          <span>
            Add more details <span className="font-normal text-muted">(optional: size, colours, occasion, deadline)</span>
          </span>
          <span aria-hidden="true" className="text-xl leading-none transition-transform group-open:rotate-45">
            +
          </span>
        </summary>
        <div className="space-y-4 px-5 pb-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Size (optional)" name="size" maxLength={200} errors={state.errors?.size} hint="Approximate is fine." />
          <TextField label="Colours (optional)" name="colour" maxLength={200} errors={state.errors?.colour} />
        </div>
        <TextField label="Design or style notes (optional)" name="design" maxLength={500} errors={state.errors?.design} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Occasion (optional)" name="occasion" maxLength={200} errors={state.errors?.occasion} />
          <TextField label="Needed by (optional)" name="neededBy" type="date" errors={state.errors?.neededBy} />
        </div>
        </div>
      </details>

      <fieldset>
        <legend className="mb-4 font-display text-2xl">Reference photos</legend>
        <label htmlFor="references" className="label">
          Upload up to 5 images (optional)
        </label>
        <input
          id="references"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={Boolean(uploading) || files.length >= 5}
          onChange={(event) => {
            void upload(event.target.files);
            event.target.value = "";
          }}
          className="input file:mr-3 file:rounded-sm file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-paper"
          aria-describedby="references-status"
        />
        <p id="references-status" className="hint" role="status" aria-live="polite">
          {uploading ? uploading : uploadError ? uploadError : `JPG, PNG or WebP, up to 8 MB each. ${files.length} of 5 attached.`}
        </p>
        {files.length ? (
          <ul className="mt-3 flex flex-wrap gap-3">
            {files.map((url, index) => (
              <li key={url} className="relative size-24 overflow-hidden rounded-sm bg-bone">
                <input type="hidden" name="attachment" value={url} />
                <Image src={url} alt={`Reference photo ${index + 1}`} fill sizes="96px" className="object-cover" />
                <button
                  type="button"
                  onClick={() => setFiles((current) => current.filter((item) => item !== url))}
                  className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-ink/80 text-paper"
                  aria-label={`Remove reference photo ${index + 1}`}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </fieldset>

      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending || Boolean(uploading)}>
          {pending ? "Sending…" : "Send request"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function RequestMessageForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(postRequestMessageAction.bind(null, token), idle);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="space-y-3">
      <TextAreaField label="Message" name="body" rows={3} maxLength={2000} required />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}
