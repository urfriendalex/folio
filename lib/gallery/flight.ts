/**
 * Card → project flight. On click, the card's preview is frozen into a fixed "ghost" (a canvas with
 * the frame on screen) and the outgoing page fades out around it. When the project page mounts, its
 * gallery takes the flight and lands the ghost on the first gallery item, then hands over to WebGL.
 *
 * The ghost moves by `transform` and is cropped by `clip-path`, both compositor-friendly; it never
 * animates layout. This module has no WebGL code so cards can import it without the renderer.
 */

export const GALLERY_FLIGHT_CLASS = "gallery-flight";
/** On `html` while the page fades in after a flight. Safari shows no backdrop blur until that is over. */
const PAGE_FADING_CLASS = "page-fading";
const GHOST_Z_INDEX = "30";
const FLIGHT_TIMEOUT_MS = 4000;
/** For a card that hardly has to move (a phone's is as wide as the item) and for one that crosses the screen. */
const FLIGHT_DURATION_MS = { near: 520, far: 900 };
/** A flight this long, as a share of the longer side of the screen, takes the full time. */
const FAR_FLIGHT = 0.3;
const FLIGHT_EASE = "cubic-bezier(0.65, 0, 0.15, 1)";
/** By this share of its time the card is within a few percent of its place: what comes next can start. */
const SETTLING_AT = 0.66;
const GHOST_FADE_MS = 220;

export type GalleryFlight = {
  slug: string;
  ghost: HTMLDivElement;
  canvas: HTMLCanvasElement;
  rect: DOMRect;
  radius: number;
  /** The clip the card was playing, and where it had got to. */
  clip: GalleryClip | null;
};

export type GalleryClip = { src: string; time: number };

type ViewportRect = { left: number; top: number; width: number; height: number };

let pending: GalleryFlight | null = null;
let pendingTimer = 0;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function rectOnScreen(rect: DOMRect) {
  return rect.width > 4 && rect.height > 4 && rect.bottom > 0 && rect.top < window.innerHeight;
}

/** The frame the card is showing right now: a playing clip's current frame, or its loaded image. */
function visibleSource(root: HTMLElement): HTMLVideoElement | HTMLImageElement | null {
  const videos = Array.from(root.querySelectorAll("video"));
  const video = videos.find((node) => node.readyState >= 2 && node.videoWidth > 0 && getComputedStyle(node).opacity !== "0");
  if (video) return video;
  const images = Array.from(root.querySelectorAll("img"));
  return images.find((node) => node.complete && node.naturalWidth > 0) ?? null;
}

function drawCover(
  context: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  width: number,
  height: number,
) {
  const sourceWidth = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const sourceHeight = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  context.drawImage(source, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function removeGhost(ghost: HTMLElement, fadeMs = GHOST_FADE_MS) {
  if (fadeMs <= 0) {
    ghost.remove();
    return;
  }
  const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fadeMs, easing: "ease-out", fill: "forwards" });
  fade.finished.catch(() => undefined).then(() => ghost.remove());
}

/** Restores the page if a flight is dropped (no gallery took it, or the visitor went elsewhere). */
export function cancelGalleryFlight() {
  window.clearTimeout(pendingTimer);
  document.documentElement.classList.remove(GALLERY_FLIGHT_CLASS);
  if (pending) {
    removeGhost(pending.ghost);
    pending = null;
  }
}

/**
 * Freezes the card preview under `source` and starts the outgoing fade. Call from the card's click
 * handler, before the navigation commits. Does nothing (the plain route fade runs) when motion is
 * reduced or the preview has not drawn yet.
 */
export function startGalleryFlight(slug: string, source: HTMLElement | null) {
  if (!source || prefersReducedMotion()) return;
  cancelGalleryFlight();

  const rect = source.getBoundingClientRect();
  const media = visibleSource(source);
  if (!media || !rectOnScreen(rect)) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const context = canvas.getContext("2d");
  if (!context) return;
  try {
    drawCover(context, media, canvas.width, canvas.height);
  } catch {
    return;
  }

  const radius = Number.parseFloat(getComputedStyle(source).borderTopLeftRadius) || 0;
  const ghost = document.createElement("div");
  ghost.setAttribute("aria-hidden", "true");
  ghost.dataset.galleryFlightGhost = "";
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: "0",
    zIndex: GHOST_Z_INDEX,
    pointerEvents: "none",
    overflow: "hidden",
    borderRadius: `${radius}px`,
    transformOrigin: "0 0",
    contain: "strict",
  } satisfies Partial<CSSStyleDeclaration>);
  Object.assign(canvas.style, { display: "block", width: "100%", height: "100%" });
  ghost.appendChild(canvas);
  document.body.appendChild(ghost);
  document.documentElement.classList.add(GALLERY_FLIGHT_CLASS);

  const clip = media instanceof HTMLVideoElement ? { src: new URL(media.currentSrc).pathname, time: media.currentTime } : null;
  pending = { slug, ghost, canvas, rect, radius, clip };
  window.clearTimeout(pendingTimer);
  pendingTimer = window.setTimeout(cancelGalleryFlight, FLIGHT_TIMEOUT_MS);
}

