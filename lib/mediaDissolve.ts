/**
 * How pictures arrive, everywhere on the site.
 *
 * - A picture that has loaded by the time it can be seen is simply there. Scrolling never waits for an effect.
 * - One that is still loading is a wash of its own colours, and comes in through them cell by cell.
 *
 * So the cells are there for a wait, not for a first look. The one place that has them without a wait is a
 * project opening: what is on its first screen rises and comes in that way, once (`lib/gallery/stage.ts`).
 *
 * WebGL scenes turn the cells on the GPU (`DISSOLVE_GLSL`: the project gallery and the archive). For a picture
 * on the page `dissolveTone` does the same with a canvas of one pixel per cell, on top until the last has gone.
 */

/** Cells across a picture. They are square, so its shape says how many there are from top to bottom. */
export const DISSOLVE_COLUMNS = 24;
/** How long it takes, when somebody was looking at what stood in for the picture. */
export const DISSOLVE_MS = 300;
/** Name of the animation that keeps the time, for whoever has to wait for the end. */
export const DISSOLVE_ANIMATION = "media-dissolve";

/** Tones are 4×4 pictures (`content/projects/media-tones.ts`). */
const TONE_SIZE = 4;
/** How long a single cell takes, as the share of the whole on either side of its turn. */
const CELL_SOFTNESS = 0.2;
/** Fainter than this, as what it lies in fades in, nobody has seen the colours yet. */
const VISIBLE_OPACITY = 0.2;

/** `cellTurn(uv, ratio, progress)`: how far the cell at `uv` has turned. `ratio` is height by width. */
export const DISSOLVE_GLSL = `
float cellTurn(vec2 uv, float ratio, float progress) {
  vec2 cell = floor(uv * ${DISSOLVE_COLUMNS}.0 * vec2(1.0, ratio));
  float turn = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  float at = progress * ${(1 + 2 * CELL_SOFTNESS).toFixed(1)} - ${CELL_SOFTNESS.toFixed(1)};
  return smoothstep(turn - ${CELL_SOFTNESS.toFixed(1)}, turn + ${CELL_SOFTNESS.toFixed(1)}, at);
}
`;

const tonePixels = new Map<string, Uint8ClampedArray>();

/** Reads the colours of a tone, so that `dissolveTone` can start with the very next frame. */
export async function prepareDissolve(tone: string | undefined) {
  if (!tone || tonePixels.has(tone)) return;
  const image = new Image();
  image.src = tone;
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = TONE_SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    context.drawImage(image, 0, 0);
    tonePixels.set(tone, context.getImageData(0, 0, TONE_SIZE, TONE_SIZE).data);
  } catch {
    // Without its colours the picture is simply there.
  }
}

function hash(x: number, y: number) {
  const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function smoothstep(from: number, to: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** The tone as it looks stretched over the whole picture, read in the middle of every cell. */
function cellColours(pixels: Uint8ClampedArray, columns: number, rows: number) {
  const cells = new ImageData(columns, rows);
  const place = (index: number, count: number) => {
    const at = Math.min(TONE_SIZE - 1, Math.max(0, ((index + 0.5) / count) * TONE_SIZE - 0.5));
    const low = Math.floor(at);
    return { low, high: Math.min(TONE_SIZE - 1, low + 1), share: at - low };
  };
  for (let row = 0; row < rows; row += 1) {
    const y = place(row, rows);
    for (let column = 0; column < columns; column += 1) {
      const x = place(column, columns);
      for (let channel = 0; channel < 3; channel += 1) {
        const read = (px: number, py: number) => pixels[(py * TONE_SIZE + px) * 4 + channel];
        const above = read(x.low, y.low) * (1 - x.share) + read(x.high, y.low) * x.share;
        const below = read(x.low, y.high) * (1 - x.share) + read(x.high, y.high) * x.share;
        cells.data[(row * columns + column) * 4 + channel] = above * (1 - y.share) + below * y.share;
      }
    }
  }
  return cells;
}

function effectiveOpacity(element: HTMLElement) {
  let opacity = 1;
  for (let node: HTMLElement | null = element; node && opacity > 0; node = node.parentElement) {
    opacity *= Number(getComputedStyle(node).opacity);
  }
  return opacity;
}

/**
 * Covers `host` with the cells of its tone and lets them go. Call it in the frame that shows the picture.
 * Does nothing where nobody has seen the tone, or when motion is reduced. Returns a way to stop early.
 */
export function dissolveTone(host: HTMLElement, tone: string, className: string) {
  const pixels = tonePixels.get(tone);
  if (!pixels || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
  const box = host.getBoundingClientRect();
  if (box.width < 1 || box.bottom < 0 || box.top > window.innerHeight) return undefined;
  if (effectiveOpacity(host) < VISIBLE_OPACITY) return undefined;

  const canvas = document.createElement("canvas");
  const columns = DISSOLVE_COLUMNS;
  const rows = Math.max(1, Math.round((columns * box.height) / box.width));
  canvas.width = columns;
  canvas.height = rows;
  canvas.className = className;
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.mediaDissolve = "";
  const context = canvas.getContext("2d");
  if (!context) return undefined;

  const cells = cellColours(pixels, columns, rows);
  const turns = Array.from({ length: columns * rows }, (_, index) => hash(index % columns, Math.floor(index / columns)));
  const draw = (progress: number) => {
    const at = progress * (1 + 2 * CELL_SOFTNESS) - CELL_SOFTNESS;
    turns.forEach((turn, index) => {
      cells.data[index * 4 + 3] = 255 * (1 - smoothstep(turn - CELL_SOFTNESS, turn + CELL_SOFTNESS, at));
    });
    context.putImageData(cells, 0, 0);
  };

  draw(0);
  host.append(canvas);
  const clock = canvas.animate([{ opacity: 1 }, { opacity: 1 }], { duration: DISSOLVE_MS, id: DISSOLVE_ANIMATION });
  let frame = 0;
  const stop = () => {
    window.cancelAnimationFrame(frame);
    clock.cancel();
    canvas.remove();
  };
  const tick = () => {
    if (clock.playState === "finished" || clock.currentTime === null) {
      stop();
      return;
    }
    draw(Number(clock.currentTime) / DISSOLVE_MS);
    frame = window.requestAnimationFrame(tick);
  };
  frame = window.requestAnimationFrame(tick);
  return stop;
}
