"use client";

import { useEffect, useRef } from "react";
import { cellRevealHash01 } from "@/components/Preloader/ascii";
import { GLYPH_GLITCH_STEPS, GLYPH_GLITCH_THRESHOLD_MAX, isGlyphShown } from "@/lib/glyphGlitch";
import styles from "./AsciiBorder.module.scss";

const FONT_SIZE = 9;
/** Rows sit a little tighter than text, so the sides read as one line. */
const ROW_HEIGHT = 9;
/** From the edge of the button to the outside of the glyphs. */
const INSET = 0.5;
const LAP_MS = 1300;
/** How much of the border the bright part covers, head to tail. */
const TAIL = 0.42;
const APPEAR_MS = 240;
/** Glyphs change in steps, not on every frame: it should tick like type, and costs a third of the work. */
const STEP_MS = 42;
/** The plain border first, then what it thickens to towards the head. */
const ACROSS = ["-", "-", "=", "=", "+", "*", "#", "%", "@"];
const DOWN = ["|", "|", "|", "!", "+", "*", "#", "%", "@"];
const CORNER = ["+", "+", "+", "+", "+", "*", "#", "%", "@"];
const INSIDE = [":", ":", "-", "=", "+", "*", "#", "%", "@"];

type Cell = {
  x: number;
  y: number;
  ramp: string[];
  /** How far round the border, clockwise from the top left. */
  at: number;
  /** How far from the middle of the top edge to the middle of the bottom one, either way round. */
  fromTop: number;
  /** How far from the left. */
  across: number;
  edge: boolean;
  threshold: number;
};

/** One ring of cells, clockwise from the top left, and after it whatever is inside. All distances are 0 to 1. */
function buttonCells(width: number, height: number, glyphWidth: number): Cell[] {
  const columns = Math.max(2, Math.floor((width - INSET * 2) / glyphWidth));
  const rows = Math.max(2, Math.floor((height - INSET * 2) / ROW_HEIGHT));
  const stepX = (width - INSET * 2 - glyphWidth) / (columns - 1);
  const stepY = (height - INSET * 2 - ROW_HEIGHT) / (rows - 1);
  const across = stepX * (columns - 1);
  const down = stepY * (rows - 1);
  const around = 2 * (across + down);
  const cells: Cell[] = [];
  const add = (column: number, row: number, distance: number) => {
    const corner = (column === 0 || column === columns - 1) && (row === 0 || row === rows - 1);
    const at = distance / around;
    const fromMiddle = Math.abs(at - across / 2 / around);
    cells.push({
      x: INSET + glyphWidth / 2 + column * stepX,
      y: INSET + ROW_HEIGHT / 2 + row * stepY,
      ramp: corner ? CORNER : row === 0 || row === rows - 1 ? ACROSS : DOWN,
      at,
      fromTop: Math.min(fromMiddle, 1 - fromMiddle) * 2,
      across: column / (columns - 1),
      edge: column === 0 || column === columns - 1 || row === 0 || row === rows - 1,
      threshold: cellRevealHash01(cells.length, 41) * GLYPH_GLITCH_THRESHOLD_MAX,
    });
  };
  for (let column = 0; column < columns; column++) add(column, 0, column * stepX);
  for (let row = 1; row < rows; row++) add(columns - 1, row, across + row * stepY);
  for (let column = columns - 2; column >= 0; column--) add(column, rows - 1, across + down + (columns - 1 - column) * stepX);
  for (let row = rows - 2; row > 0; row--) add(0, row, 2 * across + down + (rows - 1 - row) * stepY);
  for (let row = 1; row < rows - 1; row++) for (let column = 1; column < columns - 1; column++) add(column, row, 0);
  return cells;
}

/** What a glyph looks like at one moment: how far up its ramp, how strong, and in which ink. */
type Look = { level: number; alpha: number; hot?: boolean };
type Variant = {
  /** The whole button instead of its edge. */
  filled?: boolean;
  /** `null` leaves the cell empty. */
  look: (cell: Cell, index: number, elapsed: number) => Look | null;
};

const PLAIN: Look = { level: 0, alpha: 0.6 };
const TOP = ACROSS.length - 1;

/** A glyph that lies `behind` (0 to 1 of the border) the head of something passing. */
function trailing(behind: number, tail: number): Look {
  const heat = Math.max(0, 1 - behind / tail);
  const level = Math.round(heat * heat * TOP);
  return heat > 0.3 ? { level, alpha: 0.7 + heat * 0.3, hot: true } : { level, alpha: 0.6 + heat * 0.4 };
}

