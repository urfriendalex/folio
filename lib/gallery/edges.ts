/**
 * How the column behaves as it nears the top and bottom of the screen: a shape, and whether it is always
 * there or only while the page moves. At rest the second kind leaves the pictures as straight as they are.
 *
 * The maths of the shapes lives twice: in the vertex shader, which draws it, and here, for finding what is
 * under the pointer and where a flight from the Work list lands. Change both together.
 */
const EDGE_SHAPES = ["curl", "lens", "stretch", "flat"] as const;

type EdgeShape = (typeof EDGE_SHAPES)[number];

const STYLES = {
  "moving stretch": { shape: "stretch", inMotion: true },
  "moving lens": { shape: "lens", inMotion: true },
  curl: { shape: "curl", inMotion: false },
  lens: { shape: "lens", inMotion: false },
  stretch: { shape: "stretch", inMotion: false },
  flat: { shape: "flat", inMotion: false },
} as const satisfies Record<string, { shape: EdgeShape; inMotion: boolean }>;

export type EdgeStyle = keyof typeof STYLES;

export const EDGE_STYLES = Object.keys(STYLES) as EdgeStyle[];

export const DEFAULT_EDGE: EdgeStyle = "moving stretch";

export function isEdgeStyle(value: unknown): value is EdgeStyle {
  return (EDGE_STYLES as unknown[]).includes(value);
}

/** The number the vertex shader knows the shape by. */
export function edgeShapeIndex(style: EdgeStyle) {
  return EDGE_SHAPES.indexOf(STYLES[style].shape);
}

/** Scrolling this fast (px/s) gives the whole effect. */
const FULL_SPEED = { always: 3200, inMotion: 2600 };

/** How strong the shape is while the page scrolls at `speed` px/s; 0 is a flat column. */
export function edgeBend(style: EdgeStyle, speed: number, mobile: boolean) {
  if (STYLES[style].inMotion) {
    /* Hardly there while somebody reads along, so that slow scrolling does not make the lines swim. */
    const share = Math.min(1, speed / FULL_SPEED.inMotion);
    return (mobile ? 0.26 : 0.45) * share * share * (3 - 2 * share);
  }
  const share = Math.min(1, speed / FULL_SPEED.always);
  return mobile ? 0.12 + 0.18 * share : 0.22 + 0.32 * share;
}

/** Where a point `ny` (0 = middle of the screen, 1 = its top edge) is drawn, and how wide things are there. */
export function bendEdge(style: EdgeStyle, ny: number, bend: number) {
  const c = Math.min(Math.abs(ny), 1.8);
  if (bend < 0.0005) return { y: ny, scale: 1 };
  switch (STYLES[style].shape) {
    case "curl": {
      const scale = 2.5 / (2.5 + bend * c * c);
      return { y: ny * scale, scale };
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
