/**
 * The column curls away at the top and bottom of the screen, as if over the edge of a table: flat in between,
 * and flat for all of the first picture where it rests. That one shows as a plain image before WebGL takes
 * over, so a curl on it would be seen to appear. The curl depends only on where a picture is on the screen.
 * It must not react to the speed of scrolling: that is always a little behind the finger, and on a quick turn
 * it pulses.
 *
 * On touch screens it only narrows the pictures. The browser scrolls those pages by itself, more often than
 * we draw: whatever we moved up or down as well would be put right a moment later, frame after frame, and
 * that shows as a shiver.
 *
 * The maths lives twice: in the vertex shader, which draws it, and here, for finding what is under the
 * pointer and where a flight from the Work list lands. Change both together.
 */
const FLAT_MIN = 0.5;
const FLAT_MAX = 0.82;
/** More than this, and what is drawn in from beyond the edge would fold back over itself. */
const BEND_MAX = 0.9;

/** How far from the middle the curl starts (1 = the edge), for a first picture that rests between these. */
export function flatReach(top: number, bottom: number, height: number) {
  const half = height / 2;
  return Math.min(FLAT_MAX, Math.max(FLAT_MIN, (half - top) / half, (bottom - half) / half));
}

/** Always the same amount at the edge of the screen itself, however late the curl starts. */
export function curlStrength(mobile: boolean, flat: number) {
  return Math.min(BEND_MAX, ((mobile ? 0.064 : 0.1) * 1.5) / (1 - flat));
}

/** Where a point `ny` (0 = middle of the screen, 1 = its top edge) is drawn, and how wide things are there. */
export function curlAt(ny: number, bend: number, flat: number, narrowOnly: boolean) {
  const past = Math.max(0, Math.abs(ny) - flat);
  const scale = 1 / (1 + (bend * past * past) / (past + (1 - flat) / 2));
  return { y: narrowOnly ? ny : ny * scale, scale };
}