/** To be tried on preview deployments, see `ProjectLookPicker`. `run` is what everyone else gets. */
const VARIANTS: Record<string, Variant> = {
  /* A dense red stretch runs round the border. */
  run: { look: (cell, _index, elapsed) => trailing(((elapsed / LAP_MS) % 1 - cell.at + 1) % 1, TAIL) },

  /* The border is typed out, then deleted from where it began. */
  type: {
    look: (cell, _index, elapsed) => {
      const pass = (elapsed / 900) % 2;
      const at = pass % 1;
      const typing = pass < 1;
      if (Math.abs(cell.at - at) < 0.012) return { level: TOP - 1, alpha: 1, hot: true };
      return cell.at < at === typing ? { level: 2, alpha: 0.75 } : null;
    },
  },

  /* Short dashes on the march, every other one led by a red glyph. */
  ants: {
    look: (_cell, index, elapsed) => {
      const place = (((index - Math.floor(elapsed / (STEP_MS * 2))) % 12) + 12) % 12;
      if (place % 6 > 3) return null;
      return place === 3 ? { level: 5, alpha: 1, hot: true } : { level: 2, alpha: 0.75 };
    },
  },

  /* Two heads part at the top, meet at the bottom and go back. */
  meet: {
    look: (cell, _index, elapsed) => {
      const pass = (elapsed / 760) % 2;
      const down = pass < 1;
      const eased = 0.5 - Math.cos((pass % 1) * Math.PI) / 2;
      const head = down ? eased : 1 - eased;
      const from = cell.fromTop;
      const behind = down ? head - from : from - head;
      return behind < 0 ? PLAIN : trailing(behind, 0.5);
    },
  },

  /* A bad signal: glyphs flicker, a few of them red. */
  static: {
    look: (_cell, index, elapsed) => {
      const beat = Math.floor(elapsed / (STEP_MS * 2));
      const noise = cellRevealHash01(index, beat);
      if (noise > 0.93) return { level: TOP - (beat % 3), alpha: 1, hot: true };
      return { level: Math.floor(noise * 7), alpha: 0.35 + noise * 0.5 };
    },
  },

  /* The button fills up with type and empties again, in the direction one reads. */
  fill: {
    filled: true,
    look: (cell, _index, elapsed) => {
      const pass = (elapsed / 950) % 2;
      const front = (pass % 1) * 1.35 - 0.1;
      const lag = front - cell.across - cell.threshold * 0.25;
      if (lag > 0 && lag < 0.09) return { level: 5 + (cell.edge ? 2 : 0), alpha: cell.edge ? 1 : 0.6, hot: true };
      const full = lag > 0 === pass < 1;
      if (cell.edge) return full ? { level: 3, alpha: 0.8 } : PLAIN;
      return full ? { level: 0, alpha: 0.2 } : null;
    },
  },
};

const currentVariant = () => VARIANTS[document.documentElement.dataset.tryloading ?? ""] ?? VARIANTS.run;

/**
 * A border typed out in glyphs that keeps moving: the button is waiting for something. Render it inside a
 * positioned button only while that lasts. Says nothing to assistive tech; whoever renders it announces the
 * wait.
 */
export function AsciiBorder() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const computed = window.getComputedStyle(canvas);
    const ink = computed.color;
    const signal = computed.getPropertyValue("--signal-color").trim() || ink;
    const font = `500 ${FONT_SIZE}px ${computed.getPropertyValue("--font-mono-stack").trim() || "monospace"}`;
    let width = 0;
    let height = 0;
    let cells: Cell[] = [];

    /* Sizing a canvas also clears its context, so all of that is set again. */
    const measure = () => {
      width = canvas.offsetWidth;
      height = canvas.offsetHeight;
      const ratio = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.scale(ratio, ratio);
      context.font = font;
      context.textAlign = "center";
      context.textBaseline = "middle";
      const glyphWidth = context.measureText("M").width || FONT_SIZE * 0.6;
      const box = canvas.getBoundingClientRect();
      /* Nothing is typed over the words of the button. */
      const words = [...(canvas.parentElement?.querySelectorAll("span") ?? [])]
        .filter((word) => word.textContent)
        .map((word) => word.getBoundingClientRect());
      const overWord = ({ x, y, edge }: Cell) =>
        !edge &&
        words.some(
          (word) =>
            x > word.left - box.left - glyphWidth &&
            x < word.right - box.left + glyphWidth &&
            y > word.top - box.top - 2 &&
            y < word.bottom - box.top + 2,
        );
      cells = width && height ? buttonCells(width, height, glyphWidth).filter((cell) => !overWord(cell)) : [];
    };

    /* Strong enough to read while the page behind it dims for the wait. */
    const draw = (elapsed: number, moving: boolean) => {
      const variant = currentVariant();
      const appeared = moving ? Math.round(Math.min(1, elapsed / APPEAR_MS) * GLYPH_GLITCH_STEPS) / GLYPH_GLITCH_STEPS : 1;
      context.clearRect(0, 0, width, height);
      cells.forEach((cell, index) => {
        if (!cell.edge && !(moving && variant.filled)) return;
        if (!isGlyphShown(appeared, cell.threshold, index & 1)) return;
        const look = moving ? variant.look(cell, index, elapsed) : PLAIN;
        if (!look) return;
        context.fillStyle = look.hot ? signal : ink;
        context.globalAlpha = look.alpha;
        context.fillText(cell.edge ? cell.ramp[look.level] : INSIDE[look.level], cell.x, cell.y);
      });
    };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let started = 0;
    let drawn = -1;
    const tick = (now: number) => {
      started ||= now;
      const step = Math.floor((now - started) / STEP_MS);
      if (step !== drawn) {
        drawn = step;
        draw(step * STEP_MS, true);
      }
      frame = window.requestAnimationFrame(tick);
    };

    measure();
    if (still) draw(0, false);
    else frame = window.requestAnimationFrame(tick);

    const resizeObserver = new ResizeObserver(() => {
      if (canvas.offsetWidth === width && canvas.offsetHeight === height) return;
      measure();
      draw(Math.max(0, drawn) * STEP_MS, !still);
    });
    resizeObserver.observe(canvas);

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.border} aria-hidden="true" />;
}
