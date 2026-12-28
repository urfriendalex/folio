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

type Cell = { x: number; y: number; ramp: string[]; at: number; threshold: number };

/** One ring of cells, clockwise from the top left. `at` is how far round each one is, 0 to 1. */
function ringCells(width: number, height: number, glyphWidth: number): Cell[] {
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
    cells.push({
      x: INSET + glyphWidth / 2 + column * stepX,
      y: INSET + ROW_HEIGHT / 2 + row * stepY,
      ramp: corner ? CORNER : row === 0 || row === rows - 1 ? ACROSS : DOWN,
      at: distance / around,
      threshold: cellRevealHash01(cells.length, 41) * GLYPH_GLITCH_THRESHOLD_MAX,
    });
  };
  for (let column = 0; column < columns; column++) add(column, 0, column * stepX);
  for (let row = 1; row < rows; row++) add(columns - 1, row, across + row * stepY);
  for (let column = columns - 2; column >= 0; column--) add(column, rows - 1, across + down + (columns - 1 - column) * stepX);
  for (let row = rows - 2; row > 0; row--) add(0, row, 2 * across + down + (rows - 1 - row) * stepY);
  return cells;
}

/**
 * A border typed out in glyphs, with a denser red stretch running round it: the button is waiting for
 * something. Render it inside a positioned button only while that lasts. Says nothing to assistive tech;
 * whoever renders it announces the wait.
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
      cells = width && height ? ringCells(width, height, context.measureText("M").width || FONT_SIZE * 0.6) : [];
    };

    /* Strong enough to read while the page behind it dims for the wait. */
    const draw = (elapsed: number, moving: boolean) => {
      const head = (elapsed / LAP_MS) % 1;
      const appeared = moving ? Math.round(Math.min(1, elapsed / APPEAR_MS) * GLYPH_GLITCH_STEPS) / GLYPH_GLITCH_STEPS : 1;
      context.clearRect(0, 0, width, height);
      cells.forEach((cell, index) => {
        if (!isGlyphShown(appeared, cell.threshold, index & 1)) return;
        const behind = (head - cell.at + 1) % 1;
        const heat = moving ? Math.max(0, 1 - behind / TAIL) : 0;
        const level = Math.round(heat * heat * (cell.ramp.length - 1));
        context.fillStyle = heat > 0.3 ? signal : ink;
        context.globalAlpha = heat > 0.3 ? 0.7 + heat * 0.3 : 0.6 + heat * 0.4;
        context.fillText(cell.ramp[level], cell.x, cell.y);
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
