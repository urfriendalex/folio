import { Mesh, Plane, Program, Renderer, Texture, Transform } from "ogl";
import type { GalleryClip } from "./flight";
import type { ProjectMediaAsset, ProjectMediaSlot } from "@/content/projects/types";
import { DISSOLVE_MS } from "@/lib/mediaDissolve";
import { subscribeVideoHold, videoHoldSnapshot } from "@/lib/routeWarmup";
import { getGalleryCanvas } from "./canvasRegistry";
import { curlAt, curlStrength, flatReach } from "./curl";
import { galleryAsset, galleryStillSrc, optimizedImageUrl, previewImageUrl } from "./media";
import { discardPicture, loadImage, loadPicture, type Picture } from "./pictures";
import { clamp, rubber, snapSpring, spring, stepSpring, unrubber, VelocityTracker, type Spring } from "./physics";
import { GALLERY_FRAGMENT, GALLERY_VERTEX } from "./shaders";

export type GalleryItemInput = {
  /** The in-flow box the plane mirrors. Layout stays in CSS; the stage only reads its rect. */
  el: HTMLElement;
  media: ProjectMediaSlot;
};

export type GalleryAttachOptions = {
  mobile: boolean;
  reducedMotion: boolean;
  /** The first item is flying in from its card: the others stay out until `letOthersIn()`, and its clip goes on
      from where the card had it. */
  flight?: { clip: GalleryClip | null };
  /** The page has been showing the items' colours where they belong: they do not rise into place again. */
  inPlace?: boolean;
};

/** What of an item is there to be drawn: its small copy, or the picture itself. */
export type GalleryItemStage = "preview" | "picture";

export type GalleryInsets = { top: number; bottom: number; side: number };

export type GalleryViewState = {
  focus: number | null;
  zoomed: boolean;
  zoomedFull: boolean;
};

type Rect = { cx: number; cy: number; w: number; h: number };

const ZOOM_MIN = 1;
/** Let go this close to its own size, a picture was not meant to be zoomed: it goes back to it. */
const ZOOM_KEEP = 1.08;
const ZOOM_MAX = 3;
/** Load stills within this many viewports of the screen, release them beyond the second distance. */
const LOAD_DISTANCE = 2;
const RELEASE_DISTANCE = 4;
const MAX_CONCURRENT_LOADS = 3;
const MAX_CONCURRENT_PREVIEWS = 6;
/** A picture that could not be loaded is asked for again after this long. */
const RETRY_MS = 4000;
/** Clips playing at once: normally, and when the browser holds frames back. More hardly fit on a screen. */
const MAX_PLAYING_VIDEOS = 3;
const MAX_PLAYING_VIDEOS_LITE = 2;
/** While the page scrolls, clips get a new picture this often between them; at rest, every frame may bring one. */
const SCROLLING_REFRESH_MS = 1000 / 60;
/** The page counts as scrolling, and a finger as moving, until this long after it last did. */
const STILL_AFTER_MS = 120;
/** A clip plays on through a movement, unless copying its picture usually takes this long or it only just starts. */
const SLOW_COPY_MS = 8;
const CLIP_UNDER_WAY_MS = 250;
/** Longest frame step fed to the dampers; a tab coming back from the background must not jump. */
const MAX_DT = 1 / 20;
/** Items rise into place; after a flight from further down, as they are all there is to look at then. */
const APPEAR_RISE_PX = 56;
const APPEAR_RISE_AFTER_FLIGHT = 0.18;
const APPEAR_STAGGER_S = 0.07;
const APPEAR_OMEGA = 8;
/** An item is solid well before it is in place, so that what moves is a picture and not a haze. */
const APPEAR_FADE = 2;
/** From here on what stands in for an item counts as seen. */
const SEEN_ALPHA = 0.5;
/** Pictures that have been on screen in a gallery: opening their project again does not bring them in anew. */
const shownBefore = new Set<string>();
/** Added to the gap on each side of an opened item, as a share of the screen height. */
const FOCUS_GAP_RATIO = 0.16;
/** How far the items around an opened one fade into the page. */
const FOCUS_DIM = 0.7;
/** Spring speeds (1/s): opening and closing, stepping between items, zoom settling, a pan gliding out. */
const OPEN_OMEGA = 19;
const PAGE_OMEGA = 17;
const ZOOM_OMEGA = 20;
const GLIDE_OMEGA = 6;
/** Where a tapped item drifts to, and how fast, while a second tap may still turn that into a zoom. */
const LEAN_OPEN = 0.7;
const LEAN_OMEGA = 6;
/** Panning by wheel follows this closely; one notch of a mouse wheel is a jump and gets `ZOOM_OMEGA`. */
const SCROLL_OMEGA = 32;
/** With reduced motion a released swipe still has to travel; it just gets there at once. */
const REDUCED_OMEGA = 32;
/** A swipe this fast (px/s), or this far towards the next item, turns the page. */
const FLICK_SPEED = 260;
/** A short swipe counts as a whole too: a busy phone reports its last movements late, or not at all. */
const QUICK_SWIPE_MS = 450;
const QUICK_SWIPE_PX = 28;
const PAGE_THRESHOLD = 0.25;
/** Pulling a zoomed picture this far (px) past its top or bottom edge starts moving the column. */
const SPILL_SLOP_PX = 8;
/** A zoomed picture this close (px) to its edge is at its edge. */
const EDGE_PX = 2;
/** With no more of the picture left than this (share of the screen height), a flick goes through to the next item. */
const NEAR_EDGE_RATIO = 0.12;
/** Closer than this to the item it travels to, the column counts as arrived. */
const CATCH_DISTANCE = 0.15;
/** Speed a column keeps when let go beyond its item, as a distance in items; it drifts on by about a third of it. */
const CARRY_PAST = 0.25;
/** Closer than this to where it is going, an opening item or the column looks at rest. */
const TRAVEL_REST = 0.02;
/** A jump to a far item only shows this many items going by; all of them would be a flicker. */
const JUMP_ITEMS = 3;
/** How far past the screen edges touch devices draw, as a share of the viewport height. */
const TOUCH_OVERSCAN = 0.14;
/** Back-to-back frames slower than this mean the browser or the device is holding frames back. */
const SLOW_FRAME_MS = 26;
/** Slower than the 30 frames of Low Power Mode: this device cannot keep up with the pixels. */
const STRAINED_FRAME_MS = 45;
const SLOW_FRAMES_TO_ACT = 20;
/** Most pixels the canvas may have. Below that it matches the screen exactly, like any image on the page. */
const MAX_CANVAS_PIXELS = { mobile: 7_000_000, desktop: 16_000_000 };
/** Strips of a picture sent to the GPU per frame: while something moves, and while nothing does. */
const STRIPS_PER_FRAME = { moving: 1, calm: 3 };
/** Pixels per CSS pixel on a device that cannot keep up. */
const STRAINED_DPR = { mobile: 2, desktop: 1.5 };
/** An image this close to the wanted width is as good; the next size up would only cost memory. */
const STILL_WIDTH_TOLERANCE = 0.9;
/** Loading a page is slow everywhere; frames only count once that is over. */
const FRAME_WATCH_DELAY_MS = 1200;

/** Zoom keeps following the fingers past its limits, with growing resistance. */
function rubberZoom(raw: number) {
  if (raw < ZOOM_MIN) return ZOOM_MIN - (ZOOM_MIN - raw) * 0.4;
  if (raw > ZOOM_MAX) return ZOOM_MAX * Math.pow(raw / ZOOM_MAX, 0.35);
  return raw;
}

function unrubberZoom(shown: number) {
  if (shown < ZOOM_MIN) return ZOOM_MIN - (ZOOM_MIN - shown) / 0.4;
  if (shown > ZOOM_MAX) return ZOOM_MAX * Math.pow(shown / ZOOM_MAX, 1 / 0.35);
  return shown;
}

class GalleryPlane {
  readonly asset: ProjectMediaAsset;
  readonly mesh: Mesh;
  tone: Texture | null = null;
  /** The small copy, from early on until the gallery closes. */
  preview: Texture | null = null;
  previewState: "none" | "loading" | "ready" | "failed" = "none";
  still: Texture | null = null;
  stillState: "none" | "loading" | "ready" = "none";
  stillWidth = 0;
  zoomStillState: "none" | "loading" | "ready" = "none";
  /** After a failed download: when to try again. */
  retryAt = 0;
  video: HTMLVideoElement | null = null;
  videoTexture: Texture | null = null;
  videoReady = false;
  videoFrameHandle = 0;
  /** The clip has moved on since its picture was last sent to the GPU. */
  videoStale = false;
  /** When that last happened, so that clips take turns. */
  videoRefreshedAt = 0;
  /** The browser refused to start the clip (Low Power Mode does); wait for a touch instead of retrying. */
  videoBlocked = false;
  /** Where the clip starts: the card it flew in from was already playing it. */
  videoStart = 0;

  base: Rect = { cx: 0, cy: 0, w: 0, h: 0 };
  rect: Rect = { cx: 0, cy: 0, w: 0, h: 0 };
  /** From the middle of the screen to the nearest edge, in viewport heights: 0 when it covers the middle. */
  distance = Infinity;

