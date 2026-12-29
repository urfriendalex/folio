"use client";

import { lockInternalHyphenWrapping } from "@/lib/lockInternalHyphenWrapping";
import { layoutLinesWordWrap } from "@/lib/wordWrapLines";
import { useLayoutEffect, useState, type RefObject } from "react";

export type PretextLinesWhiteSpace = "normal" | "pre-wrap";

export type UsePretextLinesOptions = {
  /** Keep browser-native wrapping on matching layouts so hydration cannot replace SSR line breaks. */
  preserveNaturalWrappingMedia?: string;
};

function fallbackLines(text: string): string[] {
  return text.split("\n");
}

/**
 * Layout widths snap to 1/64px, and canvas and layout round text differently by about as much. Holding this back
 * keeps a line that fits by a hair from wrapping once it is rendered.
 */
const SUBPIXEL_SLACK_PX = 0.05;

/**
 * Content-box width available for text (excludes horizontal padding and borders). Read from the computed style
 * because `clientWidth` rounds to whole pixels, which can promise a line up to half a pixel it does not have.
 */
function contentWidthPx(el: HTMLElement, cs: CSSStyleDeclaration): number {
  const px = (value: string) => parseFloat(value) || 0;
  const paddingInline = px(cs.paddingLeft) + px(cs.paddingRight);

  /* `clientWidth` is 0 while hidden; a computed width without `px` (`auto`, `100%`) has no layout box behind it. */
  if (el.clientWidth === 0 || !cs.width.endsWith("px")) {
    return el.clientWidth - paddingInline;
  }

  const width = px(cs.width);
  return cs.boxSizing === "border-box"
    ? width - paddingInline - px(cs.borderLeftWidth) - px(cs.borderRightWidth)
    : width;
}

function letterSpacingPx(cs: CSSStyleDeclaration): number {
  if (cs.letterSpacing === "normal") {
    return 0;
  }
  const px = parseFloat(cs.letterSpacing);
  return Number.isFinite(px) ? px : 0;
}

function textIndentPx(cs: CSSStyleDeclaration): number {
  const px = parseFloat(cs.textIndent);
  return Number.isFinite(px) ? px : 0;
}

/**
 * Width-aware line breaks for reveal animations: canvas `measureText` + greedy wrap **between words**
 * only (no mid-word splits like `R` / `eact`). Hyphen locking runs via {@link lockInternalHyphenWrapping}.
 * Resize re-runs layout only.
 */
export function usePretextLines(
  text: string,
  containerRef: RefObject<HTMLElement | null>,
  whiteSpace: PretextLinesWhiteSpace = "pre-wrap",
  enabled = true,
  { preserveNaturalWrappingMedia }: UsePretextLinesOptions = {},
): string[] {
  const normalizedText = lockInternalHyphenWrapping(text);
  const [lines, setLines] = useState<string[]>(() => fallbackLines(normalizedText));

  useLayoutEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const el = containerRef.current;
    if (!el) {
      return undefined;
    }

    const preserveNaturalWrapping = preserveNaturalWrappingMedia
      ? window.matchMedia(preserveNaturalWrappingMedia)
      : null;
    const commitLines = (nextLines: string[]) =>
      setLines((currentLines) =>
        currentLines.length === nextLines.length &&
        currentLines.every((line, index) => line === nextLines[index])
          ? currentLines
          : nextLines,
      );

    const update = () => {
      if (preserveNaturalWrapping?.matches) {
        commitLines(fallbackLines(normalizedText));
        return;
      }

      const cs = getComputedStyle(el);
      const font = cs.font;
      const width = contentWidthPx(el, cs) - SUBPIXEL_SLACK_PX;

      /* Hidden (e.g. a closed, `display:none` overlay): keep the last measured lines. Collapsing to fallback
         lines here makes the next show re-wrap and re-key every token mid-reveal, so they snap in. */
      if (width <= 1) {
        return;
      }

      if (!font) {
        commitLines(fallbackLines(normalizedText));
        return;
      }

      commitLines(
        layoutLinesWordWrap(
          normalizedText,
          width,
          { font, letterSpacingPx: letterSpacingPx(cs), textTransform: cs.textTransform },
          whiteSpace,
          textIndentPx(cs),
        ),
      );
    };

    update();

    const ro = new ResizeObserver(update);
    ro.observe(el);
    preserveNaturalWrapping?.addEventListener("change", update);
    return () => {
      ro.disconnect();
      preserveNaturalWrapping?.removeEventListener("change", update);
    };
  }, [normalizedText, whiteSpace, enabled, containerRef, preserveNaturalWrappingMedia]);

  useLayoutEffect(() => {
    if (enabled) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      setLines(fallbackLines(normalizedText));
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [enabled, normalizedText]);

  return lines;
}
