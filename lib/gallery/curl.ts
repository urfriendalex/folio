/**
 * The column curls away towards the top and bottom of the screen, as if around a drum. The curl depends
 * only on where a picture is on the screen. It must not react to the speed of scrolling: that is always a
 * little behind the finger, and on a quick turn it pulses.
 *
 * On touch screens it only narrows the pictures. The browser scrolls those pages by itself, more often than
 * we draw: whatever we moved up or down as well would be put right a moment later, frame after frame, and
 * that shows as a shiver.
 *
 * The maths lives twice: in the vertex shader, which draws it, and here, for finding what is under the
 * pointer and where a flight from the Work list lands. Change both together.
 */
export function curlStrength(mobile: boolean) {
  return mobile ? 0.16 : 0.3;
}

/** Where a point `ny` (0 = middle of the screen, 1 = its top edge) is drawn, and how wide things are there. */
export function curlAt(ny: number, bend: number, narrowOnly: boolean) {
  const c = Math.min(Math.abs(ny), 1.8);
  const scale = 2.5 / (2.5 + bend * c * c);
  return { y: narrowOnly ? ny : ny * scale, scale };
}
