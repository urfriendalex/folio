type MeasureContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

let measureCtx: MeasureContext | null = null;

function getMeasureContext(): MeasureContext {
  if (measureCtx !== null) {
    return measureCtx;
  }
  if (typeof OffscreenCanvas !== "undefined") {
    measureCtx = new OffscreenCanvas(1, 1).getContext("2d");
  } else if (typeof document !== "undefined") {
    measureCtx = document.createElement("canvas").getContext("2d");
  }
  if (!measureCtx) {
    throw new Error("Canvas 2D context required for text measurement");
  }
  return measureCtx;
}

const graphemeSegmenter =
  typeof Intl !== "undefined"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

function splitGraphemes(s: string): string[] {
  if (graphemeSegmenter) {
    return [...graphemeSegmenter.segment(s)].map((seg) => seg.segment);
  }
  return [...s];
}

/** The computed styles that decide how wide a run of text renders. */
export type TextMeasureStyle = {
  font: string;
  letterSpacingPx?: number;
  textTransform?: string;
};

function applyTextTransform(s: string, textTransform: string | undefined): string {
  if (textTransform === "uppercase") {
    return s.toUpperCase();
  }
  if (textTransform === "lowercase") {
    return s.toLowerCase();
  }
  return s;
}

/**
 * Canvas `measureText` knows nothing about CSS `text-transform` or `letter-spacing`, so reproduce both here:
 * measure the glyphs that get painted, then add the tracking browsers put after every character, the last included.
 *
 * Browsers also drop ligatures (Geist joins `ff` and `tt`) from tracked text. `optimizeSpeed` does that on canvas,
 * and explicit kerning keeps the pairs it would otherwise drop too. Canvas `letterSpacing` is no substitute: WebKit
 * keeps the ligatures and then counts each one as a single character.
 */
function createTextMeasure({
  font,
  letterSpacingPx = 0,
  textTransform,
}: TextMeasureStyle): (s: string) => number {
  const ctx = getMeasureContext();
  const tracked = letterSpacingPx !== 0;
  ctx.font = font;
  ctx.textRendering = tracked ? "optimizeSpeed" : "auto";
  ctx.fontKerning = tracked ? "normal" : "auto";

  return (s) => {
    const painted = applyTextTransform(s, textTransform);
    const width = ctx.measureText(painted).width;
    return tracked ? width + splitGraphemes(painted).length * letterSpacingPx : width;
  };
}

/**
 * When a single token is wider than the line, break into grapheme chunks as a last resort
 * (URLs, long hashes). Normal words like "React" stay on one line via {@link wrapParagraph}.
 */
function breakOversizedWord(
  word: string,
  maxWidthPx: number,
  measure: (s: string) => number,
): string[] {
  const out: string[] = [];
  let line = "";
  for (const g of splitGraphemes(word)) {
    const candidate = line + g;
    if (line.length === 0) {
      if (measure(g) <= maxWidthPx) {
        line = g;
      } else {
        out.push(g);
      }
      continue;
    }
    if (measure(candidate) <= maxWidthPx) {
      line = candidate;
    } else {
      out.push(line);
      line = g;
    }
  }
  if (line.length > 0) {
    out.push(line);
  }
  return out;
}

function wrapParagraph(
  paragraph: string,
  maxWidthPx: number,
  measure: (s: string) => number,
  firstLineMaxWidthPx = maxWidthPx,
): string[] {
  if (!paragraph) {
    return [];
  }
  const trimmed = paragraph.trim();
  if (!trimmed) {
    return paragraph.length > 0 ? [paragraph] : [];
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const sep = currentLine.length > 0 ? " " : "";
    const candidate = currentLine + sep + word;
    const lineWidth = lines.length === 0 ? firstLineMaxWidthPx : maxWidthPx;

    if (measure(candidate) <= lineWidth) {
      currentLine = candidate;
      continue;
    }

    if (currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = "";
    }

    if (measure(word) <= maxWidthPx) {
      currentLine = word;
    } else {
      lines.push(...breakOversizedWord(word, maxWidthPx, measure));
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [""];
}

/**
 * Greedy word-wrap using canvas metrics — only breaks **between** words, except when one word
 * is wider than the line (then grapheme fallback). Avoids mid-word splits like `R` / `eact` that
 * Pretext can produce at narrow widths.
 */
export function layoutLinesWordWrap(
  text: string,
  maxWidthPx: number,
  style: TextMeasureStyle,
  whiteSpace: "normal" | "pre-wrap",
  firstLineIndentPx = 0,
): string[] {
  const measure = createTextMeasure(style);
  const firstLineMaxWidthPx = Math.max(1, maxWidthPx - Math.max(0, firstLineIndentPx));

  if (whiteSpace === "normal") {
    const collapsed = text.replace(/\s+/g, " ").trim();
    if (!collapsed) {
      return [""];
    }
    return wrapParagraph(collapsed, maxWidthPx, measure, firstLineMaxWidthPx);
  }

  const parts = text.split("\n");
  const out: string[] = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (part === "") {
      out.push("");
      continue;
    }
    const wrapped = wrapParagraph(
      part,
      maxWidthPx,
      measure,
      out.length === 0 ? firstLineMaxWidthPx : maxWidthPx,
    );
    if (wrapped.length === 0) {
      out.push("");
    } else {
      out.push(...wrapped);
    }
  }

  return out.length > 0 ? out : [""];
}