  /** How much of the small copy and of the picture has come in, 0 to 1. */
  previewed = 0;
  loaded = 0;
  /** Its stand-in has been on screen: the picture comes in through it, cell by cell. */
  awaited = false;
  alpha = 0;
  readonly appear = spring();
  appearDelay = 0;
  /** How far below its place it starts, in px. */
  rise = APPEAR_RISE_PX;
  /** Not drawn yet: the page or a flight still shows the item. */
  held = false;
  focusWeight = 0;
  /** How much another item has taken over the screen, 0 to 1. */
  aside = 0;
  /** Zoom, and how far the zoomed picture's centre is from the free area's centre, in CSS px. */
  zoom: Spring = spring(1);
  panX: Spring = spring();
  panY: Spring = spring();
  zoomTarget = 1;
  panXTarget = 0;
  panYTarget = 0;
  viewOmega = ZOOM_OMEGA;
  bend = 0;
  /** Corner radius in CSS px, from the item box. Screen captures have dark window corners to hide. */
  radius = 0;

  constructor(
    readonly index: number,
    readonly el: HTMLElement,
    readonly media: ProjectMediaSlot,
    mobile: boolean,
    geometry: Plane,
    program: Program,
  ) {
    this.asset = galleryAsset(media, mobile);
    this.mesh = new Mesh(program.gl, { geometry, program });
  }

  get isVideo() {
    return this.media.kind === "video";
  }

  get onScreen() {
    return this.distance < 0.5 && this.alpha > 0.05;
  }

  /** Its card is still on the way, and hangs on the picture its clip has to go on from. */
  get awaitsLanding() {
    return this.held && this.videoStart > 0;
  }

  get mediaAspect() {
    return this.asset.width / Math.max(1, this.asset.height);
  }
}

/** A loaded picture on its way to the GPU. `row`: how much of it is there already. */
type StillUpload = { plane: GalleryPlane; picture: Picture; swap: boolean; texture: Texture | null; row: number };

/**
 * The single WebGL surface behind the project gallery. It draws one plane per media item, mirrors
 * each item's in-flow box every frame, curls the column away at the screen edges (`curl.ts`),
 * and runs focus mode: the chosen plane grows to fill the free part of the screen while the gaps
 * around it open. In focus mode the column is a pager: `page` says which item is centred, fractions
 * included, so a finger can hold it anywhere between two items. Zooming grows the plane itself.
 * Renders on demand only.
 */
export class GalleryStage {
  private readonly renderer: Renderer;
  private readonly gl: Renderer["gl"];
  private readonly scene = new Transform();
  private readonly geometry: Plane;
  private readonly program: Program;
  private readonly blank: Texture;
  private planes: GalleryPlane[] = [];
  private options: GalleryAttachOptions = { mobile: false, reducedMotion: false };
  private insets: GalleryInsets = { top: 80, bottom: 160, side: 24 };
  private raf = 0;
  private lastTime = 0;
  private lastScrollY = 0;
  private scrolledAt = -Infinity;
  private fingerMovedAt = -Infinity;
  /** A menu or an overlay lies over the gallery. */
  private covered = false;
  private width = 1;
  private height = 1;
  private focusIndex: number | null = null;
  /** 0 = the resting column, 1 = focus mode. */
  private open: Spring = spring();
  private leaning = false;
  /** The item in the middle of the screen in focus mode; whole numbers are items. */
  private page: Spring = spring();
  private pageTarget = 0;
  private pageOmega = PAGE_OMEGA;
  private gesture: "page" | "view" | null = null;
  /** The item a swipe counts from, and where the column was when the finger caught it. */
  private gestureOrigin = 0;
  private gestureStart = 0;
  private swipe = { since: 0, distance: 0 };
  private readonly speed = new VelocityTracker();
  /** Unlimited zoom and pan of the running gesture; the plane shows them with resistance applied. */
  private grip = { zoom: 1, x: 0, y: 0, focalX: 0, focalY: 0 };
  /** The finger pulled a zoomed picture past its edge and now moves the column (see `moveView`). */
  private spilling = false;
  /** Whether hardly any of the picture was left above or below the screen when the gesture began. */
  private startedNearEdge = { top: false, bottom: false };
  /** Which way the gesture has been going lately, to tell a pull down from a sideways pan. */
  private drift = { x: 0, y: 0 };
  private pendingStills: StillUpload[] = [];
  private pendingPreviews: GalleryPlane[] = [];
  private canvasHeight = 1;
  private overscan = 0;
  /** How far from the middle of the screen the column stays flat, see `curl.ts`. */
  private flat = 1;
  /** Where the canvas starts in the viewport: 0 when fixed, minus the overscan when it scrolls along. */
  private canvasTop = 0;
  private chained = false;
  private slowFrames = 0;
  private strainedFrames = 0;
  private lite = false;
  private strained = false;
  private emitted = "";
  private activeLoads = 0;
  private activePreviews = 0;
  /** Which page the running downloads are for. */
  private round = 0;
  private stopHearingHold = () => undefined as void;
  private lost = false;
  private attachedAt = 0;
  private listeners = new Set<(state: GalleryViewState) => void>();
  private failListeners = new Set<() => void>();
  private readyListeners = new Set<(index: number, stage: GalleryItemStage) => void>();
  private pageListeners = new Set<() => void>();
  private drawListeners = new Set<() => void>();
  private toldPage = 0;
  /** The clip whose picture was sent last, so that two playing at once take turns. */
  private lastVideoRefresh = 0;
  /** Milliseconds a copy of a clip's picture usually takes. One slow copy says nothing: the browser was busy. */
  private copyCost = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new Renderer({
      canvas,
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      dpr: 1,
      webgl: 2,
      powerPreference: "high-performance",
    });
    this.gl = this.renderer.gl;
    this.gl.clearColor(0, 0, 0, 0);

    this.geometry = new Plane(this.gl, { width: 1, height: 1, widthSegments: 1, heightSegments: 48 });
    this.blank = new Texture(this.gl, {
      image: new Uint8Array([0, 0, 0, 0]),
      width: 1,
      height: 1,
      generateMipmaps: false,
      minFilter: this.gl.LINEAR,
      flipY: false,
    });
    this.program = new Program(this.gl, {
      vertex: GALLERY_VERTEX,
      fragment: GALLERY_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      cullFace: false,
      uniforms: {
        tMap: { value: this.blank },
        tPreview: { value: this.blank },
        tTone: { value: this.blank },
        uViewport: { value: [1, 1] },
        uCanvas: { value: [1, 0] },
        uRect: { value: [0, 0, 1, 1] },
        uBend: { value: 0 },
        uFlat: { value: 1 },
        uNarrowOnly: { value: 0 },
        uPlane: { value: [1, 1] },
        uDpr: { value: 1 },
        uSpread: { value: 0 },
        uMedia: { value: [1, 1] },
        uPreview: { value: 0 },
        uLoaded: { value: 0 },
        uAlpha: { value: 0 },
        uRadius: { value: 0 },
      },
    });

