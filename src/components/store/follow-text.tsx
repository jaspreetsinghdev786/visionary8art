"use client";

import { useEffect, useRef } from "react";

/**
 * Headline text whose letters lean toward the cursor.
 * Mouse and trackpad only, and only when the visitor has not asked for reduced motion:
 * on touch screens and slow phones the text is ordinary still text.
 * The parent heading carries the readable text in aria-label; the letters are decorative.
 */
export function FollowText({ text, className }: { text: string; className?: string }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element || !window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;

    const letters = Array.from(element.querySelectorAll<HTMLElement>("[data-letter]"));
    // Rotating a letter about its centre does not move that centre, so one measurement per layout is enough.
    let centres: { x: number; y: number }[] = [];
    const measure = () => {
      centres = letters.map((letter) => {
        const box = letter.getBoundingClientRect();
        return { x: box.left + window.scrollX + box.width / 2, y: box.top + window.scrollY + box.height / 2 };
      });
    };
    measure();

    let frame = 0;
    let pointer: { x: number; y: number } | null = null;
    const draw = () => {
      frame = 0;
      letters.forEach((letter, index) => {
        if (!pointer) {
          letter.style.rotate = "";
          return;
        }
        const dx = pointer.x - centres[index].x;
        const dy = pointer.y - centres[index].y;
        // Full lean next to the cursor, fading to nothing 420px away.
        const reach = Math.max(0, 1 - Math.hypot(dx, dy) / 420);
        letter.style.rotate = `${(Math.max(-1, Math.min(1, dx / 160)) * 14 * reach).toFixed(2)}deg`;
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const onMove = (event: PointerEvent) => {
      pointer = { x: event.pageX, y: event.pageY };
      schedule();
    };
    const onLeave = () => {
      pointer = null;
      schedule();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", measure);
    void document.fonts.ready.then(measure);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [text]);

  return (
    <span ref={root} aria-hidden="true" className={className}>
      {text.split(" ").map((word, position, words) => (
        // Each word stays whole, so a line never breaks inside it.
        <span key={`${word}-${position}`} className="inline-block whitespace-nowrap">
          {Array.from(word).map((letter, index) => (
            <span key={index} data-letter className="inline-block transition-[rotate] duration-200 ease-out">
              {letter}
            </span>
          ))}
          {position < words.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}
