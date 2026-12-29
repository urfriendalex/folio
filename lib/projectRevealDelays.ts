type Point = { x: number; y: number };

/** Milliseconds per pixel down the sheet, and the most any line waits. A phone shows one column: sooner there. */
const PACE = { desktop: 0.9, phone: 0.6 };
const LONGEST_MS = { desktop: 800, phone: 480 };

/** One wave across the rendered sheet, bounded so long projects never wait seconds. */
export function projectRevealDelays(points: Point[], desktop: boolean): number[] {
  if (!points.length) return [];
  const device = desktop ? "desktop" : "phone";
  const left = Math.min(...points.map((point) => point.x));
  const top = Math.min(...points.map((point) => point.y));
  const scores = points.map((point) => (point.y - top) * PACE[device] + (desktop ? (point.x - left) * 0.25 : 0));
  const scale = Math.min(1, LONGEST_MS[device] / Math.max(1, ...scores));
  return scores.map((score) => Math.round(score * scale));
}
