"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type GalleryImage = { url: string; thumbUrl: string | null; alt: string; width: number | null; height: number | null; blurDataUrl: string | null };

/**
 * Product photos in a native scroll-snap row: swipe on touch screens, thumbnails everywhere.
 * The thumbnails and the counter follow the scroll position, so both ways of moving stay in step.
 */
export function Gallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  if (!images.length) {
    return <div className="grid aspect-[4/5] place-items-center rounded-sm bg-bone text-muted">No photo yet</div>;
  }

  function show(position: number) {
    const row = track.current;
    if (!row) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({ left: position * row.clientWidth, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      {images.length > 1 ? (
        <ul className="flex gap-2.5 overflow-x-auto p-0.5 md:w-20 md:flex-col md:overflow-visible" aria-label={`${name} photos`}>
          {images.map((image, position) => (
            <li key={image.url} className="shrink-0">
              <button
                type="button"
                onClick={() => show(position)}
                aria-label={`Show photo ${position + 1} of ${images.length}`}
                aria-current={position === index ? "true" : undefined}
                className={cn(
                  "relative block size-18 overflow-hidden rounded-sm bg-bone ring-1 ring-line transition md:size-20",
                  position === index ? "ring-2 ring-leaf" : "opacity-75 hover:opacity-100",
                )}
              >
                <Image src={image.thumbUrl ?? image.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="relative flex-1">
        <div
          ref={track}
          onScroll={(event) => setIndex(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
          className="shimmer flex aspect-[4/5] snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-sm bg-bone [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((image, position) => (
            <div key={image.url} className="relative h-full w-full shrink-0 snap-center">
              <Image
                src={image.url}
                alt={image.alt}
                fill
                // The first photo is the page's LCP element.
                preload={position === 0}
                quality={85}
                sizes="(min-width: 1024px) 46vw, 100vw"
                placeholder={image.blurDataUrl ? "blur" : "empty"}
                blurDataURL={image.blurDataUrl ?? undefined}
                className="object-cover"
              />
            </div>
          ))}
        </div>
        {images.length > 1 ? (
          <p className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-ink/75 px-2.5 py-1 text-xs font-semibold tabular-nums text-paper md:hidden" aria-hidden="true">
            {index + 1} / {images.length}
          </p>
        ) : null}
      </div>
    </div>
  );
}