    canvas.addEventListener("webglcontextlost", this.handleContextLost, false);
    window.addEventListener("resize", this.handleResize, { passive: true });
    window.addEventListener("scroll", this.invalidate, { passive: true });
    document.addEventListener("visibilitychange", this.handleVisibility);
    ["touchend", "click", "keydown"].forEach((type) =>
      window.addEventListener(type, this.retryVideos, { capture: true, passive: true }),
    );
    this.resize();
  }

  /* ----------------------------------------------------------------------------------------------
     Public API
     ---------------------------------------------------------------------------------------------- */

  /** The first item is already on the page, or flying in: it stays out until `showItem(0)`. */
  attach(items: GalleryItemInput[], options: GalleryAttachOptions) {
    this.detach();
    this.options = options;
    this.lastScrollY = window.scrollY;
    this.scrolledAt = -Infinity;
    this.attachedAt = performance.now();
    this.canvas.style.display = "block";
    this.resize(true);
    this.planes = items.map((item, index) => {
      const plane = new GalleryPlane(index, item.el, item.media, options.mobile, this.geometry, this.program);
      plane.appearDelay = options.reducedMotion || options.inPlace ? 0 : Math.min(index, 4) * APPEAR_STAGGER_S;
      plane.held = index === 0 || options.flight !== undefined;
      plane.radius = Number.parseFloat(getComputedStyle(item.el).borderTopLeftRadius) || 0;
      plane.mesh.onBeforeRender(() => this.applyUniforms(plane));
      plane.mesh.setParent(this.scene);
      this.loadTone(plane);
      return plane;
    });
    const clip = options.flight?.clip;
    if (clip && this.planes[0]?.asset.src === clip.src) this.planes[0].videoStart = clip.time;
    this.stopHearingHold = subscribeVideoHold(() => this.invalidate());
    this.measureFlat();
    this.placeCanvas();
    this.canvas.style.visibility = "visible";
    this.emit();
    this.invalidate();
  }

  detach() {
    this.stopHearingHold();
    /* What is still on its way for this page does not take up the next one's places. */
    this.round += 1;
    this.activeLoads = 0;
    this.activePreviews = 0;
    this.planes.forEach((plane) => this.disposePlane(plane));
    this.planes = [];
    this.pendingStills.forEach((upload) => this.dropUpload(upload));
    this.pendingStills = [];
    this.pendingPreviews = [];
    this.focusIndex = null;
    this.gesture = null;
    this.spilling = false;
    snapSpring(this.open, 0);
    snapSpring(this.page, 0);
    this.pageTarget = 0;
    this.lite = false;
    this.slowFrames = 0;
    this.strained = false;
    this.strainedFrames = 0;
    /* Out of the layout too: a parked canvas must not make a shorter page scroll past its content. */
    this.canvas.style.display = "none";
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    this.emit();
  }

  get isLost() {
    return this.lost;
  }

  setInsets(insets: GalleryInsets) {
    this.insets = insets;
    this.invalidate();
  }

  /** Draws a held item from now on. `awaited`: so far only its stand-in was to be seen, not the picture. */
  showItem(index: number, awaited = false) {
    const plane = this.planes[index];
    if (!plane?.held) return;
    plane.held = false;
    plane.awaited = awaited;
    snapSpring(plane.appear, 1);
    plane.alpha = 1;
    plane.appearDelay = 0;
    this.invalidate();
  }

  /** The first item is as good as in its place: the others follow, one shortly after another. */
  letOthersIn() {
    const elapsed = (performance.now() - this.attachedAt) / 1000;
    for (const plane of this.planes) {
      if (plane.index === 0 || !plane.held) continue;
      plane.held = false;
      plane.appearDelay = elapsed + Math.min(plane.index - 1, 4) * APPEAR_STAGGER_S;
      plane.rise = this.height * APPEAR_RISE_AFTER_FLIGHT;
    }
    this.invalidate();
  }

  isItemReady(index: number) {
    const plane = this.planes[index];
    if (!plane) return false;
    /* A clip that goes on from its card must not jump back to its first picture. */
    if (plane.videoStart > 0 && !plane.videoBlocked) return plane.videoReady;
    return plane.stillState === "ready" || plane.videoReady || !galleryStillSrc(plane.media, plane.asset);
  }

  /** Where the item is drawn at rest, shape included: where a flight should land. */
  landingRect(index: number) {
    const plane = this.planes[index];
    if (!plane) return null;
    const box = plane.el.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const bend = this.bend;
    const top = this.project(cx, box.top, bend);
    const bottom = this.project(cx, box.bottom, bend);
    const middle = this.project(cx, box.top + box.height / 2, bend);
    const width = box.width * middle.scale;
    return { left: middle.x - width / 2, top: top.y, width, height: bottom.y - top.y, radius: plane.radius };
  }

  setFocus(index: number | null) {
    const next = index === null ? null : clamp(index, 0, this.planes.length - 1);
    if (next === this.focusIndex) return;
    if (this.focusIndex !== null) this.resetPlaneView(this.planes[this.focusIndex]);
    this.gesture = null;
    this.spilling = false;
    this.leaning = false;
    this.focusIndex = next;
    if (next !== null) {
      this.pageTarget = next;
      this.pageOmega = PAGE_OMEGA;
      const travel = next - this.page.x;
      if (this.open.x < 0.001) snapSpring(this.page, next);
      else if (Math.abs(travel) > JUMP_ITEMS) {
        /* Already under way when it comes into view, so it reads as passing by rather than as a cut. */
        const direction = Math.sign(travel);
        snapSpring(this.page, next - direction * JUMP_ITEMS);
        this.page.v = (direction * JUMP_ITEMS * PAGE_OMEGA) / 2;
      }
      const plane = this.planes[next];
      /* Called from the tap itself, which is when a browser saving power still lets a clip start. */
      plane.videoBlocked = false;
      if (plane.isVideo) this.playVideo(plane);
    }
    this.emit();
    this.invalidate();
  }

  get focus() {
    return this.focusIndex;
  }

  /** A tap has to wait for a possible second one before it closes the item: this shows it was felt. */
  lean(on: boolean) {
    if (on === this.leaning) return;
    this.leaning = on && !this.options.reducedMotion;
    this.invalidate();
  }

  get zoomed() {
    const plane = this.focusedPlane();
    return Boolean(plane && (plane.zoomTarget > ZOOM_MIN + 0.01 || plane.zoom.x > ZOOM_MIN + 0.01));
  }

  /**
   * Still travelling to an item, or gliding after a pan: a finger can catch it. The tail of a step and
   * a zoom that is settling do not count, or a tap right after either would seem to do nothing.
   */
  get moving() {
    const plane = this.focusedPlane();
    if (!plane) return false;
    if (Math.abs(this.page.x - this.pageTarget) > CATCH_DISTANCE) return true;
    const gliding = this.zoomed && plane.viewOmega === GLIDE_OMEGA;
    return gliding && Math.hypot(plane.panX.x - plane.panXTarget, plane.panY.x - plane.panYTarget) > 4;
  }

  /** Middle of the free part of the screen, from the top of the viewport. */
  get focusCenter() {
    const area = this.freeArea();
    return area.top + area.h / 2;
  }

  /** The page was scrolled from code under focus mode: not a movement to react to. */
  skipScroll() {
    this.lastScrollY = window.scrollY;
    this.scrolledAt = -Infinity;
    this.invalidate();
  }

  /* Paging: the column follows the finger, then settles on an item. */

  beginPageDrag(since = performance.now()) {
    if (this.focusIndex === null) return;
    this.gesture = "page";
    /* A swipe that catches the column on its way counts from where it was going, so quick swipes add up. */
    this.gestureOrigin = this.pageTarget;
    this.gestureStart = this.page.x;
    this.page.v = 0;
    this.swipe = { since, distance: 0 };
    this.speed.reset();
  }

  dragPage(dy: number, time: number) {
    if (this.gesture !== "page") return;
    this.fingerMovedAt = performance.now();
    this.speed.add(0, dy, time);
    this.swipe.distance += dy;
    this.page.x -= dy / this.pageLength(dy < 0 ? 1 : -1);
    this.invalidate();
  }

  /** Lets go of the column: a flick or a long enough drag moves on by one, anything else returns. */
  endPageDrag(time: number) {
    if (this.gesture !== "page") return;
    this.gesture = null;
    const speed = this.speed.read(time).y;
    const moved = this.page.x - this.gestureStart;
    let target = Math.round(this.page.x);
    const { since, distance: travel } = this.swipe;
    const quick = time - since < QUICK_SWIPE_MS && Math.abs(travel) >= QUICK_SWIPE_PX;
    if (quick || Math.abs(speed) >= FLICK_SPEED) {
      /* A flick back towards where the drag began is a change of mind, not a step the other way. */
      const direction = (Math.abs(speed) >= FLICK_SPEED ? speed : travel) < 0 ? 1 : -1;
      target = this.gestureOrigin + (moved * direction >= 0 ? direction : 0);
    } else if (Math.abs(moved) >= PAGE_THRESHOLD) {
      target = this.gestureOrigin + Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved)));
    }
    this.releasePage(target, speed, this.pageLength(speed < 0 ? 1 : -1));
  }

  /**
   * Leaves the finger at the finger's speed, but never fast enough to shoot past the item. A finger that
   * went past it already is slowed down over a few frames on the way back, not stopped dead.
   */
  private releasePage(to: number, speed: number, length: number) {
    const target = clamp(to, 0, this.planes.length - 1);
    const omega = this.options.reducedMotion ? REDUCED_OMEGA : PAGE_OMEGA;
    const distance = target - this.page.x;
    const v = -speed / length;
    const past = this.options.reducedMotion ? 0 : CARRY_PAST;
    const reach = Math.sign(v) === Math.sign(distance) ? Math.abs(distance) : past;
    this.page.v = Math.sign(v) * Math.min(Math.abs(v), omega * reach);
    if (target !== this.focusIndex) this.setFocus(target);
    this.pageTarget = target;
    this.pageOmega = omega;
    this.invalidate();
  }

  /** Finger travel, in px, that takes the item under the finger to the next (or previous) one. */
  private pageLength(direction: 1 | -1) {
    const last = this.planes.length - 1;
    const from = direction > 0 ? Math.floor(this.page.x + 1e-4) : Math.ceil(this.page.x - 1e-4) - 1;
    const lower = clamp(from, 0, Math.max(0, last - 1));
    const above = this.planes[lower];
    const below = this.planes[Math.min(last, lower + 1)];
    if (!above || !below || above === below) return Math.max(1, this.height * 0.6);
    /* The item the drag started on tracks the finger exactly; the other one gives way around it. */
    const giving = lower >= this.gestureOrigin ? below : above;
    return Math.max(1, below.base.cy - above.base.cy + this.pushOf(giving, this.fitRect(giving)));
  }

  /** Like `pageLength`, for a zoomed picture held at its edge: that edge tracks the finger, not its middle. */
  private spillLength(plane: GalleryPlane, direction: 1 | -1) {
    const neighbour = this.planes[plane.index + direction];
    if (!neighbour) return this.pageLength(direction);
    const across = Math.abs(neighbour.base.cy - plane.base.cy) + this.pushOf(neighbour, this.fitRect(neighbour));
    const zoom = plane.zoom.x;
    const shrink = (this.fitRect(plane).h * zoom - plane.base.h) / 2;
    return Math.max(1, across - this.panLimits(plane, zoom).y + shrink);
  }

  /* Zoom and pan: the picture stays under the fingers, then settles inside its limits. */

  /** Steps the zoom, keeping the given viewport point (or the middle of the picture) in place. */
  zoomBy(factor: number, x?: number, y?: number) {
    const plane = this.focusedPlane();
    if (!plane) return;
    this.settleView(plane, clamp(plane.zoomTarget * factor, ZOOM_MIN, ZOOM_MAX), x, y);
  }

  /** Double tap: fills the free area around the tapped point. */
  zoomInAt(x: number, y: number) {
    const plane = this.focusedPlane();
    if (!plane) return;
    const fit = this.fitRect(plane);
    const area = this.freeArea();
    this.settleView(plane, clamp(Math.max(area.w / fit.w, area.h / fit.h), 2, ZOOM_MAX), x, y);
  }

  resetView() {
    const plane = this.focusedPlane();
    if (plane) this.settleView(plane, ZOOM_MIN);
  }

  /** At the top (-1) or bottom (1) edge of the focused picture, or heading there: no more to see that way. */
  atEdge(direction: 1 | -1) {
    const plane = this.focusedPlane();
    if (!plane) return false;
    const limit = this.panLimits(plane, plane.zoomTarget).y;
    return plane.panYTarget * direction <= EDGE_PX - limit;
  }

  /** Moves a zoomed picture without a finger on it: wheel and keys. False when it was at its edge. */
  panBy(dx: number, dy: number, eased: boolean) {
    const plane = this.focusedPlane();
    if (!plane || this.gesture) return false;
    const limit = this.panLimits(plane, plane.zoomTarget);
    const y = clamp(plane.panYTarget + dy, -limit.y, limit.y);
    const moved = Math.abs(y - plane.panYTarget) > 0.5;
    plane.panXTarget = clamp(plane.panXTarget + dx, -limit.x, limit.x);
    plane.panYTarget = y;
    plane.viewOmega = eased ? ZOOM_OMEGA : SCROLL_OMEGA;
    this.invalidate();
    return moved;
  }

  beginView(since = performance.now()) {
    const plane = this.focusedPlane();
    if (!plane) return;
    if (this.gesture === "page") {
      this.speed.reset();
      this.endPageDrag(performance.now());
    }
    const focused = this.focusedPlane() ?? plane;
    this.gesture = "view";
    this.speed.reset();
    this.drift = { x: 0, y: 0 };
    this.swipe = { since, distance: 0 };
    this.gestureOrigin = focused.index;
    const zoom = focused.zoom.x;
    const limit = this.panLimits(focused, zoom);
    const caught = (value: number, edge: number, size: number) => {
      const inside = clamp(value, -edge, edge);
      return inside + unrubber(value - inside, size);
    };
    this.grip = {
      zoom: unrubberZoom(zoom),
      x: caught(focused.panX.x, limit.x, this.width),
      y: caught(focused.panY.x, limit.y, this.height),
      focalX: 0,
      focalY: 0,
    };
    const near = this.height * NEAR_EDGE_RATIO;
    this.startedNearEdge = { top: focused.panY.x >= limit.y - near, bottom: focused.panY.x <= near - limit.y };
    focused.zoom.v = focused.panX.v = focused.panY.v = 0;
    /* Caught while the column was still coming back from the last pull: pick that pull up again. */
    const pulled = this.page.x - focused.index;
    this.spilling = zoom > ZOOM_MIN + 0.01 && Math.abs(pulled) > 0.002;
    if (this.spilling) {
      const direction = pulled > 0 ? 1 : -1;
      this.grip.y = -direction * limit.y - pulled * this.spillLength(focused, direction);
    }
  }

  /**
   * The fingers' middle moved from one point to another while their spread changed by `scale` (`null`
   * for one finger). A pinch holds the picture freely; a single finger feels its edges. Sideways an edge
   * gives a little. Up and down there is another item behind it, so the same pull moves the column on,
   * and pulling back returns to the picture: zoomed in is never a dead end.
   */
  moveView(scale: number | null, fromX: number, fromY: number, toX: number, toY: number, time: number) {
    const plane = this.focusedPlane();
    if (!plane || this.gesture !== "view") return;
    this.fingerMovedAt = performance.now();
    this.speed.add(toX - fromX, toY - fromY, time);
    const fit = this.fitRect(plane);
    const grip = this.grip;
    const zoomed = clamp(grip.zoom * (scale ?? 1), 0.2, ZOOM_MAX * 8);
    const applied = zoomed / grip.zoom;
    grip.x = toX - fit.cx - (fromX - fit.cx - grip.x) * applied;
    grip.y = toY - fit.cy - (fromY - fit.cy - grip.y) * applied;
    grip.zoom = zoomed;
    grip.focalX = toX - fit.cx;
    grip.focalY = toY - fit.cy;

    const zoom = rubberZoom(zoomed);
    const limit = this.panLimits(plane, zoom);
    this.drift.x = this.drift.x * 0.85 + Math.abs(toX - fromX);
    this.drift.y = this.drift.y * 0.85 + Math.abs(toY - fromY);
    if (scale === null) {
      const past = grip.y - clamp(grip.y, -limit.y, limit.y);
      if (!this.spilling && Math.abs(past) > SPILL_SLOP_PX && this.drift.y > this.drift.x) {
        /* Carry on from where the edge's own give has taken the picture, so nothing jumps. */
        this.spilling = true;
        grip.y -= past - rubber(past, this.height);
      }
      if (this.spilling) this.pullColumn(plane, grip.y - clamp(grip.y, -limit.y, limit.y));
    } else if (this.spilling) {
      /* A second finger: back to holding just the picture. */
      this.spilling = false;
      this.pageTarget = plane.index;
    }
    const shown = (raw: number, focal: number, edge: number, size: number) => {
      const anchored = focal - ((focal - raw) / zoomed) * zoom;
      if (scale !== null) return anchored;
      const inside = clamp(anchored, -edge, edge);
      return inside + rubber(anchored - inside, size);
    };
    snapSpring(plane.zoom, zoom);
    snapSpring(plane.panX, shown(grip.x, grip.focalX, limit.x, this.width));
    snapSpring(plane.panY, this.spilling ? clamp(grip.y, -limit.y, limit.y) : shown(grip.y, grip.focalY, limit.y, this.height));
    plane.zoomTarget = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
    plane.panXTarget = plane.panX.x;
    plane.panYTarget = plane.panY.x;
    if (zoom > 1.2) this.loadZoomStill(plane);
    this.emit();
    this.invalidate();
  }

  /** Puts the column where a zoomed picture pulled `past` px beyond its edge takes it. */
  private pullColumn(plane: GalleryPlane, past: number) {
    const direction = past < 0 ? 1 : -1;
    const share = past === 0 ? 0 : Math.min(1, Math.abs(past) / this.spillLength(plane, direction));
    snapSpring(this.page, plane.index + direction * share);
  }

  /**
   * Lets go of a zoomed picture that was pulled past its edge. Going on takes a real pull; a flick is only
   * enough when the picture was near that edge to begin with, or a fast pan would throw the visitor out of it.
   */
  private endSpill(plane: GalleryPlane, time: number) {
    this.spilling = false;
    const pulled = this.page.x - plane.index;
    const direction = pulled < 0 ? -1 : 1;
    const speed = this.speed.read(time).y;
    const onwards = -speed * direction;
    const length = this.spillLength(plane, direction);
    const quick = time - this.swipe.since < QUICK_SWIPE_MS && Math.abs(pulled) * length >= QUICK_SWIPE_PX;
    const flicked = (direction > 0 ? this.startedNearEdge.bottom : this.startedNearEdge.top) && (onwards >= FLICK_SPEED || quick);
    const goes = pulled !== 0 && onwards > -FLICK_SPEED && (flicked || Math.abs(pulled) >= PAGE_THRESHOLD);
    this.settleView(plane, plane.zoomTarget);
    this.releasePage(goes ? plane.index + direction : plane.index, speed, length);
  }

  endView(time: number) {
    const plane = this.focusedPlane();
    if (!plane || this.gesture !== "view") return;
    this.gesture = null;
    if (this.spilling) {
      this.endSpill(plane, time);
      return;
    }
    const zoom = plane.zoom.x;
    if (zoom < ZOOM_KEEP || zoom > ZOOM_MAX) {
      const fit = this.fitRect(plane);
      this.settleView(plane, clamp(zoom < ZOOM_KEEP ? ZOOM_MIN : zoom, ZOOM_MIN, ZOOM_MAX), fit.cx + this.grip.focalX, fit.cy + this.grip.focalY);
      return;
    }
    const speed = this.options.reducedMotion ? { x: 0, y: 0 } : this.speed.read(time);
    const limit = this.panLimits(plane, zoom);
    plane.zoomTarget = zoom;
    plane.panX.v = speed.x;
    plane.panY.v = speed.y;
    plane.panXTarget = clamp(plane.panX.x + speed.x / GLIDE_OMEGA, -limit.x, limit.x);
    plane.panYTarget = clamp(plane.panY.x + speed.y / GLIDE_OMEGA, -limit.y, limit.y);
    /* Outside its edges the picture comes straight back; only a free pan glides. */
    const inside = Math.abs(plane.panX.x) <= limit.x && Math.abs(plane.panY.x) <= limit.y;
    if (!inside) plane.panX.v = plane.panY.v = 0;
    plane.viewOmega = inside ? GLIDE_OMEGA : ZOOM_OMEGA;
    this.emit();
    this.invalidate();
  }

  /** Springs to a zoom level around a viewport point, ending inside the pan limits. */
  private settleView(plane: GalleryPlane, zoom: number, x?: number, y?: number) {
    const fit = this.fitRect(plane);
    const focalX = x === undefined ? 0 : x - fit.cx;
    const focalY = y === undefined ? 0 : y - fit.cy;
    const ratio = zoom / plane.zoom.x;
    const limit = this.panLimits(plane, zoom);
    plane.zoomTarget = zoom;
    plane.panXTarget = clamp(focalX - (focalX - plane.panX.x) * ratio, -limit.x, limit.x);
    plane.panYTarget = clamp(focalY - (focalY - plane.panY.x) * ratio, -limit.y, limit.y);
    plane.viewOmega = ZOOM_OMEGA;
    if (zoom > 1.2) this.loadZoomStill(plane);
    this.emit();
    this.invalidate();
  }

  /** How far the zoomed picture may move before its edge comes inside the free area. */
  private panLimits(plane: GalleryPlane, zoom: number) {
    const fit = this.fitRect(plane);
    const area = this.freeArea();
    return { x: Math.max(0, (fit.w * zoom - area.w) / 2), y: Math.max(0, (fit.h * zoom - area.h) / 2) };
  }

  /** Which plane is drawn under a viewport point, using the same bend the shader applies. */
  pick(x: number, y: number): number | null {
    for (let i = this.planes.length - 1; i >= 0; i -= 1) {
      const plane = this.planes[i];
      if (plane.alpha < 0.2) continue;
      const { cx, cy, w, h } = plane.rect;
      const top = this.project(cx, cy - h / 2, plane.bend).y;
      const bottom = this.project(cx, cy + h / 2, plane.bend).y;
      if (y < top || y > bottom || bottom - top < 1) continue;
      const middle = this.project(cx, cy - h / 2 + (h * (y - top)) / (bottom - top), plane.bend);
      if (Math.abs(x - middle.x) <= (w / 2) * middle.scale) return i;
    }
    return null;
  }

  /** Which item is in the middle of an opened gallery, fractions included while it moves. */
  get pagePosition() {
    return this.page.x;
  }

  /** Called in every frame in which that changed. */
  onPage(listener: () => void) {
    this.pageListeners.add(listener);
    return () => {
      this.pageListeners.delete(listener);
    };
  }

  /** Called after every drawn frame: pictures may have moved under a mouse that did not. */
  onDraw(listener: () => void) {
    this.drawListeners.add(listener);
    return () => {
      this.drawListeners.delete(listener);
    };
  }

  /** Under a menu or an overlay the clips stop: they would take the time its own movement needs. */
  setCovered(covered: boolean) {
    if (covered === this.covered) return;
    this.covered = covered;
    this.invalidate();
  }

  viewState(): GalleryViewState {
    const plane = this.focusedPlane();
    return {
      focus: this.focusIndex,
      zoomed: Boolean(plane && plane.zoomTarget > ZOOM_MIN + 0.01),
      zoomedFull: Boolean(plane && plane.zoomTarget > ZOOM_MAX - 0.01),
    };
  }

  onChange(listener: (state: GalleryViewState) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onFail(listener: () => void) {
    this.failListeners.add(listener);
    return () => {
      this.failListeners.delete(listener);
    };
  }

  onItemReady(listener: (index: number, stage: GalleryItemStage) => void) {
    this.readyListeners.add(listener);
    return () => {
      this.readyListeners.delete(listener);
    };
  }

  invalidate = () => {
    if (this.raf || this.lost || !this.planes.length) return;
    this.lastTime = performance.now() - 16;
    this.raf = requestAnimationFrame(this.tick);
  };

  /* ----------------------------------------------------------------------------------------------
     Frame
     ---------------------------------------------------------------------------------------------- */

  private tick = (now: number) => {
    this.raf = 0;
    if (this.lost || !this.planes.length) return;
    if (this.chained) this.watchFrameRate(now - this.lastTime);
    const dt = Math.min(MAX_DT, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.placeCanvas();
    const busy = this.update(now, dt);
    this.renderer.render({ scene: this.scene, sort: false, frustumCull: false });
    this.chained = busy;
    if (busy) {
      this.raf = requestAnimationFrame(this.tick);
    }
    this.drawListeners.forEach((listener) => listener());
  };

  /**
   * Low Power Mode caps pages at 30 frames, and there is no way to ask about it. When frames that
   * should follow each other directly keep arriving late, play fewer clips at once. The pictures
   * stay as sharp as they were, because fewer pixels would not bring the frames back; only a device
   * that is slower still gives up resolution. Both stay on until the next gallery.
   */
  private watchFrameRate(elapsed: number) {
    if (elapsed > 200 || performance.now() - this.attachedAt < FRAME_WATCH_DELAY_MS) return;
    this.slowFrames = elapsed > SLOW_FRAME_MS ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    this.strainedFrames = elapsed > STRAINED_FRAME_MS ? this.strainedFrames + 1 : Math.max(0, this.strainedFrames - 1);
    if (this.slowFrames >= SLOW_FRAMES_TO_ACT) this.lite = true;
    if (!this.strained && this.strainedFrames >= SLOW_FRAMES_TO_ACT) {
      this.strained = true;
      this.resize(true);
    }
  }

  /**
   * On touch screens the browser scrolls the page by itself and tells us afterwards. A fixed canvas
   * would trail behind the finger, so there it is part of the page: it scrolls along natively, drawn
   * a little past both screen edges, and each frame only moves it back over the viewport.
   */
  private placeCanvas() {
    if (!this.overscan) {
      this.canvasTop = 0;
      return;
    }
    const parent = this.canvas.offsetParent ?? document.body;
    const parentTop = parent.getBoundingClientRect().top;
    const pageBottom = document.body.getBoundingClientRect().bottom;
    this.canvasTop = Math.min(-this.overscan, pageBottom - this.canvasHeight);
    this.canvas.style.transform = `translate3d(0, ${this.canvasTop - parentTop}px, 0)`;
  }

  private update(now: number, dt: number) {
    let busy = false;
    const reduced = this.options.reducedMotion;

    const scrollY = window.scrollY;
    if (scrollY !== this.lastScrollY) this.scrolledAt = now;
    this.lastScrollY = scrollY;
    if (this.scrolling(now)) busy = true;

    const elapsed = (now - this.attachedAt) / 1000;
    const last = this.planes.length - 1;

    if (reduced) snapSpring(this.open, this.openTarget);
    else if (stepSpring(this.open, this.openTarget, this.leaning ? LEAN_OMEGA : OPEN_OMEGA, dt)) busy = true;
    if (this.gesture !== "page" && !this.spilling) {
      if (reduced && this.pageOmega !== REDUCED_OMEGA) snapSpring(this.page, this.pageTarget);
      else if (stepSpring(this.page, this.pageTarget, this.pageOmega, dt)) busy = true;
    }
    const page = clamp(this.page.x, 0, last);
    if (this.page.x !== this.toldPage) {
      this.toldPage = this.page.x;
      this.pageListeners.forEach((listener) => listener());
    }

    /* Rest rects first: every plane mirrors its in-flow box. */
    for (const plane of this.planes) {
      const box = plane.el.getBoundingClientRect();
      plane.base = { cx: box.left + box.width / 2, cy: box.top + box.height / 2, w: box.width, h: box.height };
      const share = Math.max(0, 1 - Math.abs(page - plane.index));
      plane.focusWeight = this.open.x * share;
      plane.aside = this.open.x * (1 - share);
      if (this.stepView(plane, dt)) busy = true;
    }

    /* From here on only fades can keep frames coming, and those hide a late frame. */
    const moving = busy;
    const fitRects = this.planes.map((plane) => this.fitRect(plane));

    /* Past the first or last item the whole column gives a little, then comes back. */
    const pastEnd = this.page.x - page;
    const pull = pastEnd === 0 ? 0 : -rubber(pastEnd * this.pageLength(pastEnd > 0 ? 1 : -1), this.height) * this.open.x;

    for (const plane of this.planes) {
      const { base } = plane;
      const fit = fitRects[plane.index];
      const w = plane.focusWeight;
      const rect: Rect = {
        cx: base.cx + (fit.cx + plane.panX.x - base.cx) * w,
        cy: base.cy + (fit.cy + plane.panY.x - base.cy) * w + pull,
        w: base.w + (fit.w * plane.zoom.x - base.w) * w,
        h: base.h + (fit.h * plane.zoom.x - base.h) * w,
      };

      /* The gaps open around whichever plane is (becoming) focused, and the column moves with it. */
      for (const other of this.planes) {
        if (other === plane || other.focusWeight < 0.0001) continue;
        const otherFit = fitRects[other.index];
        const push = this.pushOf(other, otherFit);
        rect.cy += (otherFit.cy + other.panY.x - other.base.cy + (plane.index < other.index ? -push : push)) * other.focusWeight;
      }

      /* Entrance: fade and rise, staggered, once the plane has something to show. */
      const canAppear = !plane.held && plane.tone !== null && elapsed >= plane.appearDelay;
      const appearTarget = canAppear ? 1 : 0;
      if (reduced || this.options.inPlace) snapSpring(plane.appear, appearTarget);
      else if (stepSpring(plane.appear, appearTarget, APPEAR_OMEGA, dt)) busy = true;
      if (!canAppear && !plane.held) busy = true;
      const inSight = rect.cy - rect.h / 2 < this.height && rect.cy + rect.h / 2 > 0;
      const entering = plane.alpha <= SEEN_ALPHA;
      rect.cy += (1 - plane.appear.x) * plane.rise;
      plane.alpha = plane.held ? 0 : Math.min(1, plane.appear.x * APPEAR_FADE);

      /* What was waited for in sight comes in cell by cell, and so does the first screen of a project as it
         opens. The rest is simply there. */
      let step = 1;
      if (!reduced) {
        if (plane.awaited) step = (dt * 1000) / DISSOLVE_MS;
        else if (entering && inSight && !shownBefore.has(plane.asset.src)) step = 0;
      }
      plane.previewed = plane.previewState === "ready" ? Math.min(1, plane.previewed + step) : 0;
      plane.loaded = this.planeHasRealTexture(plane) ? Math.min(1, plane.loaded + step) : 0;
      if ((plane.previewed > 0 && plane.previewed < 1) || (plane.loaded > 0 && plane.loaded < 1)) busy = true;

      plane.bend = this.bend * (1 - plane.focusWeight);
      plane.rect = rect;

      const gap = Math.max(0, Math.abs(rect.cy - this.height / 2) - rect.h / 2);
      plane.distance = gap / Math.max(1, this.height);
      plane.mesh.visible = plane.alpha > 0.001 && plane.distance < 0.75;
      if (plane.loaded === 1) {
        plane.awaited = false;
        if (inSight) shownBefore.add(plane.asset.src);
      } else if (inSight && plane.alpha > SEEN_ALPHA) {
        plane.awaited = true;
      }
    }

    this.manageTextures();
    this.managePreviews();
    const uploading = this.uploadPreview() || this.uploadStills(moving);
    if (this.manageVideos()) busy = true;
    if (this.refreshVideos(now, uploading)) busy = true;
    return busy || uploading;
  }

  /** How much further than its rest gap a neighbour sits from an opened plane, in px. */
  private pushOf(plane: GalleryPlane, fit: Rect) {
    return (fit.h * plane.zoom.x - plane.base.h) / 2 + this.height * FOCUS_GAP_RATIO;
  }

  private stepView(plane: GalleryPlane, dt: number) {
    if (this.gesture === "view" && plane.index === this.focusIndex) return false;
    if (this.options.reducedMotion) {
      snapSpring(plane.zoom, plane.zoomTarget);
      snapSpring(plane.panX, plane.panXTarget);
      snapSpring(plane.panY, plane.panYTarget);
      return false;
    }
    const zooming = stepSpring(plane.zoom, plane.zoomTarget, ZOOM_OMEGA, dt);
    const panningX = stepSpring(plane.panX, plane.panXTarget, plane.viewOmega, dt, 0.05);
    const panningY = stepSpring(plane.panY, plane.panYTarget, plane.viewOmega, dt, 0.05);
    return zooming || panningX || panningY;
  }

  private applyUniforms(plane: GalleryPlane) {
    const uniforms = this.program.uniforms;
    const texture = plane.videoReady && plane.videoTexture ? plane.videoTexture : plane.still;
    uniforms.tMap.value = texture ?? this.blank;
    uniforms.tPreview.value = plane.previewState === "ready" && plane.preview ? plane.preview : this.blank;
    uniforms.tTone.value = plane.tone ?? this.blank;
    uniforms.uViewport.value = [this.width, this.height];
    uniforms.uCanvas.value = [this.canvasHeight, this.canvasTop];
    uniforms.uRect.value = [plane.rect.cx, plane.rect.cy, plane.rect.w, plane.rect.h];
    uniforms.uBend.value = plane.bend;
    uniforms.uFlat.value = this.flat;
    uniforms.uNarrowOnly.value = this.overscan ? 1 : 0;
    uniforms.uPlane.value = [plane.rect.w, plane.rect.h];
    uniforms.uDpr.value = this.renderer.dpr;
    uniforms.uSpread.value = this.videoSpread(plane, texture);
    uniforms.uMedia.value = [plane.asset.width, plane.asset.height];
    uniforms.uPreview.value = plane.previewed;
    uniforms.uLoaded.value = texture ? plane.loaded : 0;
    uniforms.uAlpha.value = plane.alpha * (1 - FOCUS_DIM * plane.aside);
    uniforms.uRadius.value = Math.min(plane.radius, plane.rect.w / 2, plane.rect.h / 2);
  }

  /**
   * Stills have smaller copies of themselves to shrink from; a clip changes every frame and does not.
   * Drawn smaller than it is, it would skip pixels and lose thin lines, so the shader averages four
   * around each point, just far enough apart to cover the skipped ones. As a share of the texture width.
   */
  private videoSpread(plane: GalleryPlane, texture: Texture | null) {
    const width = plane.video?.videoWidth;
    if (!width || !texture || texture !== plane.videoTexture) return 0;
    const shrink = width / Math.max(1, plane.rect.w * this.renderer.dpr);
    return (Math.max(0, shrink - 1) * 0.5) / width;
  }

  private freeArea() {
    const { top, bottom, side } = this.insets;
    return { w: Math.max(1, this.width - side * 2), h: Math.max(1, this.height - top - bottom), top };
  }

  /** Where a plane sits when focused: contained in the free part of the screen, centred in it. */
  private fitRect(plane: GalleryPlane): Rect {
    const area = this.freeArea();
    const aspect = plane.mediaAspect;
    let w = area.w;
    let h = w / aspect;
    if (h > area.h) {
      h = area.h;
      w = h * aspect;
    }
    return { cx: this.width / 2, cy: area.top + area.h / 2, w, h };
  }

  /** Where a CSS-pixel point is drawn, the way the vertex shader does it, and how wide things are there. */
  private project(x: number, y: number, bend: number) {
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const bent = curlAt((halfH - y) / halfH, bend, this.flat, this.overscan > 0);
    return { x: halfW + (x - halfW) * bent.scale, y: halfH - bent.y * halfH, scale: bent.scale };
  }

  private get bend() {
    return this.options.reducedMotion ? 0 : curlStrength(this.options.mobile, this.flat);
  }

  private get openTarget() {
    if (this.focusIndex === null) return 0;
    return this.leaning ? LEAN_OPEN : 1;
  }

  private scrolling(now: number) {
    return now - this.scrolledAt < STILL_AFTER_MS;
  }

  /** An item is opening or closing, the column travels, or a zoom changes: every late frame would show. */
  private travelling(now: number) {
    if (Math.abs(this.open.x - this.openTarget) > TRAVEL_REST) return true;
    const plane = this.focusedPlane();
    if (!plane) return false;
    if (this.gesture) return now - this.fingerMovedAt < STILL_AFTER_MS;
    return Math.abs(this.page.x - this.pageTarget) > TRAVEL_REST || Math.abs(plane.zoom.x - plane.zoomTarget) > TRAVEL_REST;
  }

  private focusedPlane() {
    return this.focusIndex === null ? null : this.planes[this.focusIndex] ?? null;
  }

  private resetPlaneView(plane: GalleryPlane | undefined) {
    if (!plane) return;
    plane.zoomTarget = ZOOM_MIN;
    plane.panXTarget = 0;
    plane.panYTarget = 0;
    plane.viewOmega = ZOOM_OMEGA;
  }

  /** Tells React only what it renders, and only when that changes: never once per finger move. */
  private emit() {
    const state = this.viewState();
    const key = `${state.focus}|${state.zoomed}|${state.zoomedFull}`;
    if (key === this.emitted) return;
    this.emitted = key;
    this.listeners.forEach((listener) => listener(state));
  }

  /* ----------------------------------------------------------------------------------------------
     Textures
     ---------------------------------------------------------------------------------------------- */

  private planeHasRealTexture(plane: GalleryPlane) {
    return (plane.videoReady && plane.videoTexture !== null) || plane.stillState === "ready";
  }

  private loadTone(plane: GalleryPlane) {
    const tone = plane.asset.tone;
    if (!tone) {
      plane.tone = this.blank;
      return;
    }
    loadImage(tone)
      .then((image) => {
        if (!this.planes.includes(plane)) return;
        plane.tone = new Texture(this.gl, {
          image,
          generateMipmaps: false,
          minFilter: this.gl.LINEAR,
          magFilter: this.gl.LINEAR,
          flipY: false,
        });
        this.invalidate();
      })
      .catch(() => {
        plane.tone = this.blank;
        this.invalidate();
      });
  }

  /**
   * The small copies: of what is on screen right away, as that is quicker than the picture, and of all the
   * others once the first picture is in. They are a few KB each, so from then on nothing the visitor
   * scrolls or jumps to is a patch of colour.
   */
  private managePreviews() {
    const settledIn = this.planes.some((plane) => plane.stillState === "ready");
    const wanted = this.planes
      .filter((plane) => plane.previewState === "none" && (settledIn || plane.onScreen))
      .sort((a, b) => a.distance - b.distance);
    for (const plane of wanted) {
      if (this.activePreviews >= MAX_CONCURRENT_PREVIEWS) break;
      const src = galleryStillSrc(plane.media, plane.asset);
      if (!src) {
        plane.previewState = "failed";
        continue;
      }
      plane.previewState = "loading";
      this.activePreviews += 1;
      const { round } = this;
      loadImage(previewImageUrl(src, this.options.mobile))
        .then((image) => {
          if (!this.planes.includes(plane)) return;
          plane.preview = new Texture(this.gl, {
            image,
            generateMipmaps: false,
            minFilter: this.gl.LINEAR,
            magFilter: this.gl.LINEAR,
            flipY: false,
          });
          this.pendingPreviews.push(plane);
        })
        .catch(() => {
          plane.previewState = "failed";
        })
        .finally(() => {
          if (round === this.round) this.activePreviews -= 1;
          this.invalidate();
        });
    }
  }

  /** One per frame, ahead of the pictures: each is quick, and it is what shows until they are there. */
  private uploadPreview() {
    const plane = this.pendingPreviews.shift();
    if (!plane?.preview) return false;
    plane.preview.update();
    plane.previewState = "ready";
    if (plane.index === 0) this.readyListeners.forEach((listener) => listener(0, "preview"));
    return true;
  }

  /** Enough pixels for the item both at rest and opened, so opening it never shows a soft picture. */
  private stillWidthFor(plane: GalleryPlane) {
    const width = Math.max(plane.base.w, this.fitRect(plane).w);
    return width * this.renderer.dpr * STILL_WIDTH_TOLERANCE;
  }

  private manageTextures() {
    /* The opened item goes first, wherever it still is, and nothing loads that is only passing by. */
    const passing = this.focusIndex !== null && Math.abs(this.page.x - this.pageTarget) > 1.5;
    const urgency = (plane: GalleryPlane) => (plane.index === this.focusIndex ? -1 : plane.distance);
    const wanted = this.planes
      .filter((plane) => plane.stillState === "none" && urgency(plane) < LOAD_DISTANCE && performance.now() >= plane.retryAt)
      .filter((plane) => !passing || Math.abs(plane.index - this.pageTarget) < 1.5)
      .sort((a, b) => urgency(a) - urgency(b));

    for (const plane of wanted) {
      if (this.activeLoads >= MAX_CONCURRENT_LOADS) break;
      const src = galleryStillSrc(plane.media, plane.asset);
      if (!src) {
        plane.stillState = "ready";
        continue;
      }
      plane.stillState = "loading";
      this.activeLoads += 1;
      const { round } = this;
      const width = this.stillWidthFor(plane);
      const inStrips = this.renderer.isWebgl2;
      loadPicture(optimizedImageUrl(src, width), inStrips)
        .catch(() => loadPicture(src, inStrips))
        .then((picture) => {
          if (!this.planes.includes(plane) || plane.stillState !== "loading") discardPicture(picture);
          else this.pendingStills.push({ plane, picture, swap: false, texture: null, row: 0 });
        })
        .catch(() => {
          if (plane.stillState !== "loading") return;
          plane.stillState = "none";
          this.retryLater(plane);
        })
        .finally(() => {
          if (round === this.round) this.activeLoads -= 1;
          this.invalidate();
        });
    }

    for (const plane of this.planes) {
      if (plane.distance > RELEASE_DISTANCE && plane.stillState === "ready" && plane.index !== this.focusIndex) {
        this.releaseTexture(plane.still);
        plane.still = null;
        plane.stillState = "none";
        plane.zoomStillState = "none";
        plane.loaded = 0;
      }
    }
  }

  /**
   * Sends waiting pictures to the GPU, a few strips per frame so that no frame is late for it. The sharp
   * version of a zoomed picture waits until nothing moves and then goes first: it is what the visitor is
   * looking at. A picture shows once all of it is there.
   */
  private uploadStills(moving: boolean) {
    if (!this.pendingStills.length) return false;
    const calm = !moving && !this.gesture;
    const sharp = calm ? this.pendingStills.findIndex(({ swap }) => swap) : -1;
    const next = sharp >= 0 ? sharp : this.pendingStills.findIndex(({ swap }) => !swap);
    if (next < 0) return false;
    const upload = this.pendingStills[next];
    const { plane, picture, swap } = upload;
    if (!this.planes.includes(plane) || plane.stillState === "none") {
      this.pendingStills.splice(next, 1);
      this.dropUpload(upload);
      return true;
    }
    upload.texture ??= this.createStillTexture(picture);
    if ("strips" in picture) {
      const { gl } = this;
      upload.texture.update();
      upload.texture.bind();
      for (let sent = 0; picture.strips.length && sent < STRIPS_PER_FRAME[calm ? "calm" : "moving"]; sent += 1) {
        const strip = picture.strips.shift()!;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, upload.row, gl.RGBA, gl.UNSIGNED_BYTE, strip);
        upload.row += strip.height;
        strip.close();
      }
      if (picture.strips.length) return true;
      gl.generateMipmap(gl.TEXTURE_2D);
    } else {
      upload.texture.update();
    }

    this.pendingStills.splice(next, 1);
    const previous = plane.still;
    plane.still = upload.texture;
    plane.stillWidth = picture.width;
    plane.stillState = "ready";
    if (swap) plane.zoomStillState = "ready";
    this.releaseTexture(previous);
    if (!swap && (plane.index === 0 || plane.index === this.focusIndex)) {
      this.readyListeners.forEach((listener) => listener(plane.index, "picture"));
    }
    return true;
  }

  private dropUpload({ picture, texture }: StillUpload) {
    discardPicture(picture);
    this.releaseTexture(texture);
  }

  /** Zoomed in, the slider texture goes soft; swap in the original file for the focused plane. */
  private loadZoomStill(plane: GalleryPlane) {
    if (plane.zoomStillState !== "none" || plane.isVideo || performance.now() < plane.retryAt) return;
    const src = galleryStillSrc(plane.media, plane.asset);
    if (!src) return;
    plane.zoomStillState = "loading";
    loadPicture(src, this.renderer.isWebgl2)
      .then((picture) => {
        if (!this.planes.includes(plane) || picture.width <= plane.stillWidth) {
          plane.zoomStillState = "ready";
          discardPicture(picture);
          return;
        }
        this.pendingStills.push({ plane, picture, swap: true, texture: null, row: 0 });
        this.invalidate();
      })
      .catch(() => {
        plane.zoomStillState = "none";
        this.retryLater(plane);
      });
  }

  /** Offline, say. Asking again at once would go on many times a second. */
  private retryLater(plane: GalleryPlane) {
    plane.retryAt = performance.now() + RETRY_MS;
    window.setTimeout(() => this.invalidate(), RETRY_MS);
  }

  /** Of a picture in strips it only makes the room; the strips follow. */
  private createStillTexture(picture: Picture) {
    const pot = (n: number) => (n & (n - 1)) === 0;
    const { width, height } = picture;
    const mipmaps = this.renderer.isWebgl2 || (pot(width) && pot(height));
    return new Texture(this.gl, {
      ...("image" in picture ? { image: picture.image, generateMipmaps: mipmaps } : { width, height, generateMipmaps: false }),
      minFilter: mipmaps ? this.gl.LINEAR_MIPMAP_LINEAR : this.gl.LINEAR,
      magFilter: this.gl.LINEAR,
      wrapS: this.gl.CLAMP_TO_EDGE,
      wrapT: this.gl.CLAMP_TO_EDGE,
      flipY: false,
    });
  }

  private releaseTexture(texture: Texture | null) {
    if (!texture || texture === this.blank) return;
    this.gl.deleteTexture(texture.texture);
  }

  /* ----------------------------------------------------------------------------------------------
     Video
     ---------------------------------------------------------------------------------------------- */

  /** Plays the clips on screen, most central first, or only the opened one; any other rests on its last picture. */
  private manageVideos() {
    const limit = document.hidden || this.covered ? 0 : this.lite ? MAX_PLAYING_VIDEOS_LITE : MAX_PLAYING_VIDEOS;
    const candidates = this.planes
      .filter((plane) => plane.isVideo && (plane.onScreen || plane.awaitsLanding))
      .filter((plane) => this.focusIndex === null || plane.index === this.focusIndex)
      .sort((a, b) => Math.abs(a.rect.cy - this.height / 2) - Math.abs(b.rect.cy - this.height / 2))
      .slice(0, limit);

    let needsFrames = false;
    for (const plane of this.planes) {
      if (!plane.isVideo) continue;
      if (candidates.includes(plane)) {
        /* The pages next door load first (`warmRoutes`), unless someone is waiting for just this clip. */
        if (!plane.video && videoHoldSnapshot() && !plane.awaitsLanding && plane.index !== this.focusIndex) continue;
        this.playVideo(plane);
        if (plane.video && !plane.video.paused && !("requestVideoFrameCallback" in plane.video)) {
          plane.videoStale = true;
          needsFrames = true;
        }
      } else if (plane.video) {
        if (plane.distance > LOAD_DISTANCE) this.releaseVideo(plane);
        else if (!plane.video.paused) plane.video.pause();
      }
    }
    return needsFrames;
  }

  /**
   * Safari can take most of a 120 Hz frame to copy one picture of a clip, and far longer when it is busy.
   * So it is one clip per frame, and none along with a strip of a still. An opened clip plays on while it
   * grows or is zoomed: a picture that stops for that and then jumps looks like the page got stuck. Only
   * where copying is always slow does it rest until the movement is over. While the page scrolls, all clips
   * together cost no more than one does. Returns whether a picture is still waiting.
   */
  private refreshVideos(now: number, uploading: boolean) {
    const stale = this.planes.filter((plane) => plane.videoStale && plane.videoTexture && (plane.mesh.visible || plane.awaitsLanding));
    if (!stale.length) return false;
    const next = stale.reduce((a, b) => (b.videoRefreshedAt < a.videoRefreshedAt ? b : a));
    const risky = this.copyCost > SLOW_COPY_MS || now - next.videoRefreshedAt > CLIP_UNDER_WAY_MS;
    /* A little slack, or a 60 Hz screen would skip every other frame. */
    const early = this.scrolling(now) && now - this.lastVideoRefresh < SCROLLING_REFRESH_MS - 4;
    if (uploading || early || (risky && this.travelling(now))) return true;
    next.videoStale = false;
    const started = performance.now();
    next.videoTexture!.needsUpdate = true;
    next.videoTexture!.update();
    this.copyCost += (performance.now() - started - this.copyCost) * 0.1;
    next.videoRefreshedAt = now;
    this.lastVideoRefresh = now;
    if (!next.videoReady) {
      next.videoReady = true;
      if (next.index === 0 || next.index === this.focusIndex) this.readyListeners.forEach((listener) => listener(next.index, "picture"));
    }
    return stale.length > 1;
  }

  private playVideo(plane: GalleryPlane) {
    if (!plane.video) {
      const video = document.createElement("video");
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.loop = plane.media.loop ?? true;
      video.preload = "auto";
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");
      video.src = plane.asset.src;
      if (plane.videoStart > 0) video.currentTime = plane.videoStart;
      plane.video = video;
      plane.videoTexture = new Texture(this.gl, {
        image: video,
        generateMipmaps: false,
        minFilter: this.gl.LINEAR,
        magFilter: this.gl.LINEAR,
        wrapS: this.gl.CLAMP_TO_EDGE,
        wrapT: this.gl.CLAMP_TO_EDGE,
        flipY: false,
      });

      const onFrame = () => {
        if (plane.video !== video) return;
        /* Safari may show the first picture before it gets to where it was told to start. */
        if (plane.videoReady || video.currentTime >= plane.videoStart - 0.1) {
          plane.videoStale = true;
          /* Its card hangs still until it has landed. The clip waits on that same picture, then goes on. */
          if (plane.awaitsLanding) video.pause();
        }
        this.invalidate();
        if ("requestVideoFrameCallback" in video) {
          plane.videoFrameHandle = video.requestVideoFrameCallback(onFrame);
        }
      };

      if ("requestVideoFrameCallback" in video) {
        plane.videoFrameHandle = video.requestVideoFrameCallback(onFrame);
      } else {
        const element = video as HTMLVideoElement;
        element.addEventListener("playing", onFrame);
        element.addEventListener("timeupdate", () => this.invalidate());
      }
    }

    const waiting = plane.awaitsLanding && (plane.videoReady || plane.videoStale);
    if (plane.video.paused && !plane.videoBlocked && !waiting) {
      plane.video.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "NotAllowedError") plane.videoBlocked = true;
      });
    }
  }

  /**
   * In Low Power Mode a clip may only start from within a touch, a click or a key press. Any of those will
   * do, so the end of every swipe starts what has come on screen since the last one.
   */
  private retryVideos = () => {
    if (!this.planes.some((plane) => plane.videoBlocked)) return;
    this.planes.forEach((plane) => {
      plane.videoBlocked = false;
    });
    this.manageVideos();
    this.invalidate();
  };

  private releaseVideo(plane: GalleryPlane) {
    const video = plane.video;
    if (!video) return;
    if (plane.videoFrameHandle && "cancelVideoFrameCallback" in video) {
      video.cancelVideoFrameCallback(plane.videoFrameHandle);
    }
    video.pause();
    video.removeAttribute("src");
    video.load();
    this.releaseTexture(plane.videoTexture);
    plane.video = null;
    plane.videoTexture = null;
    plane.videoReady = false;
    plane.videoStale = false;
    plane.videoRefreshedAt = 0;
    plane.videoFrameHandle = 0;
    plane.videoBlocked = false;
    plane.videoStart = 0;
  }

  /* ----------------------------------------------------------------------------------------------
     Lifecycle
     ---------------------------------------------------------------------------------------------- */

  private disposePlane(plane: GalleryPlane) {
    this.releaseVideo(plane);
    this.releaseTexture(plane.still);
    this.releaseTexture(plane.preview);
    if (plane.tone !== this.blank) this.releaseTexture(plane.tone);
    plane.still = null;
    plane.preview = null;
    plane.tone = null;
    plane.stillState = "none";
    plane.mesh.setParent(null);
  }

  private handleResize = () => {
    if (!this.planes.length) return;
    this.resize();
    this.measureFlat();
    this.invalidate();
  };

  /** From where the first picture is with the page at its top, wherever the page is now. */
  private measureFlat() {
    const first = this.planes[0]?.el.getBoundingClientRect();
    if (!first) return;
    const page = document.body.getBoundingClientRect().top;
    this.flat = flatReach(first.top - page, first.bottom - page, this.height);
  }

  /**
   * Covers the viewport (scrollbar excluded); OGL writes the CSS size inline. On touch screens the
   * browser bars slide in and out while scrolling: the canvas is made for the tallest viewport once,
   * instead of being rebuilt on every step of that.
   */
  private resize(force = false) {
    const width = Math.max(1, document.documentElement.clientWidth);
    const height = Math.max(1, window.innerHeight);
    const touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    const overscan = touch ? Math.round(height * TOUCH_OVERSCAN) : 0;
    const fits = touch && this.overscan > 0 && width === this.width && height + this.overscan * 2 <= this.canvasHeight + 1;
    this.width = width;
    this.height = height;
    if (fits && !force) return;

    this.overscan = overscan;
    Object.assign(this.canvas.style, touch ? { position: "absolute", inset: "0 auto auto 0" } : { position: "", inset: "", transform: "" });
    this.canvas.style.height = "100lvh";
    this.canvasHeight = touch ? Math.max(height, this.canvas.offsetHeight) + overscan * 2 : height;
    this.renderer.dpr = this.canvasDpr();
    this.renderer.setSize(width, this.canvasHeight);
  }

  private canvasDpr() {
    const device = this.options.mobile ? "mobile" : "desktop";
    const affordable = Math.sqrt(MAX_CANVAS_PIXELS[device] / (this.width * this.canvasHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, affordable);
    return this.strained ? Math.min(dpr, STRAINED_DPR[device]) : dpr;
  }

  private handleVisibility = () => {
    if (document.hidden) {
      this.planes.forEach((plane) => plane.video?.pause());
    }
    this.invalidate();
  };

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    /* Chrome may paint a canvas white that has lost its context. */
    this.canvas.style.visibility = "hidden";
    this.failListeners.forEach((listener) => listener());
  };
}

let stage: GalleryStage | null = null;
let failed = false;

function webglUsable() {
  const probe = document.createElement("canvas");
  const gl =
    (probe.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) as WebGLRenderingContext | null)
    ?? probe.getContext("webgl", { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return true;
}

/** The shared stage, created on first use. `null` when WebGL is unavailable or too slow here. */
export function getGalleryStage(): GalleryStage | null {
  if (stage && !stage.isLost) return stage;
  if (failed) return null;
  const canvas = getGalleryCanvas();
  if (!canvas) return null;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if ((memory !== undefined && memory <= 2) || !webglUsable()) {
    failed = true;
    return null;
  }
  try {
    stage = new GalleryStage(canvas);
    stage.onFail(() => {
      failed = true;
    });
    return stage;
  } catch {
    failed = true;
    return null;
  }
}