/** A route committed. A flight bound for another page (back button, a fast second tap) is dropped. */
export function galleryFlightRouteCommitted(pathname: string) {
  if (pending && pathname !== `/projects/${pending.slug}`) {
    cancelGalleryFlight();
  }
}

/** The project page claims its flight. Any other pending flight is dropped. */
export function takeGalleryFlight(slug: string): GalleryFlight | null {
  if (!pending) return null;
  if (pending.slug !== slug) {
    cancelGalleryFlight();
    return null;
  }
  window.clearTimeout(pendingTimer);
  const flight = pending;
  pending = null;
  return flight;
}

/**
 * Hands a claimed flight back (the claiming component unmounted before landing it, e.g. React's
 * development double-mount). The next gallery for the same project can claim it again; otherwise the
 * usual timeout or the next route commit drops it.
 */
export function returnGalleryFlight(flight: GalleryFlight) {
  if (pending || !flight.ghost.isConnected) return;
  pending = flight;
  window.clearTimeout(pendingTimer);
  pendingTimer = window.setTimeout(cancelGalleryFlight, FLIGHT_TIMEOUT_MS);
}

/**
 * Lands the ghost on `target` (the first gallery item's rest rect). The ghost is re-laid out once as
 * the box that covers `target` at the card's aspect, so the move is a uniform scale and the crop to
 * the target's aspect is a clip; the frame is never stretched. `onSettling` is called when it has all but
 * arrived. From here on the ghost lies in the page, not over it: a visitor who scrolls takes it along.
 */
export function flyGhostTo(
  flight: GalleryFlight,
  target: ViewportRect & { radius: number },
  onSettling: () => void,
): Promise<void> {
  const { ghost, rect, radius } = flight;
  const sourceAspect = rect.width / Math.max(1, rect.height);
  const targetAspect = target.width / Math.max(1, target.height);

  const cover =
    sourceAspect > targetAspect
      ? { width: target.height * sourceAspect, height: target.height }
      : { width: target.width, height: target.width / sourceAspect };
  const coverLeft = target.left + (target.width - cover.width) / 2;
  const coverTop = target.top + (target.height - cover.height) / 2;
  const startScale = rect.width / cover.width;
  const insetX = (cover.width - target.width) / 2;
  const insetY = (cover.height - target.height) / 2;

  Object.assign(ghost.style, {
    position: "absolute",
    left: `${coverLeft + window.scrollX}px`,
    top: `${coverTop + window.scrollY}px`,
    width: `${cover.width}px`,
    height: `${cover.height}px`,
    borderRadius: "0px",
  });

  const travel = Math.max(
    Math.abs(target.left - rect.left),
    Math.abs(target.top - rect.top),
    Math.abs(target.left + target.width - rect.right),
    Math.abs(target.top + target.height - rect.bottom),
  );
  const far = Math.min(1, travel / (Math.max(window.innerWidth, window.innerHeight) * FAR_FLIGHT));
  const duration = FLIGHT_DURATION_MS.near + (FLIGHT_DURATION_MS.far - FLIGHT_DURATION_MS.near) * far;

  const from = `translate(${rect.left - coverLeft}px, ${rect.top - coverTop}px) scale(${startScale})`;
  const startRadius = radius / Math.max(0.01, startScale);
  const animation = ghost.animate(
    [
      { transform: from, clipPath: `inset(0px 0px 0px 0px round ${startRadius}px)` },
      { transform: "translate(0px, 0px) scale(1)", clipPath: `inset(${insetY}px ${insetX}px ${insetY}px ${insetX}px round ${target.radius}px)` },
    ],
    { duration, easing: FLIGHT_EASE, fill: "forwards" },
  );
  /* From when it really sets off, which a page still being put together can delay. */
  void animation.ready.then(() => window.setTimeout(onSettling, duration * SETTLING_AT)).catch(() => undefined);
  return animation.finished.then(() => undefined).catch(() => undefined);
}

export function dismissGhost(flight: GalleryFlight, fadeMs = GHOST_FADE_MS) {
  removeGhost(flight.ghost, fadeMs);
}

/** The new page fades in around the ghost once the gallery has it. */
export function revealPageAfterFlight() {
  const html = document.documentElement;
  if (!html.classList.contains(GALLERY_FLIGHT_CLASS)) return;
  html.classList.remove(GALLERY_FLIGHT_CLASS);
  const main = document.querySelector<HTMLElement>("main[data-app-main]");
  if (!main) return;
  html.classList.add(PAGE_FADING_CLASS);
  const fade = main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 560, easing: "cubic-bezier(0.33, 0, 0.2, 1)" });
  fade.onfinish = fade.oncancel = () => html.classList.remove(PAGE_FADING_CLASS);
}
