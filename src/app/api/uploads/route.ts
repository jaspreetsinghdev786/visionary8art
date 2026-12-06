import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { MAX_UPLOAD_BYTES, storeImage, UploadError } from "@/lib/storage";

/** Customer reference images for personalised products and custom-order requests. */
export async function POST(request: Request) {
  // Same-origin only: a form on another site cannot use this endpoint with the visitor's browser.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }

  if (!(await rateLimit("upload", 20, 600))) {
    return NextResponse.json({ error: "Too many uploads. Please try again later." }, { status: 429 });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "That file is larger than 8 MB." }, { status: 413 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "Upload could not be read." }, { status: 400 });
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });

  try {
    const stored = await storeImage(file, "customer");
    return NextResponse.json({ url: stored.url });
  } catch (error) {
    if (error instanceof UploadError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[upload] failed", error);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
