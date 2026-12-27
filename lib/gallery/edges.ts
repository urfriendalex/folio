/**
 * How the column looks towards the top and bottom of the screen: flat, or curled away as if around a drum.
 * The curl depends only on where a picture is on the screen. It must not react to the speed of scrolling:
 * that is always a little behind the finger, and on a quick turn it pulses.
 *
 * The maths lives twice: in the vertex shader, which draws it, and here, for finding what is under the
 * pointer and where a flight from the Work list lands. Change both together.
 */
export const EDGE_STYLES = ["flat", "curl"] as const;

export type EdgeStyle = (typeof EDGE_STYLES)[number];

export const DEFAULT_EDGE: EdgeStyle = "flat";

export function isEdgeStyle(value: unknown): value is EdgeStyle {
  return (EDGE_STYLES as readonly unknown[]).includes(value);
}

/** How strong the curl is; 0 is a flat column. */
export function edgeBend(style: EdgeStyle, mobile: boolean) {
  if (style === "flat") return 0;
  return mobile ? 0.16 : 0.3;
}

/** Where a point `ny` (0 = middle of the screen, 1 = its top edge) is drawn, and how wide things are there. */
export function bendEdge(ny: number, bend: number) {
  const c = Math.min(Math.abs(ny), 1.8);
  const scale = 2.5 / (2.5 + bend * c * c);
  return { y: ny * scale, scale };
}
