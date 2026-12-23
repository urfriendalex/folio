import { Mesh, Plane, Program, Renderer, Texture, Transform } from "ogl";
import type { ProjectMediaAsset, ProjectMediaSlot } from "@/content/projects/types";
import { getGalleryCanvas } from "./canvasRegistry";
import { galleryAsset, galleryStillSrc, optimizedImageUrl } from "./media";
import { GALLERY_FRAGMENT, GALLERY_VERTEX } from "./shaders";

export type GalleryItemInput = {
  /** The in-flow box the plane mirrors. Layout stays in CSS; the stage only reads its rect. */
  el: HTMLElement;
  media: ProjectMediaSlot;
};

export type GalleryAttachOptions = {
  mobile: boolean;
  reducedMotion: boolean;
  /** A preview is flying in for item 0: keep that plane hidden until `showItem(0)`. */
  holdFirst?: boolean;
};

export type GalleryInsets = { top: number; bottom: number; side: number };

export type GalleryViewState = {
  focus: number | null;
  zoom: number;
  hasPan: boolean;
};

type Rect = { cx: number; cy: number; w: number; h: number };

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
/** Load stills within this many viewports of the screen, release them beyond the second distance. */
const LOAD_DISTANCE = 2;
const RELEASE_DISTANCE = 4;
const MAX_CONCURRENT_LOADS = 3;
const MAX_PLAYING_VIDEOS = 2;
/** Longest frame step fed to the dampers; a tab coming back from the background must not jump. */
const MAX_DT = 1 / 20;
const APPEAR_RISE_PX = 56;
const APPEAR_STAGGER_S = 0.07;
const FOCUS_GAP_RATIO = 0.08;

function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function settled(a: number, b: number, epsilon = 0.0005) {
  return Math.abs(a - b) < epsilon;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      image
        .decode()
        .catch(() => undefined)
        .then(() => resolve(image));
    };
    image.onerror = () => reject(new Error(`Gallery texture failed: ${src}`));
    image.src = src;
  });
}

class GalleryPlane {
  readonly asset: ProjectMediaAsset;
  readonly mesh: Mesh;
  tone: Texture | null = null;
  still: Texture | null = null;
  stillState: "none" | "loading" | "ready" = "none";
  stillWidth = 0;
  zoomStillState: "none" | "loading" | "ready" = "none";
  video: HTMLVideoElement | null = null;
  videoTexture: Texture | null = null;
  videoReady = false;
  videoFrameHandle = 0;

  base: Rect = { cx: 0, cy: 0, w: 0, h: 0 };
  rect: Rect = { cx: 0, cy: 0, w: 0, h: 0 };
  /** Distance from the screen in viewport heights (0 = on screen). */
  distance = Infinity;

  loaded = 0;
  alpha = 0;
  appear = 0;
  appearDelay = 0;
  held = false;
  focusWeight = 0;
  zoom = 1;
  zoomTarget = 1;
  panX = 0;
  panY = 0;
  panXTarget = 0;
  panYTarget = 0;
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

  get mediaAspect() {
    return this.asset.width / Math.max(1, this.asset.height);
  }
}

