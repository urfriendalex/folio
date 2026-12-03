/**
 * First-visit shader warm-up.
 *
 * Chrome compiles a GPU pipeline the first time each kind of effect is drawn (a blur kernel, a blend
 * mode, a masked layer…) and the compile blocks that frame for ~70–150ms. On a machine with an empty
 * shader cache every effect further down the page costs a dropped-frame burst on the first scroll.
 *
 * This draws tiny stand-ins for those effects underneath the preloader overlay, so the compiles happen
 * while nothing is moving. The stand-ins are never visible: they sit below the opaque overlay and are
 * removed after `WARM_DURATION_MS`, or as soon as the overlay starts to leave. Once Chrome has the
 * pipelines cached (any later visit) the compiles cost nothing.
 *
 * Desktop only: that is where the stalls were measured, and a phone should not pay for a few hundred
 * extra layers during its first load without evidence that it helps.
 *
 * Pipelines are keyed on more than the CSS: layer size, sub-pixel placement and blur radius each pick a
 * different shader variant, hence the size/offset matrix. Keep the samples in step with the effects
 * used on the page: explore cue (frost + difference label), contact email blur reveal, the contact
 * field mask and the footer taskbar shadow.
 */

/** Time-based, not frame-based: the first frame that draws the samples stalls on the compiles, and
    rAF keeps ticking meanwhile, so a frame budget can expire before most samples were ever drawn. */
const WARM_DURATION_MS = 900;
/** Just under the preloader overlay (9999), above everything else so nothing occludes the samples. */
const WARM_Z_INDEX = 9998;

/** Blur radii in device px, one or two per Skia kernel bucket; larger radii are downsampled first. */
const BLUR_DEVICE_SIGMAS = [0.3, 0.5, 0.85, 1.4, 2, 2.6, 3.5, 5];
const BLUR_CSS_SIGMAS = [4, 8, 12, 24];

type Variant = { width: number; height: number; offset: number };

const SMALL_VARIANTS: Variant[] = [
  { width: 64, height: 64, offset: 0 },
  { width: 64, height: 64, offset: 0.37 },
  { width: 50, height: 50, offset: 0 },
  { width: 50, height: 50, offset: 0.37 },
  { width: 32, height: 32, offset: 0 },
  { width: 128, height: 128, offset: 0 },
];

const WIDE_VARIANTS: Variant[] = [
  { width: 200, height: 60, offset: 0 },
  { width: 200, height: 60, offset: 0.37 },
  { width: 700, height: 120, offset: 0 },
];

const FROST_VARIANTS: Variant[] = [68, 30, 12].flatMap((size) => [
  { width: size, height: size, offset: 0 },
  { width: size, height: size, offset: 0.37 },
]);

/** 16×16 grey baseline JPEG (4:2:0), so Chrome takes the same YUV path as the poster images. */
const YUV_SAMPLE_JPEG =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYyLjExLjEwMAD/2wBDAAgUFBcUFxsbGxsbGyAeICEhISAgICAhISEkJCQqKiokJCQhISQkKCgqKi4vLisrKisvLzIyMjw8OTlGRkhWVmf/xABKAAEAAAAAAAAAAAAAAAAAAAAAAQEAAAAAAAAAAAAAAAAAAAAAEAEAAAAAAAAAAAAAAAAAAAAAEQEAAAAAAAAAAAAAAAAAAAAA/8AAEQgAEAAQAwEiAAIRAAMRAP/aAAwDAQACEQMRAD8AAA//2Q==";

const DESKTOP_QUERY = "(hover: hover) and (pointer: fine)";

let hasRun = false;

const noop = () => undefined;

