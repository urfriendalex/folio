/**
 * How the column behaves as it nears the top and bottom of the screen. The maths lives twice: in the
 * vertex shader, which draws it, and here, for finding what is under the pointer and where a flight
 * from the Work list lands. Change both together.
 */
export const EDGE_STYLES = ["curl", "roll", "lens", "stretch", "flat"] as const;

export type EdgeStyle = (typeof EDGE_STYLES)[number];

export const DEFAULT_EDGE: EdgeStyle = "curl";

export function isEdgeStyle(value: unknown): value is EdgeStyle {
  return (EDGE_STYLES as readonly unknown[]).includes(value);
}

/** Where a point `ny` (0 = middle of the screen, 1 = its top edge) is drawn, and how wide things are there. */
export function bendEdge(style: EdgeStyle, ny: number, bend: number) {
  const a = Math.abs(ny);
  const c = Math.min(a, 1.8);
  if (bend < 0.0005) return { y: ny, scale: 1 };
  switch (style) {
    case "curl": {
      const scale = 2.5 / (2.5 + bend * c * c);
      return { y: ny * scale, scale };
    }
    case "roll": {
      if (a <= 0.45) return { y: ny, scale: 1 };
      const radius = 0.62 / Math.sqrt(bend / 0.22);
      const angle = Math.min((a - 0.45) / radius, Math.PI / 2);
      const scale = 2.5 / (2.5 + radius * (1 - Math.cos(angle)));
      return { y: Math.sign(ny) * (0.45 + radius * Math.sin(angle)) * scale, scale };
    }
    case "lens": {
      const scale = 2.5 / (2.5 - Math.min(1.3 * bend * c * c, 0.9));
      return { y: ny * scale, scale };
    }
    case "stretch": {
      const pull = 1.5 * bend * c * c;
      return { y: ny * (1 + pull), scale: 1 - Math.min(0.3 * pull, 0.4) };
    }
    default:
      return { y: ny, scale: 1 };
  }
}