/**
 * The single WebGL surface behind the project gallery. It draws one plane per media item, mirrors
 * each item's in-flow box every frame, bends the column at the screen edges (more while scrolling),
 * and runs focus mode: the chosen plane grows to fill the free part of the screen while the gaps
 * around it open, and zoom and pan happen in its texture coordinates. Renders on demand only.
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
  private velocity = 0;
  private bendBase = 0.22;
  private bend = 0.22;
  private width = 1;
  private height = 1;
  private focusIndex: number | null = null;
  private activeLoads = 0;
  private lost = false;
  private attachedAt = 0;
  private listeners = new Set<(state: GalleryViewState) => void>();
  private failListeners = new Set<() => void>();
  private readyListeners = new Set<(index: number) => void>();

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

    this.geometry = new Plane(this.gl, { width: 1, height: 1, widthSegments: 1, heightSegments: 32 });
    this.blank = new Texture(this.gl, {
      image: new Uint8Array([0, 0, 0, 0]),
      width: 1,
      height: 1,
      generateMipmaps: false,
      minFilter: this.gl.LINEAR,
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
        tTone: { value: this.blank },
        uViewport: { value: [1, 1] },
        uRect: { value: [0, 0, 1, 1] },
        uBend: { value: 0 },
        uPersp: { value: 1000 },
        uPlane: { value: [1, 1] },
        uMedia: { value: [1, 1] },
        uLoaded: { value: 0 },
        uAlpha: { value: 0 },
        uZoom: { value: 1 },
        uPan: { value: [0, 0] },
        uShift: { value: 0 },
        uRadius: { value: 0 },
        uEdgeFade: { value: 1 },
      },
    });

    canvas.addEventListener("webglcontextlost", this.handleContextLost, false);
    window.addEventListener("resize", this.handleResize, { passive: true });
    window.addEventListener("scroll", this.invalidate, { passive: true });
    document.addEventListener("visibilitychange", this.handleVisibility);
    this.resize();
  }

  /* ----------------------------------------------------------------------------------------------
     Public API
     ---------------------------------------------------------------------------------------------- */

  attach(items: GalleryItemInput[], options: GalleryAttachOptions) {
    this.detach();
    this.options = options;
    this.bendBase = options.reducedMotion ? 0 : options.mobile ? 0.12 : 0.22;
    this.bend = this.bendBase;
    this.lastScrollY = window.scrollY;
    this.velocity = 0;
    this.attachedAt = performance.now();
    this.resize();
    this.planes = items.map((item, index) => {
      const plane = new GalleryPlane(index, item.el, item.media, options.mobile, this.geometry, this.program);
      plane.appearDelay = options.reducedMotion ? 0 : Math.min(index, 4) * APPEAR_STAGGER_S;
      plane.held = Boolean(options.holdFirst && index === 0);
      plane.radius = Number.parseFloat(getComputedStyle(item.el).borderTopLeftRadius) || 0;
      plane.mesh.onBeforeRender(() => this.applyUniforms(plane));
      plane.mesh.setParent(this.scene);
      this.loadTone(plane);
      return plane;
    });
    this.canvas.style.visibility = "visible";
    this.emit();
    this.invalidate();
  }

  detach() {
    this.planes.forEach((plane) => this.disposePlane(plane));
    this.planes = [];
    this.focusIndex = null;
    this.canvas.style.visibility = "hidden";
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    this.emit();
  }

  get attached() {
    return this.planes.length > 0;
  }

  get isLost() {
    return this.lost;
  }

  setInsets(insets: GalleryInsets) {
    this.insets = insets;
    this.invalidate();
  }

  /** Shows a held plane at once, fully drawn (the landing of a flight). */
  showItem(index: number) {
    const plane = this.planes[index];
    if (!plane) return;
    plane.held = false;
    plane.appear = 1;
    plane.alpha = 1;
    plane.appearDelay = 0;
    this.invalidate();
  }

  isItemReady(index: number) {
    const plane = this.planes[index];
    if (!plane) return false;
    return plane.stillState === "ready" || plane.videoReady || !galleryStillSrc(plane.media, plane.asset);
  }

  /** Where the item is drawn at rest, bend included: where a flight should land. */
  landingRect(index: number) {
    const plane = this.planes[index];
    if (!plane) return null;
    const box = plane.el.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const top = this.project(cx, box.top, this.bendBase);
    const bottom = this.project(cx, box.bottom, this.bendBase);
    const middle = this.project(cx, box.top + box.height / 2, this.bendBase);
    const scale = this.project(cx + 1, box.top + box.height / 2, this.bendBase).x - middle.x;
    const width = box.width * scale;
    return { left: middle.x - width / 2, top: top.y, width, height: bottom.y - top.y };
  }

  setFocus(index: number | null) {
    const next = index === null ? null : clamp(index, 0, this.planes.length - 1);
    if (next === this.focusIndex) return;
    if (this.focusIndex !== null) {
      this.resetPlaneView(this.planes[this.focusIndex]);
    }
    this.focusIndex = next;
    this.emit();
    this.invalidate();
  }

  get focus() {
    return this.focusIndex;
  }

  zoomBy(step: number) {
    const plane = this.focusedPlane();
    if (!plane) return;
    this.zoomTo(plane.zoomTarget + step);
  }

  zoomTo(value: number) {
    const plane = this.focusedPlane();
    if (!plane) return;
    plane.zoomTarget = clamp(value, ZOOM_MIN, ZOOM_MAX);
    this.clampPan(plane);
    if (plane.zoomTarget > 1.5) this.loadZoomStill(plane);
    this.emit();
    this.invalidate();
  }

  /** Pans the focused plane by a pointer movement in CSS pixels. */
  panBy(dxPx: number, dyPx: number) {
    const plane = this.focusedPlane();
    if (!plane || plane.zoomTarget <= ZOOM_MIN + 0.001) return;
    const width = Math.max(1, plane.rect.w) * plane.zoomTarget;
    const height = Math.max(1, plane.rect.h) * plane.zoomTarget;
    plane.panXTarget -= dxPx / width;
    plane.panYTarget += dyPx / height;
    this.clampPan(plane);
    if (this.options.reducedMotion) {
      plane.panX = plane.panXTarget;
      plane.panY = plane.panYTarget;
    }
    this.emit();
    this.invalidate();
  }

  resetView() {
    const plane = this.focusedPlane();
    if (!plane) return;
    plane.zoomTarget = 1;
    plane.panXTarget = 0;
    plane.panYTarget = 0;
    this.emit();
    this.invalidate();
  }

  /** Which plane is drawn under a viewport point, using the same bend the shader applies. */
  pick(x: number, y: number): number | null {
    for (let i = this.planes.length - 1; i >= 0; i -= 1) {
      const plane = this.planes[i];
      if (plane.alpha < 0.2) continue;
      const top = this.project(plane.rect.cx, plane.rect.cy - plane.rect.h / 2, plane.bend);
      const bottom = this.project(plane.rect.cx, plane.rect.cy + plane.rect.h / 2, plane.bend);
      if (y < top.y || y > bottom.y) continue;
      const scale = this.project(plane.rect.cx + 1, y, plane.bend).x - this.project(plane.rect.cx, y, plane.bend).x;
      const halfWidth = (plane.rect.w / 2) * scale;
      const centerX = this.project(plane.rect.cx, y, plane.bend).x;
      if (Math.abs(x - centerX) <= halfWidth) return i;
    }
    return null;
  }

  /** Screen rect of the focused plane, for pointer gestures. */
  focusRect() {
    const plane = this.focusedPlane();
    if (!plane) return null;
    return { ...plane.rect };
  }

  viewState(): GalleryViewState {
    const plane = this.focusedPlane();
    return {
      focus: this.focusIndex,
      zoom: plane?.zoomTarget ?? 1,
      hasPan: plane ? Math.abs(plane.panXTarget) > 1e-4 || Math.abs(plane.panYTarget) > 1e-4 : false,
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

  onItemReady(listener: (index: number) => void) {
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
    const dt = Math.min(MAX_DT, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const busy = this.update(now, dt);
    this.renderer.render({ scene: this.scene, sort: false, frustumCull: false });
    if (busy) {
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  private update(now: number, dt: number) {
    let busy = false;
    const reduced = this.options.reducedMotion;

    const scrollY = window.scrollY;
    const rawVelocity = (scrollY - this.lastScrollY) / dt;
    this.lastScrollY = scrollY;
    this.velocity = damp(this.velocity, reduced ? 0 : rawVelocity, 9, dt);
    if (Math.abs(this.velocity) < 2) this.velocity = 0;
    else busy = true;

    const speed = Math.min(1, Math.abs(this.velocity) / 3200);
    const bendTarget = this.bendBase + (reduced ? 0 : speed * (this.options.mobile ? 0.18 : 0.32));
    this.bend = damp(this.bend, bendTarget, 7, dt);
    if (!settled(this.bend, bendTarget)) busy = true;

    const elapsed = (now - this.attachedAt) / 1000;
    const focus = this.focusIndex;

    /* Rest rects first: every plane mirrors its in-flow box. */
    for (const plane of this.planes) {
      const box = plane.el.getBoundingClientRect();
      plane.base = { cx: box.left + box.width / 2, cy: box.top + box.height / 2, w: box.width, h: box.height };
      const target = focus === plane.index ? 1 : 0;
      plane.focusWeight = reduced ? target : damp(plane.focusWeight, target, 8, dt);
      if (!settled(plane.focusWeight, target, 0.001)) busy = true;
      else plane.focusWeight = target;
    }

    const fitRects = this.planes.map((plane) => this.fitRect(plane));

    for (const plane of this.planes) {
      const { base } = plane;
      const fit = fitRects[plane.index];
      const w = plane.focusWeight;
      const rect: Rect = {
        cx: base.cx + (fit.cx - base.cx) * w,
        cy: base.cy + (fit.cy - base.cy) * w,
        w: base.w + (fit.w - base.w) * w,
        h: base.h + (fit.h - base.h) * w,
      };

      /* The gaps open around whichever plane is (becoming) focused, and the column moves with it. */
      for (const other of this.planes) {
        if (other === plane || other.focusWeight < 0.001) continue;
        const otherFit = fitRects[other.index];
        const push = (Math.max(0, otherFit.h - other.base.h) / 2 + this.height * FOCUS_GAP_RATIO) * other.focusWeight;
        rect.cy += (otherFit.cy - other.base.cy) * other.focusWeight + (plane.index < other.index ? -push : push);
      }

      /* Entrance: fade and rise, staggered, once the plane has something to show. */
      const canAppear = !plane.held && plane.tone !== null && elapsed >= plane.appearDelay;
      const appearTarget = canAppear ? 1 : 0;
      plane.appear = reduced ? appearTarget : damp(plane.appear, appearTarget, 6, dt);
      if (!settled(plane.appear, appearTarget, 0.002)) busy = true;
      else plane.appear = appearTarget;
      if (!canAppear && !plane.held) busy = true;
      rect.cy += (1 - plane.appear) * (reduced ? 0 : APPEAR_RISE_PX);
      plane.alpha = plane.held ? 0 : plane.appear;

      const loadedTarget = this.planeHasRealTexture(plane) ? 1 : 0;
      plane.loaded = reduced ? loadedTarget : damp(plane.loaded, loadedTarget, 5, dt);
      if (!settled(plane.loaded, loadedTarget, 0.002)) busy = true;
      else plane.loaded = loadedTarget;

      plane.zoom = reduced ? plane.zoomTarget : damp(plane.zoom, plane.zoomTarget, 12, dt);
      plane.panX = reduced ? plane.panXTarget : damp(plane.panX, plane.panXTarget, 14, dt);
      plane.panY = reduced ? plane.panYTarget : damp(plane.panY, plane.panYTarget, 14, dt);
      if (!settled(plane.zoom, plane.zoomTarget) || !settled(plane.panX, plane.panXTarget) || !settled(plane.panY, plane.panYTarget)) {
        busy = true;
      }

      plane.bend = this.bend * (1 - plane.focusWeight);
      plane.rect = rect;

      const gap = Math.max(0, Math.abs(rect.cy - this.height / 2) - rect.h / 2);
      plane.distance = gap / Math.max(1, this.height);
      plane.mesh.visible = plane.alpha > 0.001 && plane.distance < 0.75;
    }

    this.manageTextures();
    if (this.manageVideos()) busy = true;
    return busy;
  }

  private applyUniforms(plane: GalleryPlane) {
    const uniforms = this.program.uniforms;
    const texture = plane.videoReady && plane.videoTexture ? plane.videoTexture : plane.still;
    uniforms.tMap.value = texture ?? this.blank;
    uniforms.tTone.value = plane.tone ?? this.blank;
    uniforms.uViewport.value = [this.width, this.height];
    uniforms.uRect.value = [plane.rect.cx, plane.rect.cy, plane.rect.w, plane.rect.h];
    uniforms.uBend.value = plane.bend;
    uniforms.uPersp.value = this.height * 1.25;
    uniforms.uPlane.value = [plane.rect.w, plane.rect.h];
    uniforms.uMedia.value = [plane.asset.width, plane.asset.height];
    uniforms.uLoaded.value = texture ? plane.loaded : 0;
    uniforms.uAlpha.value = plane.alpha;
    uniforms.uZoom.value = plane.zoom;
    uniforms.uPan.value = [plane.panX, plane.panY];
    uniforms.uShift.value = Math.min(1, Math.abs(this.velocity) / 2600) * (1 - plane.focusWeight);
    uniforms.uRadius.value = Math.min(plane.radius, plane.rect.w / 2, plane.rect.h / 2);
    uniforms.uEdgeFade.value = this.options.reducedMotion ? 0 : 1 - plane.focusWeight;
  }

  /** Where a plane sits when focused: contained in the free part of the screen, centred in it. */
  private fitRect(plane: GalleryPlane): Rect {
    const { top, bottom, side } = this.insets;
    const availableW = Math.max(1, this.width - side * 2);
    const availableH = Math.max(1, this.height - top - bottom);
    const aspect = plane.mediaAspect;
    let w = availableW;
    let h = w / aspect;
    if (h > availableH) {
      h = availableH;
      w = h * aspect;
    }
    return { cx: this.width / 2, cy: top + availableH / 2, w, h };
  }

  /** Forward-projects a CSS-pixel point the way the vertex shader does. */
  private project(x: number, y: number, bend: number) {
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const cx = x - halfW;
    const cy = halfH - y;
    const ny = clamp(cy / halfH, -1.8, 1.8);
    const persp = this.height * 1.25;
    const scale = persp / (persp + bend * ny * ny * halfH);
    return { x: halfW + cx * scale, y: halfH - cy * scale };
  }

  private focusedPlane() {
    return this.focusIndex === null ? null : this.planes[this.focusIndex] ?? null;
  }

  private clampPan(plane: GalleryPlane) {
    const limit = 0.5 - 0.5 / Math.max(1, plane.zoomTarget);
    plane.panXTarget = clamp(plane.panXTarget, -limit, limit);
    plane.panYTarget = clamp(plane.panYTarget, -limit, limit);
  }

  private resetPlaneView(plane: GalleryPlane | undefined) {
    if (!plane) return;
    plane.zoomTarget = 1;
    plane.panXTarget = 0;
    plane.panYTarget = 0;
  }

  private emit() {
    const state = this.viewState();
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
        });
        this.invalidate();
      })
      .catch(() => {
        plane.tone = this.blank;
        this.invalidate();
      });
  }

  private stillWidthFor(plane: GalleryPlane) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cap = this.options.mobile ? 1200 : 1920;
    return Math.min(cap, Math.max(plane.base.w, 320) * dpr);
  }

  private manageTextures() {
    const wanted = this.planes
      .filter((plane) => plane.distance < LOAD_DISTANCE && plane.stillState === "none")
      .sort((a, b) => a.distance - b.distance);

    for (const plane of wanted) {
      if (this.activeLoads >= MAX_CONCURRENT_LOADS) break;
      const src = galleryStillSrc(plane.media, plane.asset);
      if (!src) {
        plane.stillState = "ready";
        continue;
      }
      plane.stillState = "loading";
      this.activeLoads += 1;
      const width = this.stillWidthFor(plane);
      loadImage(optimizedImageUrl(src, width))
        .catch(() => loadImage(src))
        .then((image) => {
          if (!this.planes.includes(plane) || plane.stillState !== "loading") return;
          plane.still = this.createStillTexture(image);
          plane.stillWidth = image.naturalWidth;
          plane.stillState = "ready";
          if (plane.index === 0 || plane.index === this.focusIndex) {
            this.readyListeners.forEach((listener) => listener(plane.index));
          }
        })
        .catch(() => {
          if (plane.stillState === "loading") plane.stillState = "none";
        })
        .finally(() => {
          this.activeLoads = Math.max(0, this.activeLoads - 1);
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

  /** Past 1.5x the slider texture goes soft; swap in the original file for the focused plane. */
  private loadZoomStill(plane: GalleryPlane) {
    if (plane.zoomStillState !== "none" || plane.isVideo) return;
    const src = galleryStillSrc(plane.media, plane.asset);
    if (!src) return;
    plane.zoomStillState = "loading";
    loadImage(src)
      .then((image) => {
        if (!this.planes.includes(plane) || image.naturalWidth <= plane.stillWidth) {
          plane.zoomStillState = "ready";
          return;
        }
        const previous = plane.still;
        plane.still = this.createStillTexture(image);
        plane.stillWidth = image.naturalWidth;
        plane.stillState = "ready";
        plane.zoomStillState = "ready";
        this.releaseTexture(previous);
        this.invalidate();
      })
      .catch(() => {
        plane.zoomStillState = "none";
      });
  }

  private createStillTexture(image: HTMLImageElement) {
    const isWebgl2 = this.renderer.isWebgl2;
    const pot = (n: number) => (n & (n - 1)) === 0;
    const mipmaps = isWebgl2 || (pot(image.naturalWidth) && pot(image.naturalHeight));
    return new Texture(this.gl, {
      image,
      generateMipmaps: mipmaps,
      minFilter: mipmaps ? this.gl.LINEAR_MIPMAP_LINEAR : this.gl.LINEAR,
      magFilter: this.gl.LINEAR,
      wrapS: this.gl.CLAMP_TO_EDGE,
      wrapT: this.gl.CLAMP_TO_EDGE,
    });
  }

  private releaseTexture(texture: Texture | null) {
    if (!texture || texture === this.blank) return;
    this.gl.deleteTexture(texture.texture);
  }

  /* ----------------------------------------------------------------------------------------------
     Video
     ---------------------------------------------------------------------------------------------- */

  /** Plays at most two clips (the focused or most central ones); every other clip shows its poster. */
  private manageVideos() {
    const candidates = this.planes
      .filter((plane) => plane.isVideo && plane.distance === 0 && plane.alpha > 0.05)
      .sort((a, b) => {
        if (a.index === this.focusIndex) return -1;
        if (b.index === this.focusIndex) return 1;
        return Math.abs(a.rect.cy - this.height / 2) - Math.abs(b.rect.cy - this.height / 2);
      })
      .slice(0, document.hidden ? 0 : MAX_PLAYING_VIDEOS);

    let needsFrames = false;
    for (const plane of this.planes) {
      if (!plane.isVideo) continue;
      if (candidates.includes(plane)) {
        this.playVideo(plane);
        if (plane.video && !plane.video.paused && !("requestVideoFrameCallback" in plane.video)) {
          if (plane.videoTexture) plane.videoTexture.needsUpdate = true;
          needsFrames = true;
        }
      } else if (plane.video) {
        if (plane.distance > LOAD_DISTANCE) this.releaseVideo(plane);
        else if (!plane.video.paused) plane.video.pause();
      }
    }
    return needsFrames;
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
      plane.video = video;
      plane.videoTexture = new Texture(this.gl, {
        image: video,
        generateMipmaps: false,
        minFilter: this.gl.LINEAR,
        magFilter: this.gl.LINEAR,
        wrapS: this.gl.CLAMP_TO_EDGE,
        wrapT: this.gl.CLAMP_TO_EDGE,
      });

      const onFrame = () => {
        if (plane.video !== video) return;
        if (plane.videoTexture) plane.videoTexture.needsUpdate = true;
        if (!plane.videoReady) {
          plane.videoReady = true;
          if (plane.index === 0 || plane.index === this.focusIndex) {
            this.readyListeners.forEach((listener) => listener(plane.index));
          }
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

    if (plane.video.paused) {
      plane.video.play().catch(() => undefined);
    }
  }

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
    plane.videoFrameHandle = 0;
  }

  /* ----------------------------------------------------------------------------------------------
     Lifecycle
     ---------------------------------------------------------------------------------------------- */

  private disposePlane(plane: GalleryPlane) {
    this.releaseVideo(plane);
    this.releaseTexture(plane.still);
    if (plane.tone !== this.blank) this.releaseTexture(plane.tone);
    plane.still = null;
    plane.tone = null;
    plane.stillState = "none";
    plane.mesh.setParent(null);
  }

  private handleResize = () => {
    this.resize();
    this.invalidate();
  };

  /** The canvas is fixed to the viewport (scrollbar excluded); OGL writes the CSS size inline. */
  private resize() {
    const width = Math.max(1, document.documentElement.clientWidth);
    const height = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.options.mobile ? 2 : 1.75);
    this.width = width;
    this.height = height;
    this.renderer.dpr = dpr;
    this.renderer.setSize(width, height);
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