/** Returns a function that removes the stand-ins early; call it before the overlay stops covering them. */
export function runGpuWarmup(): () => void {
  if (hasRun || typeof document === "undefined" || !window.matchMedia(DESKTOP_QUERY).matches) {
    return noop;
  }

  hasRun = true;

  const dpr = window.devicePixelRatio || 1;
  const rootStyle = getComputedStyle(document.documentElement);
  const cueFrost =
    rootStyle.getPropertyValue("--explore-cue-frost").trim() || "blur(10px) saturate(120%)";
  const taskbarShadow =
    rootStyle.getPropertyValue("--taskbar-shell-shadow").trim() ||
    "drop-shadow(0 4px 6px rgb(0 0 0 / 0.18))";

  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  /* Lets the preloader's asset tracker ignore the sample images (see usePreloaderAssets). */
  root.setAttribute("data-gpu-warmup", "true");
  root.style.cssText = `position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:${WARM_Z_INDEX};`;

  /* Every sample kind is stacked in the same slot per variant: an off-screen layer is never drawn, so
     the whole set has to fit inside the viewport. Translucent layers on top of each other all draw. */
  const slots = new Map<Variant, { x: number; y: number }>();
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;
  const maxX = Math.max(320, window.innerWidth);

  const slotFor = (variant: Variant) => {
    let slot = slots.get(variant);

    if (!slot) {
      if (cursorX > 0 && cursorX + variant.width > maxX) {
        cursorX = 0;
        cursorY += rowHeight + 8;
        rowHeight = 0;
      }

      slot = { x: cursorX, y: cursorY };
      slots.set(variant, slot);
      cursorX += variant.width + 8;
      rowHeight = Math.max(rowHeight, variant.height);
    }

    return slot;
  };

  const place = (variant: Variant, css: string, html: string) => {
    const slot = slotFor(variant);
    const cell = document.createElement("div");
    cell.style.cssText = `position:absolute;left:${slot.x}px;top:${slot.y}px;width:${variant.width}px;height:${variant.height}px;translate:${variant.offset}px ${variant.offset}px;`;
    const sample = document.createElement("div");
    sample.style.cssText = `position:absolute;inset:0;color:#888;font:12px sans-serif;${css}`;
    sample.innerHTML = html;
    cell.appendChild(sample);
    root.appendChild(cell);
  };

  const add = (variants: Variant[], css: string, html = "Aa") => {
    for (const variant of variants) {
      place(variant, css, html);
    }
  };

  const allVariants = [...SMALL_VARIANTS, ...WIDE_VARIANTS];
  const sigmas = [...BLUR_DEVICE_SIGMAS.map((sigma) => sigma / dpr), ...BLUR_CSS_SIGMAS];

  // Blur reveals (contact email word, card labels, overlays): a composited blur per kernel bucket.
  for (const sigma of sigmas) {
    add(allVariants, `will-change:filter;filter:blur(${sigma}px);`);
    add(
      WIDE_VARIANTS,
      `opacity:0.5;filter:blur(${sigma}px);transform:scale(0.965);will-change:opacity,filter,transform;`,
    );
  }

  // Explore cue: squircle frost over the page, plus the difference-blended label.
  const frost = `border-radius:22%;corner-shape:squircle;background:rgb(255 255 255 / 0.08);-webkit-backdrop-filter:${cueFrost};backdrop-filter:${cueFrost};`;
  add(FROST_VARIANTS, frost, "");
  // The cue grows from nothing, and its squircle is drawn by a different path renderer as it does.
  const grow = document.createElement("style");
  grow.textContent = "@keyframes gpu-warm-grow{from{width:0;height:0}to{width:68px;height:68px}}";
  root.appendChild(grow);
  add(
    [FROST_VARIANTS[0]],
    `${frost}inset:auto;left:0;top:0;animation:gpu-warm-grow 420ms linear infinite alternate;`,
    "",
  );

  for (const opacity of [0.5, 1]) {
    add(
      SMALL_VARIANTS,
      "inset:auto;left:50%;top:50%;translate:-50% -50%;display:grid;place-items:center;mix-blend-mode:difference;color:#fff;",
      `<span style="display:block;overflow:hidden"><span style="display:block;will-change:transform,opacity;opacity:${opacity}">explore</span></span>`,
    );
  }
  add(SMALL_VARIANTS, "mix-blend-mode:difference;color:#fff;");

  // Gradient masks (contact ASCII field, email word blend), with and without a composited child.
  add(
    allVariants,
    "mask-image:linear-gradient(to bottom,transparent,#000 8px,#000 calc(100% - 8px),transparent);",
    '<div style="will-change:transform;background:#888;height:100%">Aa</div>',
  );
  add(
    SMALL_VARIANTS,
    "mask-image:linear-gradient(90deg,#000 0,rgb(0 0 0 / 0.82) 50%,transparent 70%);",
  );

  // Full-width masked backdrop blurs (navbar gradient blur, work toolbar).
  const strip: Variant = { width: Math.max(320, window.innerWidth), height: 96, offset: 0 };
  for (const radius of [0.5, 1, 2, 4, 8, 16, 32, 64]) {
    add(
      [strip],
      `mask:linear-gradient(to top,transparent 25%,#000 50%,#000 75%,transparent);-webkit-backdrop-filter:blur(${radius}px);backdrop-filter:blur(${radius}px);`,
      "",
    );
  }

  // Plain translucent layers (fades), which sample their texture differently depending on size.
  add(allVariants, "opacity:0.5;will-change:opacity;");
  add(allVariants, "opacity:0.5;will-change:opacity;", '<canvas width="37" height="23" style="width:100%;height:100%"></canvas>');

  // Lossy images (card posters) are uploaded as YUV planes and drawn by their own shader.
  const yuvImage = `<img alt="" decoding="sync" src="${YUV_SAMPLE_JPEG}" style="display:block;width:100%;height:100%">`;
  add(allVariants, "", yuvImage);
  add(allVariants, "opacity:0.5;will-change:opacity;", yuvImage);

  // Footer taskbar shadow.
  add(
    allVariants,
    `filter:${taskbarShadow};`,
    '<div style="will-change:transform;background:#888;margin:8px;height:20px">Aa</div>',
  );
  add(allVariants, `filter:${taskbarShadow};`, '<div style="background:#888;margin:8px;height:20px">Aa</div>');

  document.body.appendChild(root);

  const timer = window.setTimeout(() => {
    root.remove();
  }, WARM_DURATION_MS);

  return () => {
    window.clearTimeout(timer);
    root.remove();
  };
}
